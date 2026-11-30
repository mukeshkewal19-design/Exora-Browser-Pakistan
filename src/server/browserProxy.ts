import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';
import { DANGEROUS_EXTENSIONS, KNOWN_TRACKER_PATTERNS } from '../shared/constants.ts';
import type { FetchedPageData } from '../shared/types.ts';
import { getDb } from './db.ts';

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === '::1' || lower === '::') return true;
    if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80')) return true;
    if (lower.startsWith('::ffff:')) {
      return isPrivateIp(lower.replace('::ffff:', ''));
    }
    return false;
  }
  return true;
}

export async function validateSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid URL format.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`Unsupported protocol "${parsed.protocol}". Only http and https are allowed.`);
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Access to local or internal network hostnames is blocked.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Access to private or loopback IP addresses is blocked.');
    }
    return parsed;
  }

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records.length) {
      throw new Error(`Could not resolve DNS for ${host}.`);
    }
    for (const rec of records) {
      if (isPrivateIp(rec.address)) {
        throw new Error(`Resolved address for ${host} is in a restricted network range.`);
      }
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes('restricted')) {
      throw err;
    }
    throw new Error(`DNS lookup failed for ${host}. Check your internet connection or address.`);
  }

  return parsed;
}

export function evaluateUrlReputation(urlObj: URL): {
  status: 'nominal' | 'caution' | 'warning';
  reasons: string[];
} {
  const reasons: string[] = [];
  let status: 'nominal' | 'caution' | 'warning' = 'nominal';

  if (urlObj.protocol !== 'https:') {
    status = 'caution';
    reasons.push('Connection is unencrypted (HTTP). Traffic can be observed in transit.');
  } else {
    reasons.push('Transport uses HTTPS. Verify domain identity before entering sensitive credentials.');
  }

  if (urlObj.hostname.includes('xn--')) {
    status = 'warning';
    reasons.push('Internationalized Punycode domain detected; verify against lookalike homographs.');
  }

  const lowerPath = urlObj.pathname.toLowerCase();
  if (DANGEROUS_EXTENSIONS.some((ext) => lowerPath.endsWith(ext))) {
    status = 'warning';
    reasons.push('URL points directly to an executable or script file type.');
  }

  if (urlObj.username || urlObj.password) {
    status = 'warning';
    reasons.push('URL embeds credentials in the authority segment, a common phishing pattern.');
  }

  return { status, reasons };
}

export async function fetchPdfBuffer(rawUrl: string): Promise<{ buffer: Buffer; finalUrl: string; filename: string }> {
  const validatedUrl = await validateSafeExternalUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(validatedUrl.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'EXORA/1.0.0 PDFReader',
        Accept: 'application/pdf,*/*',
      },
    });
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF (HTTP ${response.status}).`);
    }
    const contentLength = Number(response.headers.get('content-length') || 0);
    if (contentLength > 10 * 1024 * 1024) {
      throw new Error('PDF exceeds 10 MB inspection limit.');
    }
    const arrayBuf = await response.arrayBuffer();
    if (arrayBuf.byteLength > 10 * 1024 * 1024) {
      throw new Error('PDF exceeds 10 MB inspection limit.');
    }
    const finalUrl = response.url || validatedUrl.toString();
    const filename = new URL(finalUrl).pathname.split('/').pop() || 'document.pdf';
    return { buffer: Buffer.from(arrayBuf), finalUrl, filename };
  } finally {
    clearTimeout(timeout);
  }
}

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) EXORA/1.0.0 Chrome/134.0.0.0 Safari/537.36';

interface SearchResultEntry {
  title: string;
  url: string;
  displayUrl: string;
  snippet: string;
}

interface YoutubeVideoEntry {
  id: string;
  title: string;
  channel: string;
  views: string;
  duration: string;
  thumb: string;
}

function decodeBingTrackingUrl(rawHref: string): string {
  try {
    const parsed = new URL(rawHref);
    if (parsed.hostname.endsWith('bing.com') && parsed.pathname.startsWith('/ck/')) {
      const encoded = parsed.searchParams.get('u');
      if (encoded && encoded.startsWith('a1')) {
        const b64 = encoded.slice(2).replace(/-/g, '+').replace(/_/g, '/');
        const decoded = Buffer.from(b64, 'base64').toString('utf8');
        if (/^https?:\/\//i.test(decoded)) {
          return decoded;
        }
      }
    }
  } catch {
    // ignore malformed URL
  }
  return rawHref;
}

function detectSearchEngineUrl(urlObj: URL): {
  isSearchPage: boolean;
  engine: 'google' | 'bing' | 'duckduckgo' | 'brave' | null;
  query: string;
} {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.toLowerCase();

  if (/(^|\.)google\.[a-z.]+$/.test(host)) {
    const q = urlObj.searchParams.get('q') || '';
    if (path === '/search' || q) return { isSearchPage: true, engine: 'google', query: q.trim() };
    if (path === '/' || path === '') return { isSearchPage: true, engine: 'google', query: '' };
  }
  if (/(^|\.)bing\.com$/.test(host)) {
    const q = urlObj.searchParams.get('q') || '';
    if (path === '/search' || q) return { isSearchPage: true, engine: 'bing', query: q.trim() };
    if (path === '/' || path === '') return { isSearchPage: true, engine: 'bing', query: '' };
  }
  if (host === 'duckduckgo.com' || host === 'www.duckduckgo.com' || host === 'html.duckduckgo.com') {
    const q = urlObj.searchParams.get('q') || '';
    return { isSearchPage: true, engine: 'duckduckgo', query: q.trim() };
  }
  if (host === 'search.brave.com') {
    const q = urlObj.searchParams.get('q') || '';
    return { isSearchPage: true, engine: 'brave', query: q.trim() };
  }
  return { isSearchPage: false, engine: null, query: '' };
}

function detectYoutubeUrl(urlObj: URL): {
  isYoutube: boolean;
  mode: 'watch' | 'search' | 'home';
  videoId: string;
  query: string;
} {
  const host = urlObj.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const id = urlObj.pathname.replace(/^\//, '').split('/')[0] || '';
    return { isYoutube: true, mode: id ? 'watch' : 'home', videoId: id, query: '' };
  }
  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    const v = urlObj.searchParams.get('v') || '';
    if (urlObj.pathname.startsWith('/watch') && v) {
      return { isYoutube: true, mode: 'watch', videoId: v, query: '' };
    }
    if (urlObj.pathname.startsWith('/shorts/')) {
      const id = urlObj.pathname.split('/')[2] || '';
      if (id) return { isYoutube: true, mode: 'watch', videoId: id, query: '' };
    }
    if (urlObj.pathname.startsWith('/results')) {
      return {
        isYoutube: true,
        mode: 'search',
        videoId: '',
        query: (urlObj.searchParams.get('search_query') || '').trim(),
      };
    }
    return { isYoutube: true, mode: 'home', videoId: '', query: '' };
  }
  return { isYoutube: false, mode: 'home', videoId: '', query: '' };
}

function collectYoutubeVideos(node: unknown, out: YoutubeVideoEntry[] = [], seen = new Set<string>()): YoutubeVideoEntry[] {
  if (!node || typeof node !== 'object' || out.length >= 24) return out;
  if (Array.isArray(node)) {
    for (const item of node) {
      collectYoutubeVideos(item, out, seen);
      if (out.length >= 24) break;
    }
    return out;
  }

  const record = node as Record<string, unknown>;
  const vr = (record.videoRenderer || record.compactVideoRenderer || record.gridVideoRenderer) as
    | Record<string, unknown>
    | undefined;
  if (vr && typeof vr.videoId === 'string' && !seen.has(vr.videoId)) {
    const id = vr.videoId;
    const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
    const title =
      titleObj?.runs?.map((r) => r.text || '').join('') || titleObj?.simpleText || 'YouTube Video';
    const ownerObj = (vr.ownerText || vr.longBylineText || vr.shortBylineText) as
      | { runs?: Array<{ text?: string }> }
      | undefined;
    const channel = ownerObj?.runs?.[0]?.text || 'YouTube Creator';
    const viewObj = (vr.shortViewCountText || vr.viewCountText) as
      | { simpleText?: string; runs?: Array<{ text?: string }> }
      | undefined;
    const views =
      viewObj?.simpleText || viewObj?.runs?.map((r) => r.text || '').join('') || '';
    const lenObj = vr.lengthText as { simpleText?: string } | undefined;
    const duration = lenObj?.simpleText || '';
    const thumbs = (vr.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined)?.thumbnails;
    const thumb = thumbs?.[thumbs.length - 1]?.url || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

    seen.add(id);
    out.push({ id, title, channel, views, duration, thumb });
  }

  // Handle newer YouTube lockupViewModel cards
  const lockup = record.lockupViewModel as Record<string, unknown> | undefined;
  if (lockup && typeof lockup.contentId === 'string' && !seen.has(lockup.contentId) && lockup.contentId.length === 11) {
    const id = lockup.contentId;
    const meta = lockup.metadata as { lockupMetadataViewModel?: { title?: { content?: string } } } | undefined;
    const title = meta?.lockupMetadataViewModel?.title?.content || '';
    if (title) {
      seen.add(id);
      out.push({
        id,
        title,
        channel: 'YouTube',
        views: '',
        duration: '',
        thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
      });
    }
  }

  for (const val of Object.values(record)) {
    if (typeof val === 'object' && val !== null) {
      collectYoutubeVideos(val, out, seen);
      if (out.length >= 24) break;
    }
  }
  return out;
}

async function fetchYoutubeData(targetUrl: string): Promise<{
  title: string;
  description: string;
  videoId: string;
  channel: string;
  views: string;
  videos: YoutubeVideoEntry[];
}> {
  const parsed = new URL(targetUrl);
  const ytInfo = detectYoutubeUrl(parsed);
  const fetchUrl =
    ytInfo.mode === 'watch'
      ? `https://www.youtube.com/watch?v=${encodeURIComponent(ytInfo.videoId)}`
      : ytInfo.mode === 'search'
      ? `https://www.youtube.com/results?search_query=${encodeURIComponent(ytInfo.query)}`
      : 'https://www.youtube.com/';

  const resp = await fetch(fetchUrl, {
    headers: { 'User-Agent': BROWSER_USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
  });
  const html = await resp.text();
  const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/);
  let data: Record<string, unknown> | null = null;
  if (match?.[1]) {
    try {
      data = JSON.parse(match[1]) as Record<string, unknown>;
    } catch {
      data = null;
    }
  }

  let title = ytInfo.mode === 'search' ? `${ytInfo.query} - YouTube` : 'YouTube';
  let description = 'YouTube Video & Media Explorer in EXORA Browser';
  let channel = '';
  let views = '';

  if (ytInfo.mode === 'watch' && data) {
    const contents = (
      data.contents as {
        twoColumnWatchNextResults?: {
          results?: { results?: { contents?: Array<Record<string, unknown>> } };
        };
      }
    )?.twoColumnWatchNextResults?.results?.results?.contents;
    const primary = contents?.find((c) => c.videoPrimaryInfoRenderer)?.videoPrimaryInfoRenderer as
      | {
          title?: { runs?: Array<{ text?: string }> };
          viewCount?: { videoViewCountRenderer?: { viewCount?: { simpleText?: string } } };
        }
      | undefined;
    const secondary = contents?.find((c) => c.videoSecondaryInfoRenderer)?.videoSecondaryInfoRenderer as
      | {
          owner?: { videoOwnerRenderer?: { title?: { runs?: Array<{ text?: string }> } } };
          attributedDescription?: { content?: string };
        }
      | undefined;
    const parsedTitle = primary?.title?.runs?.map((r) => r.text || '').join('');
    if (parsedTitle) title = `${parsedTitle} - YouTube`;
    channel = secondary?.owner?.videoOwnerRenderer?.title?.runs?.[0]?.text || 'YouTube Channel';
    views = primary?.viewCount?.videoViewCountRenderer?.viewCount?.simpleText || '';
    if (secondary?.attributedDescription?.content) {
      description = secondary.attributedDescription.content.slice(0, 500);
    }
  }

  let videos = data ? collectYoutubeVideos(data) : [];
  if (videos.length === 0 && ytInfo.mode === 'home') {
    // YouTube home without login cookies sometimes omits shelf videos; fetch trending/popular feed cleanly
    const popResp = await fetch('https://www.youtube.com/results?search_query=trending+music+tech+news', {
      headers: { 'User-Agent': BROWSER_USER_AGENT, 'Accept-Language': 'en-US,en;q=0.9' },
    });
    const popHtml = await popResp.text();
    const popMatch = popHtml.match(/var ytInitialData = (\{.*?\});<\/script>/);
    if (popMatch?.[1]) {
      try {
        videos = collectYoutubeVideos(JSON.parse(popMatch[1]));
      } catch {
        // ignore
      }
    }
  }

  return { title, description, videoId: ytInfo.videoId, channel, views, videos };
}

async function fetchLiveWebSearch(
  query: string,
  engine: 'google' | 'bing' | 'duckduckgo' | 'brave'
): Promise<{
  results: SearchResultEntry[];
  youtubeVideos: YoutubeVideoEntry[];
}> {
  const results: SearchResultEntry[] = [];
  const seenUrls = new Set<string>();

  try {
    const bingUrl = `https://www.bing.com/search?q=${encodeURIComponent(query)}&setlang=en`;
    const resp = await fetch(bingUrl, {
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    if (resp.ok) {
      const html = await resp.text();
      const $ = cheerio.load(html);
      $('li.b_algo').each((_, el) => {
        const anchor = $(el).find('h2 a').first();
        const rawHref = anchor.attr('href');
        const title = anchor.text().replace(/\s+/g, ' ').trim();
        if (!rawHref || !title) return;
        const cleanUrl = decodeBingTrackingUrl(rawHref);
        if (!/^https?:\/\//i.test(cleanUrl) || seenUrls.has(cleanUrl)) return;
        seenUrls.add(cleanUrl);
        const snippet =
          $(el).find('.b_caption p, .b_lineclamp2, .b_lineclamp3, .b_paractl').first().text().replace(/\s+/g, ' ').trim() ||
          '';
        let displayUrl = cleanUrl;
        try {
          const u = new URL(cleanUrl);
          displayUrl = `${u.hostname}${u.pathname === '/' ? '' : u.pathname}`;
        } catch {
          // ignore
        }
        results.push({ title, url: cleanUrl, displayUrl, snippet });
      });
    }
  } catch {
    // continue to Wikipedia fallback if network hiccups
  }

  // Wikipedia OpenSearch enrichment/fallback if results are sparse
  if (results.length < 3) {
    try {
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=6&format=json`;
      const wikiResp = await fetch(wikiUrl, { headers: { 'User-Agent': BROWSER_USER_AGENT } });
      if (wikiResp.ok) {
        const data = (await wikiResp.json()) as [string, string[], string[], string[]];
        const titles = data[1] || [];
        const snippets = data[2] || [];
        const urls = data[3] || [];
        for (let i = 0; i < titles.length; i++) {
          const url = urls[i];
          if (url && !seenUrls.has(url)) {
            seenUrls.add(url);
            results.push({
              title: `${titles[i]} — Wikipedia`,
              url,
              displayUrl: `en.wikipedia.org/wiki/${encodeURIComponent(titles[i].replace(/\s+/g, '_'))}`,
              snippet: snippets[i] || `Wikipedia article on ${titles[i]}.`,
            });
          }
        }
      }
    } catch {
      // ignore
    }
  }

  // Include live YouTube video matches automatically when query looks video/YouTube-oriented or has YouTube hits
  let youtubeVideos: YoutubeVideoEntry[] = [];
  const wantsVideo =
    /\b(youtube|video|videos|watch|song|songs|music|trailer|tutorial|course|podcast|coke studio|movie)\b/i.test(query) ||
    results.some((r) => r.url.includes('youtube.com'));
  if (wantsVideo || engine === 'google') {
    try {
      const yt = await fetchYoutubeData(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`);
      youtubeVideos = yt.videos.slice(0, wantsVideo ? 6 : 3);
    } catch {
      youtubeVideos = [];
    }
  }

  return { results, youtubeVideos };
}

function buildSearchReadableHtml(
  query: string,
  engine: string,
  results: SearchResultEntry[],
  youtubeVideos: YoutubeVideoEntry[]
): string {
  const parts: string[] = [];
  if (!query) {
    parts.push(`<p><strong>${escapeHtml(engine.toUpperCase())} Search Home</strong> — Enter a query in the search box or address bar to search the web.</p>`);
    return parts.join('');
  }
  if (youtubeVideos.length > 0) {
    parts.push('<h2>Video Results</h2><ul>');
    for (const v of youtubeVideos) {
      parts.push(
        `<li><a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}">${escapeHtml(v.title)}</a> — ${escapeHtml(v.channel)} ${v.duration ? `(${escapeHtml(v.duration)})` : ''}</li>`
      );
    }
    parts.push('</ul>');
  }
  parts.push(`<h2>Web Results for "${escapeHtml(query)}"</h2>`);
  if (results.length === 0) {
    parts.push('<p>No search results were returned for this query.</p>');
  } else {
    for (const r of results) {
      parts.push(
        `<div style="margin-bottom:14px"><div><a href="${escapeHtml(r.url)}"><strong>${escapeHtml(r.title)}</strong></a></div><div style="font-size:12px;color:#059669">${escapeHtml(r.displayUrl)}</div><p>${escapeHtml(r.snippet)}</p></div>`
      );
    }
  }
  return parts.join('');
}

function buildYoutubeReadableHtml(yt: {
  title: string;
  description: string;
  videoId: string;
  channel: string;
  views: string;
  videos: YoutubeVideoEntry[];
}): string {
  const parts: string[] = [];
  if (yt.videoId) {
    parts.push(
      `<p><strong>Channel:</strong> ${escapeHtml(yt.channel)}${yt.views ? ` · ${escapeHtml(yt.views)}` : ''}</p>`,
      `<p>${escapeHtml(yt.description)}</p>`
    );
  }
  if (yt.videos.length > 0) {
    parts.push('<h2>Videos</h2><ul>');
    for (const v of yt.videos) {
      parts.push(
        `<li><a href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}">${escapeHtml(v.title)}</a> — ${escapeHtml(v.channel)} ${v.duration ? `(${escapeHtml(v.duration)})` : ''} ${v.views ? `· ${escapeHtml(v.views)}` : ''}</li>`
      );
    }
    parts.push('</ul>');
  }
  return parts.join('') || '<p>YouTube video feed loaded.</p>';
}

function buildBridgeScript(tabId?: string): string {
  const safeTabId = JSON.stringify(tabId || '');
  return `<script>
(function(){
  var TAB_ID = ${safeTabId};
  document.addEventListener('click', function(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (!href || href.charAt(0) === '#') return;
    var abs = a.href || href;
    if (/^https?:\\/\\//i.test(abs)) {
      e.preventDefault();
      window.parent.postMessage({ type: 'EXORA_NAVIGATE', tabId: TAB_ID, url: abs }, '*');
    }
  }, true);
  document.addEventListener('submit', function(e) {
    var form = e.target;
    if (!form || form.tagName !== 'FORM') return;
    e.preventDefault();
    var action = form.getAttribute('action') || window.location.href;
    try {
      var u = new URL(action, window.location.href);
      var fd = new FormData(form);
      fd.forEach(function(val, key) {
        if (typeof val === 'string') u.searchParams.set(key, val);
      });
      if (/^https?:\\/\\//i.test(u.toString())) {
        window.parent.postMessage({ type: 'EXORA_NAVIGATE', tabId: TAB_ID, url: u.toString() }, '*');
      }
    } catch (_) {}
  }, true);
})();
</script>`;
}

function renderSearchHtmlDocument(opts: {
  query: string;
  engine: 'google' | 'bing' | 'duckduckgo' | 'brave';
  results: SearchResultEntry[];
  youtubeVideos: YoutubeVideoEntry[];
  tabId?: string;
  dark?: boolean;
}): string {
  const { query, engine, results, youtubeVideos, tabId, dark } = opts;
  const engineMeta = {
    google: { label: 'Google Search', action: 'https://www.google.com/search', param: 'q', accent: '#2563eb' },
    bing: { label: 'Bing Search', action: 'https://www.bing.com/search', param: 'q', accent: '#0284c7' },
    duckduckgo: { label: 'DuckDuckGo', action: 'https://duckduckgo.com/', param: 'q', accent: '#ea580c' },
    brave: { label: 'Brave Search', action: 'https://search.brave.com/search', param: 'q', accent: '#f97316' },
  }[engine];

  const bg = dark ? '#0b101b' : '#f8fafc';
  const cardBg = dark ? '#111827' : '#ffffff';
  const border = dark ? '#1e293b' : '#e2e8f0';
  const text = dark ? '#f1f5f9' : '#0f172a';
  const muted = dark ? '#94a3b8' : '#475569';
  const linkColor = dark ? '#60a5fa' : '#1d4ed8';
  const urlColor = dark ? '#34d399' : '#047857';

  const resultCards = results
    .map(
      (r) => `
    <article class="result-card">
      <div class="result-url">${escapeHtml(r.displayUrl)}</div>
      <a class="result-title" href="${escapeHtml(r.url)}">${escapeHtml(r.title)}</a>
      <p class="result-snippet">${escapeHtml(r.snippet)}</p>
    </article>`
    )
    .join('');

  const videoCards =
    youtubeVideos.length > 0
      ? `
    <section class="video-strip">
      <div class="section-heading">YouTube Videos for "${escapeHtml(query)}"</div>
      <div class="video-grid">
        ${youtubeVideos
          .map(
            (v) => `
          <a class="video-card" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}">
            <div class="thumb-wrap">
              <img src="${escapeHtml(v.thumb)}" alt="${escapeHtml(v.title)}" loading="lazy" />
              ${v.duration ? `<span class="dur">${escapeHtml(v.duration)}</span>` : ''}
            </div>
            <div class="video-meta">
              <div class="video-title">${escapeHtml(v.title)}</div>
              <div class="video-sub">${escapeHtml(v.channel)}${v.views ? ` · ${escapeHtml(v.views)}` : ''}</div>
            </div>
          </a>`
          )
          .join('')}
      </div>
    </section>`
      : '';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="referrer" content="no-referrer" />
<title>${query ? `${escapeHtml(query)} — ${engineMeta.label}` : engineMeta.label}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:${bg};color:${text};line-height:1.55}
  .topbar{position:sticky;top:0;z-index:10;background:${cardBg};border-bottom:1px solid ${border};padding:14px 24px}
  .topbar-inner{max-width:960px;margin:0 auto;display:flex;flex-direction:column;gap:10px}
  .search-row{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
  .brand{font-weight:700;font-size:17px;letter-spacing:-0.02em;color:${engineMeta.accent};text-decoration:none}
  .search-form{flex:1;min-width:240px;display:flex;gap:8px}
  .search-input{flex:1;padding:10px 14px;border-radius:10px;border:1px solid ${border};background:${bg};color:${text};font-size:14px;outline:none}
  .search-input:focus{border-color:${engineMeta.accent}}
  .search-btn{padding:10px 18px;border-radius:10px;border:0;background:${engineMeta.accent};color:#fff;font-weight:600;font-size:13px;cursor:pointer}
  .tabs{display:flex;gap:14px;font-size:12px;font-weight:600;flex-wrap:wrap}
  .tabs a{color:${muted};text-decoration:none;padding:4px 8px;border-radius:6px}
  .tabs a.active,.tabs a:hover{color:${engineMeta.accent};background:${dark ? 'rgba(59,130,246,0.12)' : 'rgba(37,99,235,0.08)'}}
  .main{max-width:960px;margin:0 auto;padding:24px}
  .hero{text-align:center;padding:64px 16px}
  .hero h1{font-size:32px;margin:0 0 8px}
  .hero p{color:${muted};margin:0 0 24px;font-size:14px}
  .section-heading{font-size:13px;font-weight:700;color:${muted};margin-bottom:12px;text-transform:uppercase;letter-spacing:0.04em}
  .video-strip{margin-bottom:26px}
  .video-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px}
  .video-card{display:block;text-decoration:none;color:inherit;background:${cardBg};border:1px solid ${border};border-radius:12px;overflow:hidden;transition:border-color .15s}
  .video-card:hover{border-color:${engineMeta.accent}}
  .thumb-wrap{position:relative;aspect-ratio:16/9;background:#0f172a;overflow:hidden}
  .thumb-wrap img{width:100%;height:100%;object-fit:cover;display:block}
  .dur{position:absolute;bottom:6px;right:6px;background:rgba(0,0,0,.82);color:#fff;font-size:11px;font-weight:600;padding:2px 6px;border-radius:4px}
  .video-meta{padding:10px 12px}
  .video-title{font-size:13px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:4px}
  .video-sub{font-size:11px;color:${muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .results-list{display:flex;flex-direction:column;gap:14px}
  .result-card{background:${cardBg};border:1px solid ${border};border-radius:12px;padding:14px 18px}
  .result-url{font-size:12px;color:${urlColor};font-family:ui-monospace,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:4px}
  .result-title{display:inline-block;font-size:17px;font-weight:600;color:${linkColor};text-decoration:none;margin-bottom:4px}
  .result-title:hover{text-decoration:underline}
  .result-snippet{margin:0;font-size:13.5px;color:${muted}}
</style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <div class="search-row">
        <a class="brand" href="${engineMeta.action}">${engineMeta.label}</a>
        <form class="search-form" action="${engineMeta.action}" method="get">
          <input class="search-input" type="search" name="${engineMeta.param}" value="${escapeHtml(query)}" placeholder="Search the web with ${engineMeta.label}..." />
          <button class="search-btn" type="submit">Search</button>
        </form>
      </div>
      <nav class="tabs">
        <a class="${engine === 'google' ? 'active' : ''}" href="https://www.google.com/search?q=${encodeURIComponent(query)}">Google</a>
        <a class="${engine === 'bing' ? 'active' : ''}" href="https://www.bing.com/search?q=${encodeURIComponent(query)}">Bing</a>
        <a class="${engine === 'duckduckgo' ? 'active' : ''}" href="https://duckduckgo.com/?q=${encodeURIComponent(query)}">DuckDuckGo</a>
        <a href="https://www.youtube.com/results?search_query=${encodeURIComponent(query || 'trending')}">YouTube</a>
      </nav>
    </div>
  </header>
  <main class="main">
    ${
      !query
        ? `<div class="hero"><h1>${engineMeta.label}</h1><p>Type a search query above or use the EXORA address bar.</p></div>`
        : `${videoCards}<section class="results-list">${
            resultCards ||
            '<div class="result-card"><p class="result-snippet">No results matched that query.</p></div>'
          }</section>`
    }
  </main>
  ${buildBridgeScript(tabId)}
</body>
</html>`;
}

function renderYoutubeHtmlDocument(opts: {
  yt: {
    title: string;
    description: string;
    videoId: string;
    channel: string;
    views: string;
    videos: YoutubeVideoEntry[];
  };
  query: string;
  tabId?: string;
  dark?: boolean;
}): string {
  const { yt, query, tabId, dark } = opts;
  const bg = dark !== false ? '#0b0f17' : '#f8fafc';
  const card = dark !== false ? '#131a29' : '#ffffff';
  const border = dark !== false ? '#1f2937' : '#e2e8f0';
  const text = dark !== false ? '#f1f5f9' : '#0f172a';
  const muted = dark !== false ? '#94a3b8' : '#475569';

  const playerSection = yt.videoId
    ? `
    <section class="player-wrap">
      <div class="player-box">
        <iframe
          src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(yt.videoId)}?rel=0"
          title="${escapeHtml(yt.title)}"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowfullscreen
        ></iframe>
      </div>
      <h1 class="watch-title">${escapeHtml(yt.title.replace(/ - YouTube$/, ''))}</h1>
      <div class="watch-meta">${escapeHtml(yt.channel)}${yt.views ? ` · ${escapeHtml(yt.views)}` : ''}</div>
      <p class="watch-desc">${escapeHtml(yt.description)}</p>
    </section>`
    : '';

  const gridCards = yt.videos
    .map(
      (v) => `
    <a class="yt-card" href="https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}">
      <div class="yt-thumb">
        <img src="${escapeHtml(v.thumb)}" alt="${escapeHtml(v.title)}" loading="lazy" />
        ${v.duration ? `<span class="yt-dur">${escapeHtml(v.duration)}</span>` : ''}
      </div>
      <div class="yt-info">
        <div class="yt-title">${escapeHtml(v.title)}</div>
        <div class="yt-sub">${escapeHtml(v.channel)}</div>
        ${v.views ? `<div class="yt-sub">${escapeHtml(v.views)}</div>` : ''}
      </div>
    </a>`
    )
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="referrer" content="no-referrer" />
<title>${escapeHtml(yt.title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:${bg};color:${text};line-height:1.5}
  .yt-header{position:sticky;top:0;z-index:20;background:${card};border-bottom:1px solid ${border};padding:12px 24px;display:flex;align-items:center;gap:16px;flex-wrap:wrap}
  .yt-logo{font-weight:800;font-size:18px;color:#ef4444;text-decoration:none;letter-spacing:-0.02em}
  .yt-search{flex:1;min-width:220px;max-width:600px;display:flex;gap:8px}
  .yt-search input{flex:1;padding:9px 14px;border-radius:10px;border:1px solid ${border};background:${bg};color:${text};font-size:14px;outline:none}
  .yt-search input:focus{border-color:#ef4444}
  .yt-search button{padding:9px 16px;border-radius:10px;border:0;background:#ef4444;color:#fff;font-weight:600;font-size:13px;cursor:pointer}
  .yt-main{max-width:1200px;margin:0 auto;padding:24px}
  .player-wrap{margin-bottom:28px;background:${card};border:1px solid ${border};border-radius:14px;padding:18px}
  .player-box{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}
  .player-box iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
  .watch-title{font-size:20px;margin:16px 0 6px}
  .watch-meta{font-size:13px;font-weight:600;color:${muted};margin-bottom:10px}
  .watch-desc{font-size:13px;color:${muted};margin:0;white-space:pre-line}
  .section-label{font-size:14px;font-weight:700;margin:0 0 14px;color:${muted}}
  .yt-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:16px}
  .yt-card{display:block;text-decoration:none;color:inherit;background:${card};border:1px solid ${border};border-radius:12px;overflow:hidden;transition:border-color .15s}
  .yt-card:hover{border-color:#ef4444}
  .yt-thumb{position:relative;aspect-ratio:16/9;background:#000;overflow:hidden}
  .yt-thumb img{width:100%;height:100%;object-fit:cover;display:block}
  .yt-dur{position:absolute;bottom:8px;right:8px;background:rgba(0,0,0,.85);color:#fff;font-size:11px;font-weight:600;padding:2px 6px;border-radius:4px}
  .yt-info{padding:12px}
  .yt-title{font-size:14px;font-weight:600;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin-bottom:6px}
  .yt-sub{font-size:12px;color:${muted};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
</style>
</head>
<body>
  <header class="yt-header">
    <a class="yt-logo" href="https://www.youtube.com/">YouTube</a>
    <form class="yt-search" action="https://www.youtube.com/results" method="get">
      <input type="search" name="search_query" value="${escapeHtml(query)}" placeholder="Search YouTube videos..." />
      <button type="submit">Search</button>
    </form>
  </header>
  <main class="yt-main">
    ${playerSection}
    <h2 class="section-label">${yt.videoId ? 'Related & Recommended Videos' : query ? `Results for "${escapeHtml(query)}"` : 'YouTube Videos'}</h2>
    <div class="yt-grid">${gridCards || '<p>No videos found for this query.</p>'}</div>
  </main>
  ${buildBridgeScript(tabId)}
</body>
</html>`;
}

export async function fetchStylesheetAsset(rawUrl: string): Promise<string> {
  const validated = await validateSafeExternalUrl(rawUrl);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const resp = await fetch(validated.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/css,*/*;q=0.1',
      },
    });
    if (!resp.ok) return '';
    const css = (await resp.text()).slice(0, 1_500_000);
    const baseUrl = resp.url || validated.toString();
    return css.replace(/url\(\s*(['"]?)([^)'"\s]+)\1\s*\)/gi, (match, _quote, assetUrl) => {
      if (/^(data:|blob:|https?:|#)/i.test(assetUrl)) return match;
      try {
        return `url("${new URL(assetUrl, baseUrl).toString()}")`;
      } catch {
        return match;
      }
    });
  } finally {
    clearTimeout(timeout);
  }
}

export async function renderStyledWebDocument(
  rawUrl: string,
  options?: { tabId?: string; dark?: boolean; httpsFirst?: boolean }
): Promise<string> {
  let targetUrl = rawUrl.trim();
  if (options?.httpsFirst && targetUrl.startsWith('http://')) {
    targetUrl = 'https://' + targetUrl.slice('http://'.length);
  }
  const parsed = await validateSafeExternalUrl(targetUrl);

  const searchInfo = detectSearchEngineUrl(parsed);
  if (searchInfo.isSearchPage && searchInfo.engine) {
    if (!searchInfo.query) {
      return renderSearchHtmlDocument({
        query: '',
        engine: searchInfo.engine,
        results: [],
        youtubeVideos: [],
        tabId: options?.tabId,
        dark: options?.dark,
      });
    }
    const { results, youtubeVideos } = await fetchLiveWebSearch(searchInfo.query, searchInfo.engine);
    return renderSearchHtmlDocument({
      query: searchInfo.query,
      engine: searchInfo.engine,
      results,
      youtubeVideos,
      tabId: options?.tabId,
      dark: options?.dark,
    });
  }

  const ytInfo = detectYoutubeUrl(parsed);
  if (ytInfo.isYoutube) {
    const yt = await fetchYoutubeData(parsed.toString());
    return renderYoutubeHtmlDocument({
      yt,
      query: ytInfo.query,
      tabId: options?.tabId,
      dark: options?.dark,
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  let resp: Response;
  try {
    resp = await fetch(parsed.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
  } finally {
    clearTimeout(timeout);
  }

  const finalUrl = resp.url || parsed.toString();
  await validateSafeExternalUrl(finalUrl);
  const contentType = (resp.headers.get('content-type') || 'text/html').toLowerCase();
  if (!contentType.includes('text/html') && !contentType.includes('xhtml')) {
    const body = await resp.text();
    return `<!doctype html><html><head><meta charset="utf-8" /></head><body style="margin:0;padding:24px;font-family:ui-monospace,monospace;white-space:pre-wrap;background:${options?.dark ? '#0b101b' : '#ffffff'};color:${options?.dark ? '#e2e8f0' : '#0f172a'}">${escapeHtml(body.slice(0, 100_000))}</body></html>`;
  }

  const rawHtml = (await resp.text()).slice(0, 1_800_000);
  const $ = cheerio.load(rawHtml);

  // Strip scripts & unsafe embeddings while preserving ALL stylesheets, <style> blocks, layout, and media
  $('script, noscript, object, embed, base, meta[http-equiv="refresh"], link[rel="preload"][as="script"], link[rel="modulepreload"]').remove();
  $('iframe').each((_, el) => {
    const src = $(el).attr('src') || '';
    if (!/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com|player\.vimeo\.com)\//i.test(src)) {
      $(el).remove();
    }
  });

  // Proxy external stylesheet links through /api/browse/css so CORP/CORS never strips CSS
  $('link[rel]').each((_, el) => {
    const rel = ($(el).attr('rel') || '').toLowerCase();
    const href = $(el).attr('href');
    if (!href) return;
    try {
      const absHref = new URL(href, finalUrl).toString();
      if (rel.includes('stylesheet')) {
        $(el).attr('href', `/api/browse/css?url=${encodeURIComponent(absHref)}`);
        $(el).removeAttr('integrity');
        $(el).removeAttr('crossorigin');
      } else {
        $(el).attr('href', absHref);
      }
    } catch {
      // ignore invalid URL
    }
  });

  $('*').each((_, el) => {
    const elem = $(el);
    const attribs = (el as unknown as { attribs?: Record<string, string> }).attribs || {};
    for (const attr of Object.keys(attribs)) {
      if (attr.toLowerCase().startsWith('on')) {
        elem.removeAttr(attr);
      }
    }
    const href = elem.attr('href');
    const tagName = (el as { tagName?: string }).tagName?.toLowerCase();
    if (href && tagName !== 'link') {
      if (/^\s*(javascript|vbscript):/i.test(href)) {
        elem.removeAttr('href');
      } else if (!href.startsWith('#')) {
        try {
          elem.attr('href', new URL(href, finalUrl).toString());
        } catch {
          // ignore
        }
      }
    }
    const lazySrc = elem.attr('data-src') || elem.attr('data-lazy-src');
    const src = elem.attr('src') || lazySrc;
    if (src) {
      if (/^\s*(javascript|vbscript):/i.test(src)) {
        elem.removeAttr('src');
      } else if (!src.startsWith('data:')) {
        try {
          elem.attr('src', new URL(src, finalUrl).toString());
        } catch {
          // ignore
        }
      }
    }
    const action = elem.attr('action');
    if (action) {
      try {
        elem.attr('action', new URL(action, finalUrl).toString());
      } catch {
        // ignore
      }
    }
  });

  if ($('head').length === 0) {
    $('html').prepend('<head></head>');
  }
  $('head').prepend(`<base href="${escapeHtml(finalUrl)}" /><meta name="referrer" content="no-referrer" />`);
  $('head').append(
    `<style>
      html, body { max-width: 100%; overflow-x: auto; }
      img, svg, video { max-width: 100%; }
      ${
        options?.dark
          ? 'html { filter: invert(0.92) hue-rotate(180deg); background: #fff; } img, video, iframe { filter: invert(1) hue-rotate(180deg); }'
          : ''
      }
    </style>`
  );

  if ($('body').length > 0) {
    $('body').append(buildBridgeScript(options?.tabId));
  } else {
    $.root().append(buildBridgeScript(options?.tabId));
  }

  return $.html();
}

export async function fetchSanitizedWebPage(
  rawUrl: string,
  options?: {
    httpsFirst?: boolean;
    trackingProtection?: string;
    blockThirdPartyCookies?: boolean;
    isPrivate?: boolean;
  }
): Promise<FetchedPageData> {
  let targetUrl = rawUrl.trim();
  if (options?.httpsFirst && targetUrl.startsWith('http://')) {
    targetUrl = 'https://' + targetUrl.slice('http://'.length);
  }

  const validatedUrl = await validateSafeExternalUrl(targetUrl);

  // Dedicated real Search Engine handler (Google / Bing / DuckDuckGo / Brave)
  const searchInfo = detectSearchEngineUrl(validatedUrl);
  if (searchInfo.isSearchPage && searchInfo.engine) {
    const engineTitle =
      searchInfo.engine === 'google'
        ? 'Google'
        : searchInfo.engine === 'bing'
        ? 'Bing'
        : searchInfo.engine === 'duckduckgo'
        ? 'DuckDuckGo'
        : 'Brave Search';
    if (!searchInfo.query) {
      return {
        url: rawUrl,
        finalUrl: validatedUrl.toString(),
        title: engineTitle,
        description: `${engineTitle} Search Hub inside EXORA Browser`,
        siteName: engineTitle,
        favicon: `${validatedUrl.origin}/favicon.ico`,
        https: validatedUrl.protocol === 'https:',
        frameable: true,
        isPdf: false,
        extractionOk: true,
        extractionError: null,
        statusCode: 200,
        contentType: 'text/html',
        headers: {},
        readableHtml: buildSearchReadableHtml('', engineTitle, [], []),
        plainText: `${engineTitle} Search homepage ready.`,
        wordCount: 5,
        readingMinutes: 1,
        links: [],
        trackersDetected: [],
        reputation: evaluateUrlReputation(validatedUrl),
      };
    }

    const { results, youtubeVideos } = await fetchLiveWebSearch(searchInfo.query, searchInfo.engine);
    const links: Array<{ text: string; href: string }> = [
      ...results.map((r) => ({ text: r.title, href: r.url })),
      ...youtubeVideos.map((v) => ({ text: v.title, href: `https://www.youtube.com/watch?v=${v.id}` })),
    ].slice(0, 60);
    const plainText = [
      ...youtubeVideos.map((v) => `[Video] ${v.title} (${v.channel}) - https://www.youtube.com/watch?v=${v.id}`),
      ...results.map((r) => `${r.title} (${r.url})\n${r.snippet}`),
    ].join('\n\n');
    return {
      url: rawUrl,
      finalUrl: validatedUrl.toString(),
      title: `${searchInfo.query} - ${engineTitle} Search`,
      description: `Live search results for "${searchInfo.query}"`,
      siteName: engineTitle,
      favicon: `${validatedUrl.origin}/favicon.ico`,
      https: validatedUrl.protocol === 'https:',
      frameable: true,
      isPdf: false,
      extractionOk: plainText.length > 0,
      extractionError: plainText.length > 0 ? null : 'No live search results were returned for this query.',
      statusCode: 200,
      contentType: 'text/html',
      headers: {},
      readableHtml: buildSearchReadableHtml(searchInfo.query, engineTitle, results, youtubeVideos),
      plainText,
      wordCount: plainText ? plainText.split(/\s+/).length : 0,
      readingMinutes: 1,
      links,
      trackersDetected: [],
      reputation: evaluateUrlReputation(validatedUrl),
    };
  }

  // Dedicated YouTube handler (Home, Search, Watch) using real ytInitialData
  const ytInfo = detectYoutubeUrl(validatedUrl);
  if (ytInfo.isYoutube) {
    const yt = await fetchYoutubeData(validatedUrl.toString());
    const links = yt.videos.map((v) => ({
      text: v.title,
      href: `https://www.youtube.com/watch?v=${v.id}`,
    }));
    const plainText = [
      yt.videoId ? `Video: ${yt.title}\nChannel: ${yt.channel} ${yt.views}\n${yt.description}` : '',
      ...yt.videos.map((v) => `${v.title} — ${v.channel} ${v.duration} ${v.views} (https://www.youtube.com/watch?v=${v.id})`),
    ]
      .filter(Boolean)
      .join('\n\n');
    return {
      url: rawUrl,
      finalUrl: validatedUrl.toString(),
      title: yt.title,
      description: yt.description,
      siteName: 'YouTube',
      favicon: 'https://www.youtube.com/favicon.ico',
      https: true,
      frameable: true,
      isPdf: false,
      extractionOk: plainText.length > 0,
      extractionError: plainText.length > 0 ? null : 'YouTube returned no video metadata.',
      statusCode: 200,
      contentType: 'text/html',
      headers: {},
      readableHtml: buildYoutubeReadableHtml(yt),
      plainText,
      wordCount: plainText ? plainText.split(/\s+/).length : 0,
      readingMinutes: 1,
      links,
      trackersDetected: [],
      reputation: evaluateUrlReputation(validatedUrl),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  let response: Response;
  try {
    response = await fetch(validatedUrl.toString(), {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': BROWSER_USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,application/pdf;q=0.8,*/*;q=0.7',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
  } catch (err) {
    if (options?.httpsFirst && targetUrl !== rawUrl.trim() && rawUrl.trim().startsWith('http://')) {
      return fetchSanitizedWebPage(rawUrl, { ...options, httpsFirst: false });
    }
    const msg = err instanceof Error ? err.message : 'Network error';
    throw new Error(`Unable to load ${validatedUrl.hostname}: ${msg}`);
  } finally {
    clearTimeout(timeout);
  }

  const finalUrl = response.url || validatedUrl.toString();
  const finalParsed = await validateSafeExternalUrl(finalUrl);
  const contentType = response.headers.get('content-type') || 'text/html';
  const xFrameOptions = response.headers.get('x-frame-options') || undefined;
  const csp = response.headers.get('content-security-policy') || undefined;
  const serverHeader = response.headers.get('server') || undefined;

  const frameable =
    !xFrameOptions &&
    !(csp && /frame-ancestors\s+('none'|'self'|https?:)/i.test(csp));

  const reputation = evaluateUrlReputation(finalParsed);

  const isPdf =
    contentType.toLowerCase().includes('application/pdf') ||
    finalParsed.pathname.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    const docName = finalParsed.pathname.split('/').pop() || 'Document.pdf';
    return {
      url: rawUrl,
      finalUrl,
      title: docName,
      description: 'PDF Document ready for viewing and EXORA AI PDF Intelligence.',
      siteName: finalParsed.hostname,
      favicon: `${finalParsed.origin}/favicon.ico`,
      https: finalParsed.protocol === 'https:',
      frameable: true,
      isPdf: true,
      extractionOk: true,
      extractionError: null,
      statusCode: response.status,
      contentType,
      headers: { xFrameOptions, csp, server: serverHeader },
      readableHtml: '',
      plainText: '',
      wordCount: 0,
      readingMinutes: 1,
      links: [],
      trackersDetected: [],
      reputation,
    };
  }

  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml') && !contentType.includes('text/plain')) {
    const isJson = contentType.includes('json');
    const textPreview = isJson ? (await response.text()).slice(0, 12_000) : '';
    return {
      url: rawUrl,
      finalUrl,
      title: finalParsed.pathname.split('/').pop() || finalParsed.hostname,
      description: `Resource type: ${contentType}`,
      siteName: finalParsed.hostname,
      favicon: `${finalParsed.origin}/favicon.ico`,
      https: finalParsed.protocol === 'https:',
      frameable,
      isPdf: false,
      extractionOk: Boolean(textPreview),
      extractionError: textPreview ? null : `Non-text binary content (${contentType}) cannot be extracted as webpage prose.`,
      statusCode: response.status,
      contentType,
      headers: { xFrameOptions, csp, server: serverHeader },
      readableHtml: textPreview
        ? `<pre style="white-space:pre-wrap;font-family:monospace;font-size:13px">${escapeHtml(textPreview)}</pre>`
        : `<p>Binary or non-HTML resource (${escapeHtml(contentType)}). Use Download Manager to save locally.</p>`,
      plainText: textPreview,
      wordCount: textPreview ? textPreview.split(/\s+/).length : 0,
      readingMinutes: 1,
      links: [],
      trackersDetected: [],
      reputation,
    };
  }

  if (response.status >= 400) {
    return {
      url: rawUrl,
      finalUrl,
      title: `HTTP ${response.status} · ${finalParsed.hostname}`,
      description: `Target server returned HTTP ${response.status}.`,
      siteName: finalParsed.hostname,
      favicon: `${finalParsed.origin}/favicon.ico`,
      https: finalParsed.protocol === 'https:',
      frameable,
      isPdf: false,
      extractionOk: false,
      extractionError: `Server returned HTTP ${response.status}. Page content could not be extracted.`,
      statusCode: response.status,
      contentType,
      headers: { xFrameOptions, csp, server: serverHeader },
      readableHtml: `<p>The target server returned HTTP ${response.status}. Content extraction failed.</p>`,
      plainText: '',
      wordCount: 0,
      readingMinutes: 1,
      links: [],
      trackersDetected: [],
      reputation,
    };
  }

  const rawHtml = (await response.text()).slice(0, 1_500_000);
  const $ = cheerio.load(rawHtml);

  const trackersDetected = new Set<string>();
  $('script[src], img[src], link[href], iframe[src]').each((_, el) => {
    const src = $(el).attr('src') || $(el).attr('href') || '';
    for (const pattern of KNOWN_TRACKER_PATTERNS) {
      if (src.toLowerCase().includes(pattern)) {
        trackersDetected.add(pattern);
      }
    }
  });

  if (trackersDetected.size > 0 && options?.trackingProtection !== 'custom') {
    const db = getDb();
    db.prepare(
      'UPDATE privacy_stats SET stat_value = stat_value + ? WHERE stat_key = ?'
    ).run(trackersDetected.size, 'trackers_blocked');
  }

  if (finalParsed.protocol === 'https:' && rawUrl.trim().startsWith('http://')) {
    const db = getDb();
    db.prepare('UPDATE privacy_stats SET stat_value = stat_value + 1 WHERE stat_key = ?').run(
      'https_upgrades'
    );
  }

  // Capture real Set-Cookie headers into SQLite Cookie Manager for non-private tabs
  if (!options?.isPrivate && typeof response.headers.getSetCookie === 'function') {
    const rawCookies = response.headers.getSetCookie();
    if (rawCookies.length > 0) {
      const db = getDb();
      const now = Date.now();
      const pageHost = finalParsed.hostname.toLowerCase();
      const insertCookie = db.prepare(
        `INSERT INTO site_cookies (id, domain, name, value_preview, secure, http_only, third_party, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const deleteExisting = db.prepare('DELETE FROM site_cookies WHERE domain = ? AND name = ?');

      for (const cookieStr of rawCookies.slice(0, 15)) {
        const parts = cookieStr.split(';').map((p) => p.trim());
        const [nv, ...attrs] = parts;
        const eqIdx = nv.indexOf('=');
        if (eqIdx <= 0) continue;
        const name = nv.slice(0, eqIdx).trim().slice(0, 100);
        const val = nv.slice(eqIdx + 1).trim();
        const domainAttr = attrs
          .find((a) => /^domain=/i.test(a))
          ?.slice(7)
          .replace(/^\./, '')
          .toLowerCase();
        const cookieDomain = domainAttr || pageHost;
        const isThirdParty = !(
          pageHost === cookieDomain || pageHost.endsWith(`.${cookieDomain}`)
        );
        if (isThirdParty && options?.blockThirdPartyCookies) {
          continue;
        }
        const secure = attrs.some((a) => /^secure$/i.test(a)) ? 1 : 0;
        const httpOnly = attrs.some((a) => /^httponly$/i.test(a)) ? 1 : 0;
        const preview =
          val.length > 16 ? `${val.slice(0, 8)}... (${val.length} chars)` : val || '(empty)';

        deleteExisting.run(cookieDomain, name);
        insertCookie.run(
          `ck-${crypto.randomUUID()}`,
          cookieDomain,
          name,
          preview,
          secure,
          httpOnly,
          isThirdParty ? 1 : 0,
          now
        );
      }
    }
  }

  const title =
    $('meta[property="og:title"]').attr('content')?.trim() ||
    $('title').first().text().trim() ||
    finalParsed.hostname;

  const description =
    $('meta[name="description"]').attr('content')?.trim() ||
    $('meta[property="og:description"]').attr('content')?.trim() ||
    '';

  const siteName =
    $('meta[property="og:site_name"]').attr('content')?.trim() || finalParsed.hostname;

  let favicon =
    $('link[rel="icon"]').attr('href') ||
    $('link[rel="shortcut icon"]').attr('href') ||
    '/favicon.ico';
  try {
    favicon = new URL(favicon, finalParsed.origin).toString();
  } catch {
    favicon = `${finalParsed.origin}/favicon.ico`;
  }

  $('script, style, noscript, iframe, object, embed, svg[onload], meta, link').remove();
  $('*').each((_, el) => {
    const elem = $(el);
    const attribs = (el as unknown as { attribs?: Record<string, string> }).attribs || {};
    for (const attr of Object.keys(attribs)) {
      if (attr.toLowerCase().startsWith('on')) {
        elem.removeAttr(attr);
      }
    }
    const href = elem.attr('href');
    if (href) {
      if (/^\s*(javascript|data|vbscript):/i.test(href)) {
        elem.removeAttr('href');
      } else {
        try {
          elem.attr('href', new URL(href, finalUrl).toString());
        } catch {
          // leave
        }
      }
    }
    const src = elem.attr('src');
    if (src) {
      if (/^\s*(javascript|vbscript):/i.test(src)) {
        elem.removeAttr('src');
      } else {
        try {
          elem.attr('src', new URL(src, finalUrl).toString());
        } catch {
          // ignore
        }
      }
    }
  });

  const candidates = [
    $('main').first(),
    $('article').first(),
    $('#content, .mw-parser-output, .content').first(),
    $('body').first(),
  ];
  const mainEl =
    candidates.find((el) => el.length > 0 && el.text().replace(/\s+/g, ' ').trim().length >= 80) ||
    $('body').first();

  const links: Array<{ text: string; href: string }> = [];
  const seenLinks = new Set<string>();
  mainEl.find('a[href]').each((_, a) => {
    const href = $(a).attr('href');
    const text = $(a).text().replace(/\s+/g, ' ').trim();
    if (href && text && href.startsWith('http') && !seenLinks.has(href) && links.length < 60) {
      seenLinks.add(href);
      links.push({ text: text.slice(0, 100), href });
    }
  });

  const readableHtml = mainEl.html() || '';
  const plainText = mainEl.text().replace(/\s+/g, ' ').trim().slice(0, 45_000);
  const wordCount = plainText ? plainText.split(/\s+/).length : 0;
  const readingMinutes = Math.max(1, Math.round(wordCount / 220));
  const extractionOk = plainText.length > 0;

  return {
    url: rawUrl,
    finalUrl,
    title,
    description,
    siteName,
    favicon,
    https: finalParsed.protocol === 'https:',
    frameable,
    isPdf: false,
    extractionOk,
    extractionError: extractionOk
      ? null
      : 'This page appears to require client-side JavaScript rendering and returned no readable server text.',
    statusCode: response.status,
    contentType,
    headers: { xFrameOptions, csp, server: serverHeader },
    readableHtml,
    plainText,
    wordCount,
    readingMinutes,
    links,
    trackersDetected: Array.from(trackersDetected),
    reputation,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
