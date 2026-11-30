import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DEFAULT_SETTINGS, THEME_PRESETS } from '../shared/constants.ts';

function resolveDataDir(): string {
  return process.env.EXORA_DATA_DIR
    ? path.resolve(process.env.EXORA_DATA_DIR)
    : path.resolve(process.cwd(), 'data');
}

export let DOWNLOADS_DIR = path.join(resolveDataDir(), 'downloads');
export let DB_PATH = path.join(resolveDataDir(), 'exora.db');

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dataDir = resolveDataDir();
  DOWNLOADS_DIR = path.join(dataDir, 'downloads');
  DB_PATH = path.join(dataDir, 'exora.db');

  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(DOWNLOADS_DIR, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  runMigrations(db);
  seedInitialData(db);

  dbInstance = db;
  return db;
}

function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at INTEGER NOT NULL
    );
  `);

  const applied = new Set<number>(
    (db.prepare('SELECT version FROM schema_migrations').all() as Array<{ version: number }>).map(
      (r) => r.version
    )
  );

  if (!applied.has(1)) {
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS app_settings (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          setting_key TEXT NOT NULL UNIQUE,
          setting_value TEXT NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bookmark_folders (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          parent_id TEXT NULL REFERENCES bookmark_folders(id) ON DELETE CASCADE,
          position INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS bookmarks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          url TEXT NOT NULL,
          folder_id TEXT NULL REFERENCES bookmark_folders(id) ON DELETE SET NULL,
          is_favorite INTEGER NOT NULL DEFAULT 0,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS workspaces (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          color TEXT NOT NULL,
          icon TEXT NOT NULL,
          archived INTEGER NOT NULL DEFAULT 0,
          startup_urls TEXT NOT NULL DEFAULT '[]',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS browsing_history (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          url TEXT NOT NULL,
          visit_time INTEGER NOT NULL,
          workspace_id TEXT NOT NULL,
          transition_type TEXT NOT NULL DEFAULT 'typed'
        );

        CREATE TABLE IF NOT EXISTS downloads (
          id TEXT PRIMARY KEY,
          filename TEXT NOT NULL,
          source_url TEXT NOT NULL,
          destination_path TEXT NOT NULL,
          file_size INTEGER NOT NULL DEFAULT 0,
          received_bytes INTEGER NOT NULL DEFAULT 0,
          state TEXT NOT NULL,
          mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
          dangerous INTEGER NOT NULL DEFAULT 0,
          error_message TEXT NULL,
          started_at INTEGER NOT NULL,
          completed_at INTEGER NULL
        );

        CREATE TABLE IF NOT EXISTS workspace_tabs (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
          url TEXT NOT NULL,
          title TEXT NOT NULL,
          position INTEGER NOT NULL DEFAULT 0,
          pinned INTEGER NOT NULL DEFAULT 0,
          group_id TEXT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS tab_groups (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          color TEXT NOT NULL,
          position INTEGER NOT NULL DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS collections (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS collection_items (
          id TEXT PRIMARY KEY,
          collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
          item_type TEXT NOT NULL,
          title TEXT NOT NULL,
          url TEXT NULL,
          content_reference TEXT NOT NULL DEFAULT '',
          tags TEXT NOT NULL DEFAULT '[]',
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          content TEXT NOT NULL,
          source_url TEXT NULL,
          collection_id TEXT NULL REFERENCES collections(id) ON DELETE SET NULL,
          tags TEXT NOT NULL DEFAULT '[]',
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS password_entries (
          id TEXT PRIMARY KEY,
          encrypted_payload TEXT NOT NULL,
          encryption_version INTEGER NOT NULL DEFAULT 1,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ai_conversations (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ai_messages (
          id TEXT PRIMARY KEY,
          conversation_id TEXT NOT NULL REFERENCES ai_conversations(id) ON DELETE CASCADE,
          role TEXT NOT NULL,
          content TEXT NOT NULL,
          context_summary TEXT NULL,
          sources TEXT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS extension_records (
          id TEXT PRIMARY KEY,
          extension_id TEXT NOT NULL UNIQUE,
          name TEXT NOT NULL,
          version TEXT NOT NULL,
          description TEXT NOT NULL DEFAULT '',
          enabled INTEGER NOT NULL DEFAULT 1,
          permissions_summary TEXT NOT NULL DEFAULT '[]',
          compatibility_note TEXT NOT NULL DEFAULT '',
          source TEXT NOT NULL DEFAULT 'curated'
        );

        CREATE TABLE IF NOT EXISTS saved_sessions (
          id TEXT PRIMARY KEY,
          workspace_id TEXT NOT NULL,
          label TEXT NOT NULL DEFAULT 'Auto-saved session',
          session_data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS site_permissions (
          id TEXT PRIMARY KEY,
          origin TEXT NOT NULL,
          permission_type TEXT NOT NULL,
          decision TEXT NOT NULL,
          updated_at INTEGER NOT NULL,
          UNIQUE(origin, permission_type)
        );

        CREATE TABLE IF NOT EXISTS custom_themes (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          theme_data TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS site_cookies (
          id TEXT PRIMARY KEY,
          domain TEXT NOT NULL,
          name TEXT NOT NULL,
          value_preview TEXT NOT NULL,
          secure INTEGER NOT NULL DEFAULT 1,
          http_only INTEGER NOT NULL DEFAULT 1,
          third_party INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS privacy_stats (
          stat_key TEXT PRIMARY KEY,
          stat_value INTEGER NOT NULL DEFAULT 0
        );

        CREATE INDEX IF NOT EXISTS idx_history_visit_time ON browsing_history(visit_time DESC);
        CREATE INDEX IF NOT EXISTS idx_history_url ON browsing_history(url);
        CREATE INDEX IF NOT EXISTS idx_bookmarks_folder ON bookmarks(folder_id);
        CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON ai_messages(conversation_id, created_at);
        CREATE INDEX IF NOT EXISTS idx_workspace_tabs_ws ON workspace_tabs(workspace_id, position);
      `);

      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(1, Date.now());
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }

  if (!applied.has(2)) {
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE IF NOT EXISTS exora_accounts (
          id TEXT PRIMARY KEY,
          email TEXT NOT NULL UNIQUE,
          display_name TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          password_salt TEXT NOT NULL,
          sync_salt TEXT NOT NULL,
          created_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bridge_devices (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL REFERENCES exora_accounts(id) ON DELETE CASCADE,
          device_name TEXT NOT NULL,
          platform TEXT NOT NULL,
          last_sync_at INTEGER NOT NULL
        );

        CREATE TABLE IF NOT EXISTS bridge_sync_snapshots (
          id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL REFERENCES exora_accounts(id) ON DELETE CASCADE,
          device_name TEXT NOT NULL,
          platform TEXT NOT NULL,
          encrypted_bundle TEXT NOT NULL,
          bookmark_count INTEGER NOT NULL DEFAULT 0,
          tab_count INTEGER NOT NULL DEFAULT 0,
          note_count INTEGER NOT NULL DEFAULT 0,
          updated_at INTEGER NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_bridge_devices_acc ON bridge_devices(account_id);
        CREATE INDEX IF NOT EXISTS idx_bridge_snapshots_acc ON bridge_sync_snapshots(account_id, updated_at DESC);
      `);
      db.prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)').run(2, Date.now());
      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

function seedInitialData(db: DatabaseSync): void {
  const now = Date.now();
  const wsCount = (db.prepare('SELECT COUNT(*) as cnt FROM workspaces').get() as { cnt: number }).cnt;
  if (wsCount === 0) {
    db.exec('BEGIN;');
    try {
      const insertWs = db.prepare(
        'INSERT INTO workspaces (id, name, description, color, icon, archived, startup_urls, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)'
      );
      insertWs.run(
        'ws-personal',
        'Personal',
        'Everyday browsing, reading, and personal tools',
        '#2563eb',
        'compass',
        JSON.stringify(['exora://home']),
        now,
        now
      );
      insertWs.run(
        'ws-study',
        'Study',
        'Focus environment for encyclopedia, reference docs, and notes',
        '#0d9488',
        'book-open',
        JSON.stringify(['https://en.wikipedia.org/wiki/Web_browser', 'exora://memory']),
        now,
        now
      );
      insertWs.run(
        'ws-work',
        'Work',
        'Engineering documentation, specifications, and repositories',
        '#4f46e5',
        'briefcase',
        JSON.stringify(['https://developer.mozilla.org', 'https://github.com']),
        now,
        now
      );
      insertWs.run(
        'ws-research',
        'Research',
        'Multi-tab comparison, EXORA Intel, and EXORA Memory',
        '#d97706',
        'layers',
        JSON.stringify(['exora://intel', 'https://news.ycombinator.com']),
        now,
        now
      );

      const insertSetting = db.prepare(
        'INSERT OR IGNORE INTO app_settings (setting_key, setting_value, updated_at) VALUES (?, ?, ?)'
      );
      for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
        insertSetting.run(key, JSON.stringify(val), now);
      }

      const insertFolder = db.prepare(
        'INSERT INTO bookmark_folders (id, name, parent_id, position) VALUES (?, ?, ?, ?)'
      );
      insertFolder.run('bf-reference', 'Reference & Docs', null, 0);
      insertFolder.run('bf-engineering', 'Web Engineering', null, 1);

      const insertBm = db.prepare(
        'INSERT INTO bookmarks (id, title, url, folder_id, is_favorite, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      );
      insertBm.run('bm-1', 'Wikipedia', 'https://en.wikipedia.org', 'bf-reference', 1, now, now);
      insertBm.run('bm-2', 'MDN Web Docs', 'https://developer.mozilla.org', 'bf-engineering', 1, now, now);
      insertBm.run('bm-3', 'W3C Web Standards', 'https://www.w3.org', 'bf-engineering', 0, now, now);
      insertBm.run('bm-4', 'Hacker News', 'https://news.ycombinator.com', null, 1, now, now);
      insertBm.run('bm-5', 'Example Domain', 'https://example.com', 'bf-reference', 0, now, now);

      const insertExt = db.prepare(
        'INSERT INTO extension_records (id, extension_id, name, version, description, enabled, permissions_summary, compatibility_note, source) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
      );
      insertExt.run(
        'ext-1',
        'exora.privacy.shield',
        'EXORA Shield Filter',
        '1.0.4',
        'Network request rule filter for known third-party tracking scripts and analytics beacons.',
        1,
        JSON.stringify(['webRequest', 'storage']),
        'Native EXORA module · Fully verified',
        'curated'
      );
      insertExt.run(
        'ext-2',
        'exora.memory.clipper',
        'EXORA Memory Clipper',
        '1.2.0',
        'Extracts clean headings, citations, and structured excerpts directly into EXORA Memory.',
        1,
        JSON.stringify(['activeTab', 'contextMenus']),
        'Native EXORA module · Fully verified',
        'curated'
      );
      insertExt.run(
        'ext-3',
        'chrome.compat.darkreader',
        'Adaptive Page Contrast',
        '4.9.8',
        'Applies accessible contrast adjustments to high-glare light webpages.',
        0,
        JSON.stringify(['activeTab', 'scripting']),
        'MV3 Chromium subset · Requires per-site permission',
        'curated'
      );

      const insertTheme = db.prepare(
        'INSERT OR IGNORE INTO custom_themes (id, name, theme_data, created_at) VALUES (?, ?, ?, ?)'
      );
      for (const preset of THEME_PRESETS) {
        insertTheme.run(preset.id, preset.name, JSON.stringify(preset), now);
      }

      db.prepare('INSERT INTO collections (id, name, description, created_at) VALUES (?, ?, ?, ?)').run(
        'col-browser-arch',
        'Browser Engineering Research',
        'Architecture notes on Chromium, Electron WebContentsView, Android WebView, and local-first SQLite design.',
        now
      );
      db.prepare(
        'INSERT INTO collection_items (id, collection_id, item_type, title, url, content_reference, tags, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        'ci-1',
        'col-browser-arch',
        'page',
        'MDN Web Docs — Web Security',
        'https://developer.mozilla.org/en-US/docs/Web/Security',
        'Key browser isolation principles: CSP, Same-Origin Policy, and secure transport.',
        JSON.stringify(['security', 'standards']),
        now
      );
      db.prepare(
        'INSERT INTO notes (id, title, content, source_url, collection_id, tags, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
      ).run(
        'note-1',
        'EXORA Architecture Checklist',
        '1. Isolate remote web content inside WebContentsView with sandbox: true and contextIsolation: true.\n2. Keep personal bookmarks, history, and encrypted vault entries in local SQLite.\n3. Require explicit user consent before sharing active page text with EXORA AI.',
        null,
        'col-browser-arch',
        JSON.stringify(['architecture', 'exora']),
        now,
        now
      );

      db.prepare('INSERT OR IGNORE INTO privacy_stats (stat_key, stat_value) VALUES (?, ?)').run(
        'trackers_blocked',
        0
      );
      db.prepare('INSERT OR IGNORE INTO privacy_stats (stat_key, stat_value) VALUES (?, ?)').run(
        'https_upgrades',
        0
      );

      db.exec('COMMIT;');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    }
  }
}

export function createDatabaseBackup(): string {
  const backupDir = path.join(resolveDataDir(), 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `exora-backup-${Date.now()}.db`);
  fs.copyFileSync(DB_PATH, backupFile);
  return backupFile;
}
