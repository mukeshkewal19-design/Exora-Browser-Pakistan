import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { z } from 'zod';
import {
  DANGEROUS_EXTENSIONS,
  DEFAULT_SETTINGS,
  EXORA_BUILD_CHANNEL,
  EXORA_VERSION,
} from '../shared/constants.ts';
import type {
  Bookmark,
  BookmarkFolder,
  Collection,
  CollectionItem,
  CustomThemeConfig,
  DownloadItem,
  ExoraSettings,
  ExtensionRecord,
  HistoryEntry,
  NoteEntry,
  PerformanceSnapshot,
  SavedSession,
  SiteCookieRecord,
  SitePermission,
  TabGroup,
  Workspace,
} from '../shared/types.ts';
import {
  createConversation,
  deleteConversation,
  getConversationMessages,
  listConversations,
  renameConversation,
  streamAiResponse,
  testAiProviderHealth,
} from './ai.ts';
import {
  getBridgeStatus,
  loginAccount,
  logoutAccount,
  pullEncryptedSync,
  pushEncryptedSync,
  registerAccount,
} from './bridge.ts';
import {
  fetchPdfBuffer,
  fetchSanitizedWebPage,
  fetchStylesheetAsset,
  renderStyledWebDocument,
  validateSafeExternalUrl,
} from './browserProxy.ts';
import { createDatabaseBackup, DB_PATH, DOWNLOADS_DIR, getDb } from './db.ts';
import {
  deleteVaultItem,
  initializeVault,
  isVaultInitialized,
  listVaultItems,
  lockVault,
  saveVaultItem,
  unlockVault,
} from './vault.ts';

function readAllSettings(): ExoraSettings {
  const db = getDb();
  const rows = db.prepare('SELECT setting_key, setting_value FROM app_settings').all() as Array<{
    setting_key: string;
    setting_value: string;
  }>;
  const merged = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const row of rows) {
    if (row.setting_key === 'vault_master_hash' || row.setting_key === 'vault_salt') continue;
    try {
      merged[row.setting_key] = JSON.parse(row.setting_value);
    } catch {
      // ignore malformed entry
    }
  }
  return merged as unknown as ExoraSettings;
}

function getBearerToken(req: express.Request): string | undefined {
  const auth = req.headers.authorization;
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return undefined;
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || `download-${Date.now()}.bin`;
}

// Active in-memory download controllers so Pause / Cancel actually abort HTTP streams
const activeDownloads = new Map<string, AbortController>();

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Bootstrap all browser state from SQLite
  router.get('/bootstrap', (_req, res) => {
    try {
      const db = getDb();
      const settings = readAllSettings();
      const workspaces = (
        db
          .prepare(
            'SELECT id, name, description, color, icon, archived, startup_urls as startupUrls, created_at as createdAt, updated_at as updatedAt FROM workspaces ORDER BY created_at ASC'
          )
          .all() as Array<{
          id: string;
          name: string;
          description: string;
          color: string;
          icon: string;
          archived: number;
          startupUrls: string;
          createdAt: number;
          updatedAt: number;
        }>
      ).map(
        (w): Workspace => ({
          ...w,
          archived: Boolean(w.archived),
          startupUrls: JSON.parse(w.startupUrls || '[]'),
        })
      );

      const bookmarkFolders = db
        .prepare(
          'SELECT id, name, parent_id as parentId, position FROM bookmark_folders ORDER BY position ASC'
        )
        .all() as unknown as BookmarkFolder[];

      const bookmarks = (
        db
          .prepare(
            'SELECT id, title, url, folder_id as folderId, is_favorite as isFavorite, created_at as createdAt, updated_at as updatedAt FROM bookmarks ORDER BY created_at DESC'
          )
          .all() as Array<{
          id: string;
          title: string;
          url: string;
          folderId: string | null;
          isFavorite: number;
          createdAt: number;
          updatedAt: number;
        }>
      ).map((b): Bookmark => ({ ...b, isFavorite: Boolean(b.isFavorite) }));

      const history = db
        .prepare(
          'SELECT id, title, url, visit_time as visitTime, workspace_id as workspaceId, transition_type as transitionType FROM browsing_history ORDER BY visit_time DESC LIMIT 300'
        )
        .all() as unknown as HistoryEntry[];

      const downloads = (
        db
          .prepare(
            'SELECT id, filename, source_url as sourceUrl, destination_path as destinationPath, file_size as fileSize, received_bytes as receivedBytes, state, mime_type as mimeType, dangerous, error_message as errorMessage, started_at as startedAt, completed_at as completedAt FROM downloads ORDER BY started_at DESC'
          )
          .all() as Array<Omit<DownloadItem, 'dangerous'> & { dangerous: number }>
      ).map((d): DownloadItem => ({ ...d, dangerous: Boolean(d.dangerous) }));

      const extensions = (
        db
          .prepare(
            'SELECT id, extension_id as extensionId, name, version, description, enabled, permissions_summary as permissionsSummary, compatibility_note as compatibilityNote, source FROM extension_records ORDER BY name ASC'
          )
          .all() as Array<{
          id: string;
          extensionId: string;
          name: string;
          version: string;
          description: string;
          enabled: number;
          permissionsSummary: string;
          compatibilityNote: string;
          source: 'curated' | 'local';
        }>
      ).map(
        (e): ExtensionRecord => ({
          ...e,
          enabled: Boolean(e.enabled),
          permissionsSummary: JSON.parse(e.permissionsSummary || '[]'),
        })
      );

      const permissions = db
        .prepare(
          'SELECT id, origin, permission_type as permissionType, decision, updated_at as updatedAt FROM site_permissions ORDER BY updated_at DESC'
        )
        .all() as unknown as SitePermission[];

      const collections = db
        .prepare('SELECT id, name, description, created_at as createdAt FROM collections ORDER BY created_at DESC')
        .all() as unknown as Collection[];

      const collectionItems = (
        db
          .prepare(
            'SELECT id, collection_id as collectionId, item_type as itemType, title, url, content_reference as contentReference, tags, created_at as createdAt FROM collection_items ORDER BY created_at DESC'
          )
          .all() as Array<Omit<CollectionItem, 'tags'> & { tags: string }>
      ).map((i): CollectionItem => ({ ...i, tags: JSON.parse(i.tags || '[]') }));

      const notes = (
        db
          .prepare(
            'SELECT id, title, content, source_url as sourceUrl, collection_id as collectionId, tags, created_at as createdAt, updated_at as updatedAt FROM notes ORDER BY updated_at DESC'
          )
          .all() as Array<Omit<NoteEntry, 'tags'> & { tags: string }>
      ).map((n): NoteEntry => ({ ...n, tags: JSON.parse(n.tags || '[]') }));

      const themes = (
        db.prepare('SELECT theme_data FROM custom_themes ORDER BY created_at ASC').all() as Array<{
          theme_data: string;
        }>
      ).map((t) => JSON.parse(t.theme_data) as CustomThemeConfig);

      const tabGroups = db
        .prepare(
          'SELECT id, workspace_id as workspaceId, name, color, position FROM tab_groups ORDER BY position ASC'
        )
        .all() as unknown as TabGroup[];

      const sessions = (
        db
          .prepare(
            'SELECT id, workspace_id as workspaceId, label, session_data as sessionData, created_at as createdAt FROM saved_sessions ORDER BY created_at DESC LIMIT 20'
          )
          .all() as Array<{
          id: string;
          workspaceId: string;
          label: string;
          sessionData: string;
          createdAt: number;
        }>
      ).map(
        (s): SavedSession => ({
          id: s.id,
          workspaceId: s.workspaceId,
          label: s.label,
          tabs: JSON.parse(s.sessionData || '[]'),
          createdAt: s.createdAt,
        })
      );

      const cookies = (
        db
          .prepare(
            'SELECT id, domain, name, value_preview as valuePreview, secure, http_only as httpOnly, third_party as thirdParty, updated_at as updatedAt FROM site_cookies ORDER BY updated_at DESC'
          )
          .all() as Array<
          Omit<SiteCookieRecord, 'secure' | 'httpOnly' | 'thirdParty'> & {
            secure: number;
            httpOnly: number;
            thirdParty: number;
          }
        >
      ).map((c) => ({
        ...c,
        secure: Boolean(c.secure),
        httpOnly: Boolean(c.httpOnly),
        thirdParty: Boolean(c.thirdParty),
      }));

      const statsRows = db.prepare('SELECT stat_key, stat_value FROM privacy_stats').all() as Array<{
        stat_key: string;
        stat_value: number;
      }>;
      const privacyStats: Record<string, number> = {};
      for (const r of statsRows) {
        privacyStats[r.stat_key] = r.stat_value;
      }

      res.json({
        settings,
        workspaces,
        bookmarkFolders,
        bookmarks,
        history,
        downloads,
        extensions,
        permissions,
        collections,
        collectionItems,
        notes,
        themes,
        tabGroups,
        sessions,
        cookies,
        privacyStats,
        vaultInitialized: isVaultInitialized(),
        conversations: listConversations(),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Bootstrap failed' });
    }
  });

  // Settings
  router.put('/settings', (req, res) => {
    try {
      const updates = z.record(z.string(), z.unknown()).parse(req.body);
      const db = getDb();
      const now = Date.now();
      const stmt = db.prepare(
        `INSERT INTO app_settings (setting_key, setting_value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_at = excluded.updated_at`
      );
      db.exec('BEGIN;');
      try {
        for (const [k, v] of Object.entries(updates)) {
          if (k === 'vault_master_hash' || k === 'vault_salt') continue;
          stmt.run(k, JSON.stringify(v), now);
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      res.json({ settings: readAllSettings() });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid settings payload' });
    }
  });

  // Custom themes
  router.post('/themes', (req, res) => {
    try {
      const schema = z.object({
        id: z.string().optional(),
        name: z.string().min(1).max(60),
        mode: z.enum(['light', 'dark']),
        primaryColor: z.string(),
        accentColor: z.string(),
        backgroundColor: z.string(),
        surfaceColor: z.string(),
        textColor: z.string(),
        borderColor: z.string(),
        cornerRadius: z.enum(['sharp', 'balanced', 'soft']),
        density: z.enum(['compact', 'comfortable', 'spacious']),
        tabStyle: z.enum(['chrome', 'minimal', 'pill']),
        fontFamily: z.string(),
        fontSize: z.enum(['sm', 'base', 'lg']),
        newTabBackdrop: z.enum(['clean', 'architectural', 'horizon', 'slate']),
      });
      const data = schema.parse(req.body);
      const id = data.id || `theme-${crypto.randomUUID()}`;
      const now = Date.now();
      const theme: CustomThemeConfig = { ...data, id, createdAt: now };
      const db = getDb();
      db.prepare(
        `INSERT INTO custom_themes (id, name, theme_data, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, theme_data = excluded.theme_data`
      ).run(id, theme.name, JSON.stringify(theme), now);
      res.json({ theme });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid theme' });
    }
  });

  router.delete('/themes/:id', (req, res) => {
    const db = getDb();
    db.prepare('DELETE FROM custom_themes WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // Live web fetching & analysis
  router.post('/browse/fetch', async (req, res) => {
    try {
      const { url, isPrivate } = z
        .object({
          url: z.string().min(1).max(2048),
          isPrivate: z.boolean().optional().default(false),
        })
        .parse(req.body);
      const settings = readAllSettings();
      const page = await fetchSanitizedWebPage(url, {
        httpsFirst: settings.httpsFirst,
        trackingProtection: settings.trackingProtection,
        blockThirdPartyCookies: settings.blockThirdPartyCookies,
        isPrivate,
      });
      res.json({ page });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to load URL' });
    }
  });

  // SSRF-safe full-CSS styled webpage & search/YouTube renderer
  router.get('/browse/render', async (req, res) => {
    try {
      const rawUrl = z.string().min(1).max(2048).parse(req.query.url);
      const tabId = typeof req.query.tabId === 'string' ? req.query.tabId : undefined;
      const dark = req.query.dark === '1';
      const settings = readAllSettings();
      const html = await renderStyledWebDocument(rawUrl, {
        tabId,
        dark,
        httpsFirst: settings.httpsFirst,
      });
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(html);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to render page';
      res
        .status(400)
        .setHeader('Content-Type', 'text/html; charset=utf-8')
        .send(
          `<!doctype html><html><body style="font-family:sans-serif;padding:32px;background:#0f172a;color:#e2e8f0"><h2>Unable to load page</h2><p>${msg
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</p></body></html>`
        );
    }
  });

  // SSRF-safe stylesheet proxy so external CSS is never stripped by CORP/CORS headers
  router.get('/browse/css', async (req, res) => {
    try {
      const rawUrl = z.string().min(1).max(2048).parse(req.query.url);
      const css = await fetchStylesheetAsset(rawUrl);
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(css);
    } catch {
      res.status(200).setHeader('Content-Type', 'text/css; charset=utf-8').send('');
    }
  });

  // SSRF-safe inline PDF viewer stream
  router.get('/browse/pdf', async (req, res) => {
    try {
      const rawUrl = z.string().min(1).max(2048).parse(req.query.url);
      const pdf = await fetchPdfBuffer(rawUrl);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="${sanitizeFilename(pdf.filename)}"`);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.send(pdf.buffer);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to load PDF' });
    }
  });

  // Workspaces
  router.post('/workspaces', (req, res) => {
    try {
      const body = z
        .object({
          name: z.string().min(1).max(60),
          description: z.string().max(240).optional().default(''),
          color: z.string().default('#2563eb'),
          icon: z.string().default('layers'),
          startupUrls: z.array(z.string()).optional().default(['exora://home']),
        })
        .parse(req.body);
      const db = getDb();
      const now = Date.now();
      const id = `ws-${crypto.randomUUID()}`;
      db.prepare(
        'INSERT INTO workspaces (id, name, description, color, icon, archived, startup_urls, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)'
      ).run(id, body.name, body.description, body.color, body.icon, JSON.stringify(body.startupUrls), now, now);
      res.json({
        workspace: {
          id,
          name: body.name,
          description: body.description,
          color: body.color,
          icon: body.icon,
          archived: false,
          startupUrls: body.startupUrls,
          createdAt: now,
          updatedAt: now,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid workspace' });
    }
  });

  router.patch('/workspaces/:id', (req, res) => {
    try {
      const body = z
        .object({
          name: z.string().min(1).max(60).optional(),
          description: z.string().max(240).optional(),
          color: z.string().optional(),
          icon: z.string().optional(),
          archived: z.boolean().optional(),
          startupUrls: z.array(z.string()).optional(),
        })
        .parse(req.body);
      const db = getDb();
      const existing = db.prepare('SELECT * FROM workspaces WHERE id = ?').get(req.params.id) as
        | {
            id: string;
            name: string;
            description: string;
            color: string;
            icon: string;
            archived: number;
            startup_urls: string;
            created_at: number;
          }
        | undefined;
      if (!existing) return res.status(404).json({ error: 'Workspace not found' });

      const now = Date.now();
      const next = {
        name: body.name ?? existing.name,
        description: body.description ?? existing.description,
        color: body.color ?? existing.color,
        icon: body.icon ?? existing.icon,
        archived: body.archived !== undefined ? (body.archived ? 1 : 0) : existing.archived,
        startupUrls: body.startupUrls ?? JSON.parse(existing.startup_urls || '[]'),
      };
      db.prepare(
        'UPDATE workspaces SET name = ?, description = ?, color = ?, icon = ?, archived = ?, startup_urls = ?, updated_at = ? WHERE id = ?'
      ).run(
        next.name,
        next.description,
        next.color,
        next.icon,
        next.archived,
        JSON.stringify(next.startupUrls),
        now,
        req.params.id
      );
      res.json({
        workspace: {
          id: existing.id,
          name: next.name,
          description: next.description,
          color: next.color,
          icon: next.icon,
          archived: Boolean(next.archived),
          startupUrls: next.startupUrls,
          createdAt: existing.created_at,
          updatedAt: now,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  router.delete('/workspaces/:id', (req, res) => {
    if (req.params.id === 'ws-personal') {
      return res.status(400).json({ error: 'The default Personal workspace cannot be deleted.' });
    }
    const db = getDb();
    db.prepare('DELETE FROM workspaces WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // Tab Groups
  router.post('/tab-groups', (req, res) => {
    try {
      const body = z
        .object({
          workspaceId: z.string(),
          name: z.string().min(1).max(40),
          color: z.string().default('#2563eb'),
          position: z.number().int().default(0),
        })
        .parse(req.body);
      const id = `grp-${crypto.randomUUID()}`;
      const db = getDb();
      db.prepare('INSERT INTO tab_groups (id, workspace_id, name, color, position) VALUES (?, ?, ?, ?, ?)').run(
        id,
        body.workspaceId,
        body.name,
        body.color,
        body.position
      );
      res.json({ group: { id, ...body } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid tab group' });
    }
  });

  router.delete('/tab-groups/:id', (req, res) => {
    getDb().prepare('DELETE FROM tab_groups WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // Sessions (Smart Session Recovery)
  router.post('/sessions', (req, res) => {
    try {
      const body = z
        .object({
          workspaceId: z.string(),
          label: z.string().max(80).default('Auto-saved session'),
          tabs: z.array(
            z.object({
              title: z.string(),
              url: z.string(),
              pinned: z.boolean().default(false),
              groupId: z.string().nullable().optional(),
            })
          ),
        })
        .parse(req.body);
      const id = `sess-${crypto.randomUUID()}`;
      const now = Date.now();
      const db = getDb();
      db.prepare(
        'INSERT INTO saved_sessions (id, workspace_id, label, session_data, created_at) VALUES (?, ?, ?, ?, ?)'
      ).run(id, body.workspaceId, body.label, JSON.stringify(body.tabs), now);
      res.json({ session: { id, workspaceId: body.workspaceId, label: body.label, tabs: body.tabs, createdAt: now } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid session' });
    }
  });

  // Bookmarks & Folders
  router.post('/bookmark-folders', (req, res) => {
    try {
      const body = z
        .object({
          name: z.string().min(1).max(60),
          parentId: z.string().nullable().optional().default(null),
          position: z.number().int().optional().default(0),
        })
        .parse(req.body);
      const id = `bf-${crypto.randomUUID()}`;
      getDb()
        .prepare('INSERT INTO bookmark_folders (id, name, parent_id, position) VALUES (?, ?, ?, ?)')
        .run(id, body.name, body.parentId, body.position);
      res.json({ folder: { id, ...body } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid folder' });
    }
  });

  router.delete('/bookmark-folders/:id', (req, res) => {
    getDb().prepare('DELETE FROM bookmark_folders WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/bookmarks', (req, res) => {
    try {
      const body = z
        .object({
          title: z.string().min(1).max(200),
          url: z.string().min(1).max(2048),
          folderId: z.string().nullable().optional().default(null),
          isFavorite: z.boolean().optional().default(false),
        })
        .parse(req.body);
      const id = `bm-${crypto.randomUUID()}`;
      const now = Date.now();
      getDb()
        .prepare(
          'INSERT INTO bookmarks (id, title, url, folder_id, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        )
        .run(id, body.title, body.url, body.folderId, body.isFavorite ? 1 : 0, now, now);
      res.json({
        bookmark: {
          id,
          title: body.title,
          url: body.url,
          folderId: body.folderId,
          isFavorite: body.isFavorite,
          createdAt: now,
          updatedAt: now,
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid bookmark' });
    }
  });

  router.patch('/bookmarks/:id', (req, res) => {
    try {
      const body = z
        .object({
          title: z.string().min(1).max(200).optional(),
          url: z.string().min(1).max(2048).optional(),
          folderId: z.string().nullable().optional(),
          isFavorite: z.boolean().optional(),
        })
        .parse(req.body);
      const db = getDb();
      const row = db.prepare('SELECT * FROM bookmarks WHERE id = ?').get(req.params.id) as
        | {
            id: string;
            title: string;
            url: string;
            folder_id: string | null;
            is_favorite: number;
            created_at: number;
          }
        | undefined;
      if (!row) return res.status(404).json({ error: 'Bookmark not found' });
      const now = Date.now();
      const title = body.title ?? row.title;
      const url = body.url ?? row.url;
      const folderId = body.folderId !== undefined ? body.folderId : row.folder_id;
      const isFavorite = body.isFavorite !== undefined ? body.isFavorite : Boolean(row.is_favorite);
      db.prepare(
        'UPDATE bookmarks SET title = ?, url = ?, folder_id = ?, is_favorite = ?, updated_at = ? WHERE id = ?'
      ).run(title, url, folderId, isFavorite ? 1 : 0, now, req.params.id);
      res.json({
        bookmark: { id: row.id, title, url, folderId, isFavorite, createdAt: row.created_at, updatedAt: now },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  router.delete('/bookmarks/:id', (req, res) => {
    getDb().prepare('DELETE FROM bookmarks WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/bookmarks/import-html', (req, res) => {
    try {
      const { html } = z.object({ html: z.string().min(1).max(2_000_000) }).parse(req.body);
      const matches = [...html.matchAll(/<A\s+[^>]*HREF="([^"]+)"[^>]*>([^<]+)<\/A>/gi)];
      const db = getDb();
      const now = Date.now();
      const imported: Bookmark[] = [];
      const stmt = db.prepare(
        'INSERT INTO bookmarks (id, title, url, folder_id, is_favorite, created_at, updated_at) VALUES (?, ?, ?, NULL, 0, ?, ?)'
      );
      db.exec('BEGIN;');
      try {
        for (const m of matches.slice(0, 500)) {
          const url = m[1].trim();
          const title = m[2].trim();
          if (/^https?:\/\//i.test(url) && title) {
            const id = `bm-${crypto.randomUUID()}`;
            stmt.run(id, title.slice(0, 200), url.slice(0, 2048), now, now);
            imported.push({
              id,
              title: title.slice(0, 200),
              url: url.slice(0, 2048),
              folderId: null,
              isFavorite: false,
              createdAt: now,
              updatedAt: now,
            });
          }
        }
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      res.json({ importedCount: imported.length, bookmarks: imported });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to import HTML' });
    }
  });

  // History
  router.post('/history', (req, res) => {
    try {
      const body = z
        .object({
          title: z.string().max(300),
          url: z.string().max(2048),
          workspaceId: z.string(),
          transitionType: z.enum(['typed', 'link', 'search', 'reload', 'session']).default('typed'),
        })
        .parse(req.body);
      const settings = readAllSettings();
      if (!settings.recordHistory) {
        return res.json({ recorded: false });
      }
      const id = `hist-${crypto.randomUUID()}`;
      const visitTime = Date.now();
      getDb()
        .prepare(
          'INSERT INTO browsing_history (id, title, url, visit_time, workspace_id, transition_type) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(id, body.title, body.url, visitTime, body.workspaceId, body.transitionType);
      res.json({
        recorded: true,
        entry: { id, ...body, visitTime },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid history entry' });
    }
  });

  router.delete('/history/:id', (req, res) => {
    getDb().prepare('DELETE FROM browsing_history WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/history/clear', (req, res) => {
    try {
      const { range } = z
        .object({ range: z.enum(['hour', 'day', 'week', 'all']).default('all') })
        .parse(req.body);
      const db = getDb();
      if (range === 'all') {
        db.prepare('DELETE FROM browsing_history').run();
      } else {
        const msMap = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 };
        const cutoff = Date.now() - msMap[range];
        db.prepare('DELETE FROM browsing_history WHERE visit_time >= ?').run(cutoff);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Clear failed' });
    }
  });

  // Downloads (real server download + local file management)
  router.post('/downloads/start', async (req, res) => {
    try {
      const body = z
        .object({
          url: z.string().min(1).max(2048),
          filename: z.string().optional(),
        })
        .parse(req.body);
      const parsed = await validateSafeExternalUrl(body.url);
      const rawName = body.filename || parsed.pathname.split('/').pop() || 'download.bin';
      const safeName = sanitizeFilename(rawName);
      const id = `dl-${crypto.randomUUID()}`;
      const ext = path.extname(safeName).toLowerCase();
      const dangerous = DANGEROUS_EXTENSIONS.includes(ext);
      const destPath = path.resolve(DOWNLOADS_DIR, `${id.slice(0, 10)}-${safeName}`);
      if (!destPath.startsWith(DOWNLOADS_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid destination path.' });
      }

      const now = Date.now();
      const db = getDb();
      db.prepare(
        'INSERT INTO downloads (id, filename, source_url, destination_path, file_size, received_bytes, state, mime_type, dangerous, started_at) VALUES (?, ?, ?, ?, 0, 0, ?, ?, ?, ?)'
      ).run(id, safeName, parsed.toString(), destPath, 'in_progress', 'application/octet-stream', dangerous ? 1 : 0, now);

      const initialItem: DownloadItem = {
        id,
        filename: safeName,
        sourceUrl: parsed.toString(),
        destinationPath: destPath,
        fileSize: 0,
        receivedBytes: 0,
        state: 'in_progress',
        mimeType: 'application/octet-stream',
        dangerous,
        errorMessage: null,
        startedAt: now,
        completedAt: null,
      };

      // Perform actual streaming download asynchronously
      const controller = new AbortController();
      activeDownloads.set(id, controller);

      void (async () => {
        try {
          const response = await fetch(parsed.toString(), { signal: controller.signal });
          if (!response.ok || !response.body) {
            throw new Error(`HTTP ${response.status} ${response.statusText}`);
          }
          const totalSize = Number(response.headers.get('content-length') || 0);
          const mimeType = response.headers.get('content-type') || 'application/octet-stream';
          db.prepare('UPDATE downloads SET file_size = ?, mime_type = ? WHERE id = ?').run(
            totalSize,
            mimeType,
            id
          );

          const writer = fs.createWriteStream(destPath);
          const reader = response.body.getReader();
          let received = 0;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (received + value.byteLength > 25_000_000) {
              controller.abort();
              throw new Error('Download exceeded 25 MB preview limit.');
            }
            writer.write(Buffer.from(value));
            received += value.byteLength;
            db.prepare('UPDATE downloads SET received_bytes = ? WHERE id = ?').run(received, id);
          }

          await new Promise<void>((resolve, reject) => {
            writer.on('finish', resolve);
            writer.on('error', reject);
            writer.end();
          });

          const finalState = dangerous ? 'warning' : 'completed';
          db.prepare(
            'UPDATE downloads SET received_bytes = ?, file_size = ?, state = ?, completed_at = ? WHERE id = ?'
          ).run(received, totalSize || received, finalState, Date.now(), id);
        } catch (err) {
          const isAbort = err instanceof Error && err.name === 'AbortError';
          const current = db.prepare('SELECT state FROM downloads WHERE id = ?').get(id) as
            | { state: string }
            | undefined;
          if (!isAbort && current?.state !== 'paused' && current?.state !== 'cancelled') {
            db.prepare('UPDATE downloads SET state = ?, error_message = ? WHERE id = ?').run(
              'failed',
              err instanceof Error ? err.message : 'Download interrupted',
              id
            );
          }
        } finally {
          activeDownloads.delete(id);
        }
      })();

      res.json({ download: initialItem });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Download start failed' });
    }
  });

  router.get('/downloads', (_req, res) => {
    const db = getDb();
    const downloads = (
      db
        .prepare(
          'SELECT id, filename, source_url as sourceUrl, destination_path as destinationPath, file_size as fileSize, received_bytes as receivedBytes, state, mime_type as mimeType, dangerous, error_message as errorMessage, started_at as startedAt, completed_at as completedAt FROM downloads ORDER BY started_at DESC'
        )
        .all() as Array<Omit<DownloadItem, 'dangerous'> & { dangerous: number }>
    ).map((d): DownloadItem => ({ ...d, dangerous: Boolean(d.dangerous) }));
    res.json({ downloads });
  });

  router.post('/downloads/:id/action', (req, res) => {
    try {
      const { action } = z
        .object({ action: z.enum(['cancel', 'pause', 'approve_warning', 'remove']) })
        .parse(req.body);
      const db = getDb();
      const item = db.prepare('SELECT * FROM downloads WHERE id = ?').get(req.params.id) as
        | { id: string; destination_path: string }
        | undefined;
      if (!item) return res.status(404).json({ error: 'Download not found' });

      if (action === 'cancel' || action === 'pause') {
        activeDownloads.get(req.params.id)?.abort();
        db.prepare('UPDATE downloads SET state = ? WHERE id = ?').run(
          action === 'cancel' ? 'cancelled' : 'paused',
          req.params.id
        );
      } else if (action === 'approve_warning') {
        db.prepare('UPDATE downloads SET state = ? WHERE id = ?').run('completed', req.params.id);
      } else if (action === 'remove') {
        activeDownloads.get(req.params.id)?.abort();
        if (item.destination_path && fs.existsSync(item.destination_path)) {
          const resolved = path.resolve(item.destination_path);
          if (resolved.startsWith(DOWNLOADS_DIR + path.sep)) {
            fs.unlinkSync(resolved);
          }
        }
        db.prepare('DELETE FROM downloads WHERE id = ?').run(req.params.id);
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Action failed' });
    }
  });

  router.get('/downloads/:id/file', (req, res) => {
    const db = getDb();
    const row = db
      .prepare('SELECT filename, destination_path, state FROM downloads WHERE id = ?')
      .get(req.params.id) as { filename: string; destination_path: string; state: string } | undefined;
    if (!row) return res.status(404).json({ error: 'Download record not found' });
    const resolved = path.resolve(row.destination_path);
    if (!resolved.startsWith(DOWNLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Downloaded file not found on disk.' });
    }
    res.download(resolved, row.filename);
  });

  // Password Vault (AES-256-GCM + scrypt)
  router.get('/vault/status', (req, res) => {
    const initialized = isVaultInitialized();
    const token = getBearerToken(req);
    let unlocked = false;
    if (initialized && token) {
      try {
        const settings = readAllSettings();
        listVaultItems(token, settings.vaultAutoLockMinutes);
        unlocked = true;
      } catch {
        unlocked = false;
      }
    }
    res.json({ initialized, unlocked });
  });

  router.post('/vault/init', (req, res) => {
    try {
      const { masterPassword } = z.object({ masterPassword: z.string().min(8).max(128) }).parse(req.body);
      const settings = readAllSettings();
      const token = initializeVault(masterPassword, settings.vaultAutoLockMinutes);
      res.json({ token, initialized: true, unlocked: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Vault initialization failed' });
    }
  });

  router.post('/vault/unlock', (req, res) => {
    try {
      const { masterPassword } = z.object({ masterPassword: z.string().min(1) }).parse(req.body);
      const settings = readAllSettings();
      const token = unlockVault(masterPassword, settings.vaultAutoLockMinutes);
      const items = listVaultItems(token, settings.vaultAutoLockMinutes);
      res.json({ token, unlocked: true, items });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Unlock failed' });
    }
  });

  router.post('/vault/lock', (req, res) => {
    lockVault(getBearerToken(req));
    res.json({ unlocked: false });
  });

  router.get('/vault/items', (req, res) => {
    try {
      const settings = readAllSettings();
      const items = listVaultItems(getBearerToken(req), settings.vaultAutoLockMinutes);
      res.json({ items });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Vault locked' });
    }
  });

  router.post('/vault/items', (req, res) => {
    try {
      const payload = z
        .object({
          id: z.string().optional(),
          type: z.enum(['credential', 'note']),
          title: z.string().min(1).max(120),
          url: z.string().max(2048).optional(),
          username: z.string().max(200).optional(),
          password: z.string().max(500).optional(),
          notes: z.string().max(10_000).optional(),
        })
        .parse(req.body);
      const settings = readAllSettings();
      const item = saveVaultItem(
        getBearerToken(req),
        {
          type: payload.type,
          title: payload.title,
          url: payload.url,
          username: payload.username,
          password: payload.password,
          notes: payload.notes,
        },
        payload.id,
        settings.vaultAutoLockMinutes
      );
      res.json({ item });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Failed to save vault entry' });
    }
  });

  router.delete('/vault/items/:id', (req, res) => {
    try {
      const settings = readAllSettings();
      deleteVaultItem(getBearerToken(req), req.params.id, settings.vaultAutoLockMinutes);
      res.json({ ok: true });
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Delete failed' });
    }
  });

  // Extensions
  router.post('/extensions', (req, res) => {
    try {
      const body = z
        .object({
          extensionId: z.string().min(3).max(120),
          name: z.string().min(1).max(100),
          version: z.string().min(1).max(30).default('1.0.0'),
          description: z.string().max(400).default(''),
          permissionsSummary: z.array(z.string()).default([]),
          compatibilityNote: z.string().max(200).default('Local manifest · Experimental MV3 compatibility'),
        })
        .parse(req.body);
      const id = `ext-${crypto.randomUUID()}`;
      getDb()
        .prepare(
          'INSERT INTO extension_records (id, extension_id, name, version, description, enabled, permissions_summary, compatibility_note, source) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)'
        )
        .run(
          id,
          body.extensionId,
          body.name,
          body.version,
          body.description,
          JSON.stringify(body.permissionsSummary),
          body.compatibilityNote,
          'local'
        );
      res.json({
        extension: {
          id,
          ...body,
          enabled: true,
          source: 'local',
        },
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid extension manifest' });
    }
  });

  router.patch('/extensions/:id', (req, res) => {
    try {
      const { enabled } = z.object({ enabled: z.boolean() }).parse(req.body);
      getDb()
        .prepare('UPDATE extension_records SET enabled = ? WHERE id = ?')
        .run(enabled ? 1 : 0, req.params.id);
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  router.delete('/extensions/:id', (req, res) => {
    getDb().prepare('DELETE FROM extension_records WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // Privacy: Site Permissions & Cookies
  router.put('/privacy/permissions', (req, res) => {
    try {
      const body = z
        .object({
          origin: z.string().min(1).max(255),
          permissionType: z.enum([
            'camera',
            'microphone',
            'location',
            'notifications',
            'clipboard',
            'screen_share',
            'popups',
            'downloads',
            'usb',
          ]),
          decision: z.enum(['allow', 'block', 'ask']),
        })
        .parse(req.body);
      const id = `perm-${crypto.randomUUID()}`;
      const now = Date.now();
      getDb()
        .prepare(
          `INSERT INTO site_permissions (id, origin, permission_type, decision, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(origin, permission_type) DO UPDATE SET decision = excluded.decision, updated_at = excluded.updated_at`
        )
        .run(id, body.origin, body.permissionType, body.decision, now);
      const row = getDb()
        .prepare(
          'SELECT id, origin, permission_type as permissionType, decision, updated_at as updatedAt FROM site_permissions WHERE origin = ? AND permission_type = ?'
        )
        .get(body.origin, body.permissionType);
      res.json({ permission: row });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid permission' });
    }
  });

  router.delete('/privacy/permissions/:id', (req, res) => {
    getDb().prepare('DELETE FROM site_permissions WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.get('/privacy/cookies', (_req, res) => {
    const cookies = (
      getDb()
        .prepare(
          'SELECT id, domain, name, value_preview as valuePreview, secure, http_only as httpOnly, third_party as thirdParty, updated_at as updatedAt FROM site_cookies ORDER BY updated_at DESC LIMIT 200'
        )
        .all() as Array<
        Omit<SiteCookieRecord, 'secure' | 'httpOnly' | 'thirdParty'> & {
          secure: number;
          httpOnly: number;
          thirdParty: number;
        }
      >
    ).map((c) => ({
      ...c,
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly),
      thirdParty: Boolean(c.thirdParty),
    }));
    res.json({ cookies });
  });

  router.delete('/privacy/cookies/:id', (req, res) => {
    getDb().prepare('DELETE FROM site_cookies WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/privacy/cookies/clear', (_req, res) => {
    getDb().prepare('DELETE FROM site_cookies').run();
    res.json({ ok: true });
  });

  // Collections & Notes
  router.post('/collections', (req, res) => {
    try {
      const body = z
        .object({
          name: z.string().min(1).max(100),
          description: z.string().max(400).default(''),
        })
        .parse(req.body);
      const id = `col-${crypto.randomUUID()}`;
      const createdAt = Date.now();
      getDb()
        .prepare('INSERT INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)')
        .run(id, body.name, body.description, createdAt);
      res.json({ collection: { id, ...body, createdAt } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid collection' });
    }
  });

  router.delete('/collections/:id', (req, res) => {
    getDb().prepare('DELETE FROM collections WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/collections/:id/items', (req, res) => {
    try {
      const body = z
        .object({
          itemType: z.enum(['page', 'link', 'note', 'excerpt']),
          title: z.string().min(1).max(200),
          url: z.string().max(2048).nullable().default(null),
          contentReference: z.string().max(20_000).default(''),
          tags: z.array(z.string()).default([]),
        })
        .parse(req.body);
      const id = `ci-${crypto.randomUUID()}`;
      const createdAt = Date.now();
      getDb()
        .prepare(
          'INSERT INTO collection_items (id, collection_id, item_type, title, url, content_reference, tags, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        )
        .run(
          id,
          req.params.id,
          body.itemType,
          body.title,
          body.url,
          body.contentReference,
          JSON.stringify(body.tags),
          createdAt
        );
      res.json({ item: { id, collectionId: req.params.id, ...body, createdAt } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid item' });
    }
  });

  router.delete('/collection-items/:id', (req, res) => {
    getDb().prepare('DELETE FROM collection_items WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  router.post('/notes', (req, res) => {
    try {
      const body = z
        .object({
          id: z.string().optional(),
          title: z.string().min(1).max(200),
          content: z.string().max(100_000),
          sourceUrl: z.string().max(2048).nullable().optional().default(null),
          collectionId: z.string().nullable().optional().default(null),
          tags: z.array(z.string()).optional().default([]),
        })
        .parse(req.body);
      const db = getDb();
      const now = Date.now();
      if (body.id) {
        db.prepare(
          'UPDATE notes SET title = ?, content = ?, source_url = ?, collection_id = ?, tags = ?, updated_at = ? WHERE id = ?'
        ).run(
          body.title,
          body.content,
          body.sourceUrl,
          body.collectionId,
          JSON.stringify(body.tags),
          now,
          body.id
        );
        return res.json({ note: { ...body, id: body.id, createdAt: now, updatedAt: now } });
      }
      const id = `note-${crypto.randomUUID()}`;
      db.prepare(
        'INSERT INTO notes (id, title, content, source_url, collection_id, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        id,
        body.title,
        body.content,
        body.sourceUrl,
        body.collectionId,
        JSON.stringify(body.tags),
        now,
        now
      );
      res.json({ note: { ...body, id, createdAt: now, updatedAt: now } });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid note' });
    }
  });

  router.delete('/notes/:id', (req, res) => {
    getDb().prepare('DELETE FROM notes WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
  });

  // EXORA AI endpoints
  router.post('/ai/health', async (req, res) => {
    try {
      const { model } = z.object({ model: z.string().optional() }).parse(req.body || {});
      const result = await testAiProviderHealth(model);
      res.json(result);
    } catch (err) {
      res.status(503).json({
        ok: false,
        error: err instanceof Error ? err.message : 'AI provider health check failed',
      });
    }
  });

  router.get('/ai/conversations', (_req, res) => {
    res.json({ conversations: listConversations() });
  });

  router.post('/ai/conversations', (req, res) => {
    const { title } = z.object({ title: z.string().max(120).optional() }).parse(req.body || {});
    res.json({ conversation: createConversation(title) });
  });

  router.patch('/ai/conversations/:id', (req, res) => {
    const { title } = z.object({ title: z.string().min(1).max(120) }).parse(req.body);
    renameConversation(req.params.id, title);
    res.json({ ok: true });
  });

  router.delete('/ai/conversations/:id', (req, res) => {
    deleteConversation(req.params.id);
    res.json({ ok: true });
  });

  router.get('/ai/conversations/:id/messages', (req, res) => {
    res.json({ messages: getConversationMessages(req.params.id) });
  });

  router.post('/ai/stream', async (req, res) => {
    try {
      const body = z
        .object({
          conversationId: z.string().optional(),
          prompt: z.string().min(1).max(12_000),
          model: z.string().optional(),
          taskType: z
            .enum([
              'chat',
              'summarize',
              'key_points',
              'explain',
              'multi_tab',
              'writing',
              'research',
              'translate',
              'pdf',
            ])
            .optional(),
          contextMode: z.enum(['none', 'current_page', 'selected_text', 'selected_tabs', 'manual']),
          contextPages: z
            .array(
              z.object({
                title: z.string(),
                url: z.string(),
                content: z.string(),
              })
            )
            .optional(),
          selectedText: z.string().optional(),
          pdfUrl: z.string().max(2048).optional(),
          saveConversation: z.boolean().optional(),
        })
        .parse(req.body);

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders();

      for await (const event of streamAiResponse(body)) {
        res.write(`event: ${event.type}\n`);
        res.write(`data: ${JSON.stringify(event.data)}\n\n`);
      }
      res.end();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'AI request failed';
      if (!res.headersSent) {
        res.status(400).json({ error: msg });
      } else {
        res.write(`event: error\n`);
        res.write(`data: ${JSON.stringify({ error: msg })}\n\n`);
        res.end();
      }
    }
  });

  // EXORA Bridge (Encrypted Account & Cross-Device Sync)
  router.post('/bridge/register', (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
          displayName: z.string().min(1).max(80),
          password: z.string().min(8).max(128),
        })
        .parse(req.body);
      const result = registerAccount(body.email, body.displayName, body.password);
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Registration failed' });
    }
  });

  router.post('/bridge/login', (req, res) => {
    try {
      const body = z
        .object({
          email: z.string().email(),
          password: z.string().min(1).max(128),
        })
        .parse(req.body);
      const result = loginAccount(body.email, body.password);
      res.json(result);
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Sign-in failed' });
    }
  });

  router.post('/bridge/logout', (req, res) => {
    logoutAccount(getBearerToken(req));
    res.json({ ok: true });
  });

  router.get('/bridge/status', (req, res) => {
    try {
      const token = getBearerToken(req);
      if (!token) return res.status(401).json({ error: 'Authentication required' });
      res.json(getBridgeStatus(token));
    } catch (err) {
      res.status(401).json({ error: err instanceof Error ? err.message : 'Unauthorized' });
    }
  });

  router.post('/bridge/push', (req, res) => {
    try {
      const token = getBearerToken(req);
      if (!token) return res.status(401).json({ error: 'Authentication required' });
      const body = z
        .object({
          deviceName: z.string().min(1).max(80),
          platform: z.enum(['windows-x64', 'android-mobile', 'web-preview']),
          tabs: z.array(z.object({ title: z.string(), url: z.string() })).max(100),
        })
        .parse(req.body);
      const snapshot = pushEncryptedSync(token, body);
      res.json({ snapshot });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sync push failed' });
    }
  });

  router.post('/bridge/pull', (req, res) => {
    try {
      const token = getBearerToken(req);
      if (!token) return res.status(401).json({ error: 'Authentication required' });
      const body = z.object({ snapshotId: z.string().optional() }).parse(req.body || {});
      const data = pullEncryptedSync(token, body.snapshotId);
      res.json(data);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Sync pull failed' });
    }
  });

  // Real System & Database Performance
  router.get('/system/performance', (_req, res) => {
    const db = getDb();
    const mem = process.memoryUsage();
    const dbSize = fs.existsSync(DB_PATH) ? fs.statSync(DB_PATH).size : 0;
    const count = (table: string) =>
      (db.prepare(`SELECT COUNT(*) as c FROM ${table}`).get() as { c: number }).c;

    const snapshot: PerformanceSnapshot = {
      timestamp: Date.now(),
      processMemory: {
        rssBytes: mem.rss,
        heapUsedBytes: mem.heapUsed,
        heapTotalBytes: mem.heapTotal,
        externalBytes: mem.external,
      },
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      platform: `${process.platform} (${process.arch})`,
      databaseSizeBytes: dbSize,
      recordCounts: {
        bookmarks: count('bookmarks'),
        history: count('browsing_history'),
        downloads: count('downloads'),
        workspaces: count('workspaces'),
        notes: count('notes'),
        collections: count('collections'),
        aiConversations: count('ai_conversations'),
      },
    };
    res.json({
      snapshot,
      appInfo: {
        version: EXORA_VERSION,
        channel: EXORA_BUILD_CHANNEL,
      },
    });
  });

  // Real Release Manifest & Update Check
  router.get('/system/updates', (_req, res) => {
    const candidates = [
      process.env.EXORA_DIST_DIR
        ? path.join(process.env.EXORA_DIST_DIR, 'release-manifest.json')
        : '',
      path.resolve(process.cwd(), 'public/release-manifest.json'),
      path.resolve(process.cwd(), 'dist/release-manifest.json'),
    ].filter(Boolean);
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        try {
          const manifest = JSON.parse(fs.readFileSync(candidate, 'utf8'));
          return res.json({
            upToDate: manifest.version === EXORA_VERSION,
            installedVersion: EXORA_VERSION,
            latestVersion: manifest.version,
            manifest,
            checkedAt: Date.now(),
          });
        } catch {
          // fallback below
        }
      }
    }
    res.json({
      upToDate: true,
      installedVersion: EXORA_VERSION,
      latestVersion: EXORA_VERSION,
      manifest: {
        product: 'EXORA Browser',
        version: EXORA_VERSION,
        channel: 'stable',
        publisher: 'Avora Group',
        founderAndCeo: 'Mukesh Heerani',
        country: 'Pakistan',
        highlights: ['Local SQLite storage & EXORA AI active.'],
      },
      checkedAt: Date.now(),
    });
  });

  // Database Backup, Export & Data Clear
  router.post('/data/backup', (_req, res) => {
    try {
      const backupFile = createDatabaseBackup();
      res.json({ ok: true, backupName: path.basename(backupFile) });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Backup failed' });
    }
  });

  router.get('/data/export', (_req, res) => {
    const db = getDb();
    const payload = {
      exportedAt: new Date().toISOString(),
      exoraVersion: EXORA_VERSION,
      settings: readAllSettings(),
      workspaces: db.prepare('SELECT * FROM workspaces').all(),
      bookmarks: db.prepare('SELECT * FROM bookmarks').all(),
      bookmarkFolders: db.prepare('SELECT * FROM bookmark_folders').all(),
      collections: db.prepare('SELECT * FROM collections').all(),
      collectionItems: db.prepare('SELECT * FROM collection_items').all(),
      notes: db.prepare('SELECT * FROM notes').all(),
    };
    res.setHeader('Content-Disposition', 'attachment; filename="exora-export.json"');
    res.json(payload);
  });

  router.post('/data/clear', (req, res) => {
    try {
      const { targets } = z
        .object({
          targets: z.array(
            z.enum(['history', 'downloads', 'cookies', 'ai_conversations', 'sessions', 'all'])
          ),
        })
        .parse(req.body);
      const db = getDb();
      const hasAll = targets.includes('all');
      db.exec('BEGIN;');
      try {
        if (hasAll || targets.includes('history')) db.prepare('DELETE FROM browsing_history').run();
        if (hasAll || targets.includes('downloads')) db.prepare('DELETE FROM downloads').run();
        if (hasAll || targets.includes('cookies')) db.prepare('DELETE FROM site_cookies').run();
        if (hasAll || targets.includes('ai_conversations'))
          db.prepare('DELETE FROM ai_conversations').run();
        if (hasAll || targets.includes('sessions')) db.prepare('DELETE FROM saved_sessions').run();
        db.exec('COMMIT;');
      } catch (e) {
        db.exec('ROLLBACK;');
        throw e;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Clear failed' });
    }
  });

  return router;
}
