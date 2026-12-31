import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3207);
const PUBLIC_DIR = path.join(__dirname, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const AUDIO_DIR = path.join(DATA_DIR, 'audio');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const SPACES_DIR = path.join(DATA_DIR, 'spaces');
const VISITORS_DIR = path.join(DATA_DIR, 'visitors');
const DEFAULT_WISHES_FILE = path.join(DATA_DIR, 'wishes.json');

const SPRITE_HELPER = path.join(__dirname, 'scripts', 'process_space_sprite.py');
const ANALYZE_TINT_HELPER = path.join(__dirname, 'scripts', 'analyze_and_tint.py');
const PRESET_CATALOG_PATH = path.join(PUBLIC_DIR, 'assets', 'presets', 'catalog.json');

const DEFAULT_SPACE_ID = 'carmen';
const CARMEN_OWNER_KEY = process.env.CARMEN_OWNER_KEY || 'carmen2027';
const MAX_VISITOR_UNLOCKS = 0;

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(AUDIO_DIR, { recursive: true });
fs.mkdirSync(BACKUP_DIR, { recursive: true });
fs.mkdirSync(SPACES_DIR, { recursive: true });
fs.mkdirSync(VISITORS_DIR, { recursive: true });

const DEFAULT_WISHES = [
  {
    id: 'seed-1',
    from: '阿鱼',
    text: '祝 Baby 卡文 2027 越来越漂亮，每天都发光！',
    type: 'pretty',
    charm: 'heart',
    createdAt: '2026-12-31T00:01:00+08:00',
    isSeed: true
  },
  {
    id: 'seed-2',
    from: '桃子',
    text: '2027 暴富发大财，好运红包拿到手软！',
    type: 'rich',
    charm: 'redpacket',
    createdAt: '2026-12-31T00:02:00+08:00',
    isSeed: true
  },
  {
    id: 'seed-3',
    from: '小林',
    text: '永远这么可爱软萌，2027 贴贴！',
    type: 'cute',
    charm: 'envelope',
    createdAt: '2026-12-31T00:03:00+08:00',
    isSeed: true
  },
  {
    id: 'seed-4',
    from: 'Momo',
    text: '新的一年一路进步开挂，想要的都实现！',
    type: 'progress',
    charm: 'envelope',
    createdAt: '2026-12-31T00:04:00+08:00',
    isSeed: true
  },
  {
    id: 'seed-5',
    from: 'CC',
    text: '愿你 2027 平安健康，天天开心没烦恼！',
    type: 'happy',
    charm: 'heart',
    createdAt: '2026-12-31T00:05:00+08:00',
    isSeed: true
  },
  {
    id: 'seed-6',
    from: '阿杰',
    text: '2027 新年快乐，万事胜意，惊喜连连！',
    type: 'party',
    charm: 'redpacket',
    createdAt: '2026-12-31T00:06:00+08:00',
    isSeed: true
  }
];

const DEFAULT_SPACE_META = {
  id: DEFAULT_SPACE_ID,
  name: 'Baby 卡文',
  title: '给Baby卡文投喂语音祝福',
  description: '长按说一句 2027 新年祝福，看看 Baby 卡文会怎么变身回应你',
  isDefault: true,
  status: 'ready',
  sprites: {
    idle: '/assets/baby_idle.webp',
    listen: '/assets/baby_listen.webp',
    pretty: '/assets/baby_pretty.webp',
    cute: '/assets/baby_cute.webp',
    progress: '/assets/baby_progress.webp',
    rich: '/assets/baby_rich.webp',
    happy: '/assets/baby_happy.webp',
    party: '/assets/baby_party.webp',
    cry: '/assets/baby_cry.webp'
  },
  posterSprite: '/assets/baby_party.png',
  shareIcon: '/assets/share-icon.png',
  readyPoses: ['idle', 'listen', 'pretty', 'cute', 'progress', 'rich', 'happy', 'party', 'cry']
};

const FALLBACK_PRESET_FIGURINES = [
  {
    id: 'girl_long',
    label: '长卷发甜美',
    gender: 'female',
    hair: 'long_wavy',
    bangs: false,
    glasses: false,
    scarf: false,
    bald: false,
    webp: '/assets/presets/girl_long.webp',
    png: '/assets/presets/girl_long.png',
    icon: '/assets/presets/girl_long_icon.png',
    poses: {
      idle: '/assets/presets/girl_long.webp',
      cute: '/assets/presets/girl_long.webp',
      progress: '/assets/presets/girl_long.webp',
      rich: '/assets/presets/girl_long.webp'
    }
  },
  {
    id: 'girl_bob',
    label: '元气短发',
    gender: 'female',
    hair: 'bob',
    bangs: true,
    glasses: false,
    scarf: false,
    bald: false,
    webp: '/assets/presets/girl_bob.webp',
    png: '/assets/presets/girl_bob.png',
    icon: '/assets/presets/girl_bob_icon.png',
    poses: {
      idle: '/assets/presets/girl_bob.webp',
      cute: '/assets/presets/girl_bob.webp',
      progress: '/assets/presets/girl_bob.webp',
      rich: '/assets/presets/girl_bob.webp'
    }
  },
  {
    id: 'girl_bun',
    label: '丸子头萌妹',
    gender: 'female',
    hair: 'bun',
    bangs: true,
    glasses: false,
    scarf: false,
    bald: false,
    webp: '/assets/presets/girl_bun.webp',
    png: '/assets/presets/girl_bun.png',
    icon: '/assets/presets/girl_bun_icon.png',
    poses: {
      idle: '/assets/presets/girl_bun.webp',
      cute: '/assets/presets/girl_bun.webp',
      progress: '/assets/presets/girl_bun.webp',
      rich: '/assets/presets/girl_bun.webp'
    }
  },
  {
    id: 'girl_glasses',
    label: '文艺眼镜',
    gender: 'female',
    hair: 'long_straight',
    bangs: true,
    glasses: true,
    scarf: false,
    bald: false,
    webp: '/assets/presets/girl_glasses.webp',
    png: '/assets/presets/girl_glasses.png',
    icon: '/assets/presets/girl_glasses_icon.png',
    poses: {
      idle: '/assets/presets/girl_glasses.webp',
      cute: '/assets/presets/girl_glasses.webp',
      progress: '/assets/presets/girl_glasses.webp',
      rich: '/assets/presets/girl_glasses.webp'
    }
  },
  {
    id: 'boy_sunny',
    label: '阳光少年',
    gender: 'male',
    hair: 'short_bangs',
    bangs: true,
    glasses: false,
    scarf: false,
    bald: false,
    webp: '/assets/presets/boy_sunny.webp',
    png: '/assets/presets/boy_sunny.png',
    icon: '/assets/presets/boy_sunny_icon.png',
    poses: {
      idle: '/assets/presets/boy_sunny.webp',
      cute: '/assets/presets/boy_sunny.webp',
      progress: '/assets/presets/boy_sunny.webp',
      rich: '/assets/presets/boy_sunny.webp'
    }
  },
  {
    id: 'boy_glasses',
    label: '斯文眼镜',
    gender: 'male',
    hair: 'short_bangs',
    bangs: true,
    glasses: true,
    scarf: false,
    bald: false,
    webp: '/assets/presets/boy_glasses.webp',
    png: '/assets/presets/boy_glasses.png',
    icon: '/assets/presets/boy_glasses_icon.png',
    poses: {
      idle: '/assets/presets/boy_glasses.webp',
      cute: '/assets/presets/boy_glasses.webp',
      progress: '/assets/presets/boy_glasses.webp',
      rich: '/assets/presets/boy_glasses.webp'
    }
  }
];

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4',
  '.webm': 'audio/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav'
};

const AUDIO_EXT_BY_MIME = {
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
  'audio/m4a': '.m4a',
  'audio/aac': '.m4a',
  'audio/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/opus': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav'
};

function isValidSpaceId(spaceId) {
  return typeof spaceId === 'string' && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(spaceId);
}

function isValidFilename(name) {
  return typeof name === 'string' && /^[a-z0-9][a-z0-9._-]{0,120}$/i.test(name) && !name.includes('..');
}

function isValidVisitorId(visitorId) {
  return typeof visitorId === 'string' && /^[a-z0-9_-]{6,64}$/i.test(visitorId);
}

function isValidWishId(wishId) {
  return typeof wishId === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/i.test(wishId);
}

function loadPresetCatalog() {
  try {
    if (fs.existsSync(PRESET_CATALOG_PATH)) {
      const raw = fs.readFileSync(PRESET_CATALOG_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {}
  return FALLBACK_PRESET_FIGURINES;
}

function getLocalDateStamp() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function writeFileAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 6)}.tmp`;
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, filePath);
}

// Per-space write serialization lock so midnight burst concurrency never drops a wish
const spaceWriteChains = new Map();
function withSpaceLock(spaceId, fn) {
  const prev = spaceWriteChains.get(spaceId) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  spaceWriteChains.set(spaceId, next);
  next.finally(() => {
    if (spaceWriteChains.get(spaceId) === next) {
      spaceWriteChains.delete(spaceId);
    }
  });
  return next;
}

function getSpaceDir(spaceId) {
  return path.join(SPACES_DIR, spaceId);
}

function getSpaceMetaPath(spaceId) {
  return path.join(getSpaceDir(spaceId), 'meta.json');
}

function getWishesFileForSpace(spaceId) {
  if (spaceId === DEFAULT_SPACE_ID) {
    return DEFAULT_WISHES_FILE;
  }
  return path.join(getSpaceDir(spaceId), 'wishes.json');
}

function getVisitorsFileForSpace(spaceId) {
  return path.join(VISITORS_DIR, `${spaceId}.json`);
}

function readSpaceMeta(spaceId) {
  if (!spaceId || spaceId === DEFAULT_SPACE_ID) {
    return { ...DEFAULT_SPACE_META, sprites: { ...DEFAULT_SPACE_META.sprites } };
  }
  if (!isValidSpaceId(spaceId)) return null;
  const metaPath = getSpaceMetaPath(spaceId);
  if (!fs.existsSync(metaPath)) return null;
  try {
    const raw = fs.readFileSync(metaPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeSpaceMeta(spaceId, meta) {
  const metaPath = getSpaceMetaPath(spaceId);
  writeFileAtomic(metaPath, JSON.stringify(meta, null, 2));
}

function sanitizePublicSpaceMeta(meta) {
  if (!meta) return null;
  const { ownerToken, ...publicMeta } = meta;
  return publicMeta;
}

function readWishesForSpace(spaceId) {
  const targetFile = getWishesFileForSpace(spaceId);
  try {
    if (!fs.existsSync(targetFile)) {
      if (spaceId === DEFAULT_SPACE_ID && process.env.NODE_ENV !== 'production') {
        writeWishesForSpace(spaceId, [...DEFAULT_WISHES]);
        return [...DEFAULT_WISHES];
      }
      writeWishesForSpace(spaceId, []);
      return [];
    }
    const raw = fs.readFileSync(targetFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
    return spaceId === DEFAULT_SPACE_ID ? [...DEFAULT_WISHES] : [];
  } catch {
    return spaceId === DEFAULT_SPACE_ID ? [...DEFAULT_WISHES] : [];
  }
}

function writeWishesForSpace(spaceId, list) {
  const targetFile = getWishesFileForSpace(spaceId);
  const payload = JSON.stringify(list, null, 2);
  writeFileAtomic(targetFile, payload);

  // Automatic backup snapshots (latest + dated daily backup)
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const latestBackup = path.join(BACKUP_DIR, `${spaceId}-latest.json`);
    const dailyBackup = path.join(BACKUP_DIR, `${spaceId}-${getLocalDateStamp()}.json`);
    writeFileAtomic(latestBackup, payload);
    writeFileAtomic(dailyBackup, payload);
  } catch (err) {
    console.error(`[backup] failed for space ${spaceId}:`, err.message);
  }
}

function readVisitorsForSpace(spaceId) {
  const targetFile = getVisitorsFileForSpace(spaceId);
  try {
    if (!fs.existsSync(targetFile)) return {};
    const raw = fs.readFileSync(targetFile, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return {};
  } catch {
    return {};
  }
}

function writeVisitorsForSpace(spaceId, visitorsMap) {
  const targetFile = getVisitorsFileForSpace(spaceId);
  writeFileAtomic(targetFile, JSON.stringify(visitorsMap, null, 2));
}

function getRequestVisitorId(req, urlObj) {
  const headerVal = typeof req.headers['x-visitor-id'] === 'string' ? req.headers['x-visitor-id'].trim() : '';
  const queryVal = urlObj ? String(urlObj.searchParams.get('vid') || '').trim() : '';
  const candidate = headerVal || queryVal;
  return isValidVisitorId(candidate) ? candidate : null;
}

function getRequestOwnerToken(req, urlObj) {
  const headerVal = typeof req.headers['x-owner-token'] === 'string' ? req.headers['x-owner-token'].trim() : '';
  const queryVal = urlObj ? String(urlObj.searchParams.get('owner') || '').trim() : '';
  return headerVal || queryVal || null;
}

function isSpaceOwner(spaceId, meta, req, urlObj) {
  const token = getRequestOwnerToken(req, urlObj);
  if (!token) return false;
  if (spaceId === DEFAULT_SPACE_ID) {
    return token === CARMEN_OWNER_KEY;
  }
  return Boolean(meta && meta.ownerToken && token === meta.ownerToken);
}

function getViewerContext(spaceId, meta, req, urlObj) {
  const isOwner = isSpaceOwner(spaceId, meta, req, urlObj);
  const visitorId = getRequestVisitorId(req, urlObj);
  const visitorsMap = visitorId ? readVisitorsForSpace(spaceId) : {};
  const rec = visitorId && visitorsMap[visitorId] ? visitorsMap[visitorId] : null;
  const sentWishIds = rec && Array.isArray(rec.sentWishIds) ? rec.sentWishIds : [];
  const unlockedWishIds = rec && Array.isArray(rec.unlockedWishIds) ? rec.unlockedWishIds : [];
  const hasSent = sentWishIds.length > 0;
  const remainingUnlocks = hasSent ? Math.max(0, MAX_VISITOR_UNLOCKS - unlockedWishIds.length) : 0;
  return {
    isOwner,
    visitorId,
    sentWishIds,
    unlockedWishIds,
    hasSent,
    remainingUnlocks
  };
}

function serializeViewerPublic(ctx) {
  return {
    isOwner: ctx.isOwner,
    hasSent: ctx.hasSent,
    remainingUnlocks: ctx.remainingUnlocks
  };
}

function serializeFullWish(w, opts = {}) {
  return {
    ...w,
    hasAudio: Boolean(w.audioUrl || w.audioDataUrl),
    canListen: true,
    isFull: true,
    canUnlock: false,
    isOwn: Boolean(opts.isOwn),
    canDelete: Boolean(opts.canDelete)
  };
}

function serializeWishForViewer(w, ctx) {
  const isOwnWish = ctx.sentWishIds.includes(w.id);
  if (ctx.isOwner) {
    return serializeFullWish(w, { isOwn: isOwnWish, canDelete: true });
  }
  if (isOwnWish) {
    return serializeFullWish(w, { isOwn: true, canDelete: true });
  }
  return {
    id: w.id,
    from: w.from,
    text: '送来了一句 2027 语音祝福',
    hasAudio: false,
    audioDurationSec: null,
    type: w.type,
    charm: w.charm,
    createdAt: w.createdAt,
    isSeed: Boolean(w.isSeed),
    isFull: false,
    canListen: false,
    canUnlock: false,
    isOwn: false,
    canDelete: false
  };
}

async function saveAudioFromDataUrl(spaceId, wishId, audioDataUrl) {
  if (typeof audioDataUrl !== 'string') return null;
  const match = audioDataUrl.match(/^data:(audio\/[a-z0-9.+-]+)(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) return null;

  const mimeType = match[1].toLowerCase();
  const base64Body = match[2].replace(/\s+/g, '');
  const buf = Buffer.from(base64Body, 'base64');
  if (!buf.length || buf.length > 5 * 1024 * 1024) {
    return null;
  }

  const ext = AUDIO_EXT_BY_MIME[mimeType] || '.webm';
  const spaceAudioDir = path.join(AUDIO_DIR, spaceId);
  fs.mkdirSync(spaceAudioDir, { recursive: true });
  const rawFilename = `${wishId}${ext}`;
  const rawPath = path.join(spaceAudioDir, rawFilename);
  fs.writeFileSync(rawPath, buf);

  // Transcode non-iOS-friendly formats (e.g. Android WeChat webm/ogg) to universal AAC .m4a
  if (ext !== '.m4a' && ext !== '.mp3') {
    const m4aFilename = `${wishId}.m4a`;
    const m4aPath = path.join(spaceAudioDir, m4aFilename);
    try {
      await execFileAsync('ffmpeg', [
        '-y', '-loglevel', 'error',
        '-i', rawPath,
        '-vn', '-c:a', 'aac', '-b:a', '64k', '-ac', '1', '-ar', '44100',
        '-movflags', '+faststart',
        m4aPath
      ], { timeout: 12000 });
      if (fs.existsSync(m4aPath) && fs.statSync(m4aPath).size > 200) {
        try { fs.unlinkSync(rawPath); } catch {}
        return `/api/audio/${encodeURIComponent(spaceId)}/${encodeURIComponent(m4aFilename)}`;
      }
    } catch (err) {
      console.warn('[audio] ffmpeg transcode skipped:', err.message);
    }
  }

  return `/api/audio/${encodeURIComponent(spaceId)}/${encodeURIComponent(rawFilename)}`;
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}

function parseBody(req, limitBytes = 4 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > limitBytes) {
        aborted = true;
        reject(new Error('上传内容过大，请稍小一点再试'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error('请求格式不正确'));
      }
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

function escapeHtmlAttr(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function renderIndexHtml(req, spaceId) {
  const indexPath = path.join(PUBLIC_DIR, 'index.html');
  let html = fs.readFileSync(indexPath, 'utf8');

  const meta = readSpaceMeta(spaceId) || DEFAULT_SPACE_META;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`).split(',')[0].trim();
  const protoHeader = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = protoHeader || 'http';
  const origin = `${proto}://${hostHeader}`;

  const title = meta.title || `给${meta.name}投喂语音祝福`;
  const desc = meta.description || `长按说一句 2027 新年祝福，看看 ${meta.name} 会怎么变身回应你`;
  const ogDesc = `长按说一句 2027 新年祝福，投喂给可爱的 ${meta.name}`;
  const iconRel = spaceId === DEFAULT_SPACE_ID
    ? '/assets/share-icon.png'
    : `/og/${encodeURIComponent(spaceId)}.png`;
  const ogImage = iconRel.startsWith('http') ? iconRel : `${origin}${iconRel}`;
  const canonicalPath = spaceId === DEFAULT_SPACE_ID ? '/' : `/s/${encodeURIComponent(spaceId)}`;
  const ogUrl = `${origin}${canonicalPath}`;

  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(desc)}" />`
  );
  html = html.replace(
    /<meta\s+itemprop="name"\s+content="[^"]*"\s*\/?>/i,
    `<meta itemprop="name" content="${escapeHtmlAttr(title)}" />`
  );
  html = html.replace(
    /<meta\s+itemprop="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta itemprop="description" content="${escapeHtmlAttr(ogDesc)}" />`
  );
  html = html.replace(
    /<meta\s+itemprop="image"\s+content="[^"]*"\s*\/?>/i,
    `<meta itemprop="image" content="${escapeHtmlAttr(ogImage)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapeHtmlAttr(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapeHtmlAttr(ogDesc)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:url" content="${escapeHtmlAttr(ogUrl)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:site_name"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:site_name" content="${escapeHtmlAttr(title)}" />`
  );
  html = html.replace(
    /<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImage)}" />`
  );
  html = html.replace(
    /<link\s+rel="icon"\s+type="image\/png"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="icon" type="image/png" href="${escapeHtmlAttr(iconRel)}" />`
  );
  html = html.replace(
    /<link\s+rel="apple-touch-icon"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="apple-touch-icon" href="${escapeHtmlAttr(iconRel)}" />`
  );

  return html;
}

function serveAudioFile(req, res, filePath) {
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('Audio Not Found');
  }

  const stat = fs.statSync(filePath);
  const total = stat.size;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const rangeHeader = req.headers.range;

  if (rangeHeader) {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      let start = match[1] ? parseInt(match[1], 10) : 0;
      let end = match[2] ? parseInt(match[2], 10) : total - 1;
      if (Number.isNaN(start) || start < 0) start = 0;
      if (Number.isNaN(end) || end >= total) end = total - 1;
      if (start > end || start >= total) {
        res.writeHead(416, { 'Content-Range': `bytes */${total}` });
        return res.end();
      }
      const chunkSize = end - start + 1;
      res.writeHead(206, {
        'Content-Type': contentType,
        'Content-Length': chunkSize,
        'Content-Range': `bytes ${start}-${end}/${total}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, max-age=3600'
      });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(filePath, { start, end }).pipe(res);
    }
  }

  res.writeHead(200, {
    'Content-Type': contentType,
    'Content-Length': total,
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'private, max-age=3600'
  });
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(filePath).pipe(res);
}

async function runSpriteHelper(args, timeoutMs = 15000) {
  await execFileAsync('python3', [SPRITE_HELPER, ...args], {
    timeout: timeoutMs,
    maxBuffer: 2 * 1024 * 1024
  });
}

async function runAnalyzeAndTint(args, timeoutMs = 15000) {
  const { stdout } = await execFileAsync('python3', [ANALYZE_TINT_HELPER, ...args], {
    timeout: timeoutMs,
    maxBuffer: 2 * 1024 * 1024
  });
  return JSON.parse(String(stdout || '{}').trim());
}

async function handleCreateWish(req, res, urlObj, spaceId) {
  const meta = readSpaceMeta(spaceId);
  if (!meta) {
    return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
  }

  try {
    const body = await parseBody(req, 6 * 1024 * 1024);
    const text = String(body.text || '').trim().slice(0, 120);
    const from = String(body.from || '好友').trim().slice(0, 16) || '好友';
    const validTypes = new Set(['pretty', 'cute', 'progress', 'rich', 'happy', 'party']);
    const type = validTypes.has(body.type) ? body.type : 'party';
    const validCharms = new Set(['redpacket', 'envelope', 'heart']);
    const charm = validCharms.has(body.charm) ? body.charm : 'heart';

    const rawAudio = typeof body.audioDataUrl === 'string' && body.audioDataUrl.startsWith('data:audio/')
      ? body.audioDataUrl
      : null;

    if (!text && !rawAudio) {
      return sendJson(res, 400, { ok: false, error: '祝福内容不能为空' });
    }

    const wishId = 'w-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    let audioUrl = null;
    if (rawAudio) {
      audioUrl = await saveAudioFromDataUrl(spaceId, wishId, rawAudio);
    }

    let audioDurationSec = null;
    if (body.audioDurationSec !== undefined && body.audioDurationSec !== null) {
      const parsedDur = Number(body.audioDurationSec);
      if (Number.isFinite(parsedDur) && parsedDur > 0 && parsedDur <= 180) {
        audioDurationSec = Math.max(1, Math.round(parsedDur));
      }
    }

    const item = {
      id: wishId,
      from,
      text: text || '送来了一段 2027 语音祝福',
      type,
      charm,
      audioUrl,
      audioDurationSec,
      createdAt: new Date().toISOString(),
      isSeed: false
    };

    const { list, ctx } = await withSpaceLock(spaceId, () => {
      const currentList = readWishesForSpace(spaceId);
      currentList.push(item);
      writeWishesForSpace(spaceId, currentList);

      // Record visitor's sent wish ID for 2-listen unlock eligibility
      const visitorId = getRequestVisitorId(req, urlObj);
      if (visitorId) {
        const visitorsMap = readVisitorsForSpace(spaceId);
        const rec = visitorsMap[visitorId] && typeof visitorsMap[visitorId] === 'object'
          ? visitorsMap[visitorId]
          : { sentWishIds: [], unlockedWishIds: [] };
        if (!Array.isArray(rec.sentWishIds)) rec.sentWishIds = [];
        if (!Array.isArray(rec.unlockedWishIds)) rec.unlockedWishIds = [];
        if (!rec.sentWishIds.includes(wishId)) {
          rec.sentWishIds.push(wishId);
        }
        visitorsMap[visitorId] = rec;
        writeVisitorsForSpace(spaceId, visitorsMap);
      }

      const viewerCtx = getViewerContext(spaceId, meta, req, urlObj);
      return { list: currentList, ctx: viewerCtx };
    });

    return sendJson(res, 201, {
      ok: true,
      wish: serializeFullWish(item, { isOwn: true, canDelete: true }),
      total: list.length,
      viewer: serializeViewerPublic(ctx)
    });
  } catch (err) {
    return sendJson(res, 400, { ok: false, error: err.message || 'Invalid request' });
  }
}

async function handleUnlockWish(req, res, urlObj, spaceId, wishId) {
  return sendJson(res, 403, { ok: false, error: '仅主人可收听好友祝福' });
}

async function _unusedHandleUnlockWish(req, res, urlObj, spaceId, wishId) {
  const meta = readSpaceMeta(spaceId);
  if (!meta) {
    return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
  }

  const list = readWishesForSpace(spaceId);
  const targetWish = list.find((w) => w.id === wishId);
  if (!targetWish) {
    return sendJson(res, 404, { ok: false, error: '未找到该祝福' });
  }

  if (isSpaceOwner(spaceId, meta, req, urlObj)) {
    return sendJson(res, 200, {
      ok: true,
      wish: serializeFullWish(targetWish),
      remainingUnlocks: MAX_VISITOR_UNLOCKS
    });
  }

  const visitorId = getRequestVisitorId(req, urlObj);
  if (!visitorId) {
    return sendJson(res, 403, { ok: false });
  }

  const unlockResult = await withSpaceLock(spaceId, () => {
    const visitorsMap = readVisitorsForSpace(spaceId);
    const rec = visitorsMap[visitorId];
    if (!rec || !Array.isArray(rec.sentWishIds) || rec.sentWishIds.length === 0) {
      return { status: 403, body: { ok: false } };
    }
    if (!Array.isArray(rec.unlockedWishIds)) {
      rec.unlockedWishIds = [];
    }

    if (rec.sentWishIds.includes(wishId) || rec.unlockedWishIds.includes(wishId)) {
      const remainingUnlocks = Math.max(0, MAX_VISITOR_UNLOCKS - rec.unlockedWishIds.length);
      return {
        status: 200,
        body: { ok: true, wish: serializeFullWish(targetWish), remainingUnlocks }
      };
    }

    if (rec.unlockedWishIds.length >= MAX_VISITOR_UNLOCKS) {
      return { status: 403, body: { ok: false } };
    }

    rec.unlockedWishIds.push(wishId);
    visitorsMap[visitorId] = rec;
    writeVisitorsForSpace(spaceId, visitorsMap);

    const remainingUnlocks = Math.max(0, MAX_VISITOR_UNLOCKS - rec.unlockedWishIds.length);
    return {
      status: 200,
      body: { ok: true, wish: serializeFullWish(targetWish), remainingUnlocks }
    };
  });

  return sendJson(res, unlockResult.status, unlockResult.body);
}

async function handleDownloadBackup(req, res, urlObj, spaceId) {
  const meta = readSpaceMeta(spaceId);
  if (!meta) {
    return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
  }
  if (!isSpaceOwner(spaceId, meta, req, urlObj)) {
    return sendJson(res, 403, { ok: false, error: '无权下载备份' });
  }

  // Ensure wishes file exists on disk before archiving
  readWishesForSpace(spaceId);

  const relEntries = [];
  if (spaceId === DEFAULT_SPACE_ID) {
    if (fs.existsSync(DEFAULT_WISHES_FILE)) {
      relEntries.push('wishes.json');
    }
  } else {
    const spaceWishes = path.join(SPACES_DIR, spaceId, 'wishes.json');
    const spaceMeta = path.join(SPACES_DIR, spaceId, 'meta.json');
    if (fs.existsSync(spaceWishes)) relEntries.push(`spaces/${spaceId}/wishes.json`);
    if (fs.existsSync(spaceMeta)) relEntries.push(`spaces/${spaceId}/meta.json`);
  }

  const spaceAudioDir = path.join(AUDIO_DIR, spaceId);
  if (fs.existsSync(spaceAudioDir)) {
    relEntries.push(`audio/${spaceId}`);
  }

  if (fs.existsSync(BACKUP_DIR)) {
    const prefix = `${spaceId}-`;
    for (const f of fs.readdirSync(BACKUP_DIR)) {
      if (f.startsWith(prefix) && f.endsWith('.json')) {
        relEntries.push(`backups/${f}`);
      }
    }
  }

  const visitorFile = getVisitorsFileForSpace(spaceId);
  if (fs.existsSync(visitorFile)) {
    relEntries.push(`visitors/${spaceId}.json`);
  }

  if (relEntries.length === 0) {
    return sendJson(res, 404, { ok: false, error: '暂无可备份的数据' });
  }

  const filename = `blessing-${spaceId}-backup-${getLocalDateStamp()}.tar.gz`;
  res.writeHead(200, {
    'Content-Type': 'application/gzip',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store'
  });

  const tar = spawn('tar', ['-czf', '-', '-C', DATA_DIR, ...relEntries], {
    stdio: ['ignore', 'pipe', 'pipe']
  });

  let stderr = '';
  tar.stderr.on('data', (chunk) => {
    stderr += chunk.toString('utf8');
  });

  tar.on('error', (err) => {
    console.error(`[backup:${spaceId}] tar spawn failed:`, err.message);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: '备份打包失败' });
    } else {
      res.end();
    }
  });

  tar.on('close', (code) => {
    if (code !== 0 && stderr) {
      console.error(`[backup:${spaceId}] tar exited ${code}:`, stderr.trim());
    }
  });

  req.on('close', () => {
    if (!tar.killed) {
      try { tar.kill(); } catch {}
    }
  });

  tar.stdout.pipe(res);
}

async function handleCreateSpace(req, res) {
  let spaceId = null;
  let spaceDir = null;
  let tempCatalogPath = null;
  try {
    const body = await parseBody(req, 12 * 1024 * 1024);
    const name = String(body.name || '').trim().slice(0, 14);
    const directPresetId = String(body.presetId || '').trim();
    const directHairHex = typeof body.hairColorHex === 'string' && /^#[0-9a-f]{6}$/i.test(body.hairColorHex.trim())
      ? body.hairColorHex.trim()
      : '';
    const rawGender = String(body.gender || '').trim().toLowerCase();
    const gender = (rawGender === 'male' || rawGender === 'female') ? rawGender : '';
    const photoDataUrl = typeof body.photoDataUrl === 'string' ? body.photoDataUrl : '';

    if (!name) {
      return sendJson(res, 400, { ok: false, error: '请先填写你的名字' });
    }

    const catalog = loadPresetCatalog();
    const matchedDirectPreset = directPresetId ? catalog.find((p) => p.id === directPresetId) : null;

    if (!matchedDirectPreset) {
      const imgMatch = photoDataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!imgMatch) {
        return sendJson(res, 400, { ok: false, error: '请先选择一个喜欢的 3D 形象' });
      }
    }

    const shortId = crypto.randomBytes(4).toString('hex').slice(0, 7);
    spaceId = `u-${shortId}`;
    const ownerToken = crypto.randomBytes(12).toString('hex');
    spaceDir = getSpaceDir(spaceId);
    const spritesDir = path.join(spaceDir, 'sprites');
    const shareIconPath = path.join(spaceDir, 'share-icon.png');
    fs.mkdirSync(spritesDir, { recursive: true });

    let catalogPath = PRESET_CATALOG_PATH;
    if (!fs.existsSync(PRESET_CATALOG_PATH) || catalog === FALLBACK_PRESET_FIGURINES) {
      tempCatalogPath = path.join(spaceDir, '_fallback_catalog.json');
      fs.writeFileSync(tempCatalogPath, JSON.stringify(catalog), 'utf8');
      catalogPath = tempCatalogPath;
    }

    let presetId = '';
    let hairColorHex = '';
    let analysis = null;

    if (matchedDirectPreset) {
      presetId = matchedDirectPreset.id;
      hairColorHex = matchedDirectPreset.bald ? '' : directHairHex;
      analysis = {
        styleTag: matchedDirectPreset.label || '专属盲盒',
        warmthPct: 96,
        cutePct: 99,
        hairColorHex: hairColorHex || 'original'
      };
    } else {
      const imgMatch = photoDataUrl.match(/^data:(image\/[a-z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/i);
      const imgBuf = Buffer.from(imgMatch[2].replace(/\s+/g, ''), 'base64');
      if (!imgBuf.length || imgBuf.length > 8 * 1024 * 1024) {
        return sendJson(res, 400, { ok: false, error: '图片大小请控制在 8MB 以内' });
      }
      const rawUploadPath = path.join(spaceDir, 'upload.bin');
      const sourcePngPath = path.join(spaceDir, 'source.png');
      fs.writeFileSync(rawUploadPath, imgBuf);

      try {
        await runSpriteHelper(['prepare-source', rawUploadPath, sourcePngPath], 10000);
      } catch {
        try { fs.copyFileSync(rawUploadPath, sourcePngPath); } catch {}
      } finally {
        try { fs.unlinkSync(rawUploadPath); } catch {}
      }

      let analyzed = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const analyzeArgs = ['analyze', sourcePngPath, name, catalogPath];
          if (gender) analyzeArgs.push(gender);
          analyzed = await runAnalyzeAndTint(analyzeArgs, 15000);
          if (analyzed && analyzed.presetId) break;
        } catch (err) {
          if (attempt === 2) throw err;
          await new Promise((r) => setTimeout(r, 120));
        }
      }

      presetId = analyzed.presetId || catalog[0].id;
      hairColorHex = analyzed.hairColorHex || '#3a2820';
      analysis = analyzed.analysis || {
        styleTag: analyzed.label || '元气盲盒',
        warmthPct: 92,
        cutePct: 98,
        hairColorHex
      };
    }

    // 2. Render all 4 poses (recolored if hairColorHex provided, or pristine original if empty) + 512x512 share icon
    await runAnalyzeAndTint(
      ['tint-space', catalogPath, presetId, hairColorHex || 'original', spritesDir, shareIconPath],
      15000
    );

    if (tempCatalogPath) {
      try { fs.unlinkSync(tempCatalogPath); } catch {}
      tempCatalogPath = null;
    }

    const assetBase = `/api/spaces/${encodeURIComponent(spaceId)}/assets`;
    const sprites = {
      idle: `${assetBase}/baby_idle.webp`,
      listen: `${assetBase}/baby_idle.webp`,
      pretty: `${assetBase}/baby_cute.webp`,
      cute: `${assetBase}/baby_cute.webp`,
      progress: `${assetBase}/baby_progress.webp`,
      happy: `${assetBase}/baby_progress.webp`,
      rich: `${assetBase}/baby_rich.webp`,
      party: `${assetBase}/baby_rich.webp`
    };

    const meta = {
      id: spaceId,
      name,
      title: `给${name}投喂语音祝福`,
      description: `长按说一句 2027 新年祝福，送给 ${name}`,
      isDefault: false,
      ownerToken,
      status: 'ready',
      presetId,
      hairColorHex,
      createdAt: new Date().toISOString(),
      sprites,
      posterSprite: `${assetBase}/baby_idle.png`,
      shareIcon: `${assetBase}/share-icon.png`,
      readyPoses: ['idle', 'listen', 'pretty', 'cute', 'progress', 'happy', 'rich', 'party']
    };

    writeSpaceMeta(spaceId, meta);
    writeWishesForSpace(spaceId, []);

    return sendJson(res, 201, {
      ok: true,
      spaceId,
      ownerToken,
      shareUrl: `/s/${spaceId}`,
      name: meta.name,
      title: meta.title,
      presetId: meta.presetId,
      hairColorHex: meta.hairColorHex,
      analysis,
      sprites: meta.sprites,
      posterSprite: meta.posterSprite,
      shareIcon: meta.shareIcon,
      status: 'ready'
    });
  } catch (err) {
    if (tempCatalogPath) {
      try { fs.unlinkSync(tempCatalogPath); } catch {}
    }
    if (spaceDir && fs.existsSync(spaceDir)) {
      try { fs.rmSync(spaceDir, { recursive: true, force: true }); } catch {}
    }
    return sendJson(res, 400, { ok: false, error: err.message || '请稍后重试' });
  }
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(urlObj.pathname);

function isSiteAdmin(req, urlObj) {
  const key = (urlObj.searchParams.get('owner') || req.headers['x-owner-token'] || '').trim();
  return Boolean(key && key === CARMEN_OWNER_KEY);
}

function collectAdminStats() {
  const carmenWishes = readWishesForSpace(DEFAULT_SPACE_ID).filter((w) => !w.isSeed);
  const carmenVisitors = readVisitorsForSpace(DEFAULT_SPACE_ID);

  const customSpaces = [];
  if (fs.existsSync(SPACES_DIR)) {
    for (const dirName of fs.readdirSync(SPACES_DIR)) {
      if (!isValidSpaceId(dirName) || dirName === DEFAULT_SPACE_ID) continue;
      const meta = readSpaceMeta(dirName);
      if (!meta) continue;
      const wishes = readWishesForSpace(dirName).filter((w) => !w.isSeed);
      const visitors = readVisitorsForSpace(dirName);
      let voiceCount = 0;
      let unlockCount = 0;
      for (const w of wishes) {
        if (w.audioUrl) voiceCount++;
      }
      for (const v of Object.values(visitors || {})) {
        unlockCount += Array.isArray(v?.unlockedWishIds) ? v.unlockedWishIds.length : 0;
      }
      customSpaces.push({
        id: meta.id,
        name: meta.name || dirName,
        presetId: meta.presetId || 'unknown',
        hairColorHex: meta.hairColorHex || '',
        createdAt: meta.createdAt || '',
        wishCount: wishes.length,
        voiceCount,
        visitorCount: Object.keys(visitors || {}).length,
        unlockCount
      });
    }
  }

  customSpaces.sort((a, b) => b.wishCount - a.wishCount || String(b.createdAt).localeCompare(String(a.createdAt)));

  let totalCustomWishes = 0;
  let totalVoiceWishes = carmenWishes.filter((w) => Boolean(w.audioUrl)).length;
  let totalUnlocks = Object.values(carmenVisitors || {}).reduce(
    (sum, v) => sum + (Array.isArray(v?.unlockedWishIds) ? v.unlockedWishIds.length : 0),
    0
  );
  let activeCustomSpaces = 0;
  let maxCustomWishes = 0;
  const presetCounts = {};
  const dailyMap = {};

  const bumpDaily = (iso, field) => {
    const day = String(iso || '').slice(0, 10) || getLocalDateStamp();
    if (!dailyMap[day]) dailyMap[day] = { date: day, newSpaces: 0, newWishes: 0 };
    dailyMap[day][field] += 1;
  };

  for (const w of carmenWishes) bumpDaily(w.createdAt, 'newWishes');

  for (const sp of customSpaces) {
    totalCustomWishes += sp.wishCount;
    totalVoiceWishes += sp.voiceCount;
    totalUnlocks += sp.unlockCount;
    if (sp.wishCount > 0) activeCustomSpaces += 1;
    if (sp.wishCount > maxCustomWishes) maxCustomWishes = sp.wishCount;
    presetCounts[sp.presetId] = (presetCounts[sp.presetId] || 0) + 1;
    bumpDaily(sp.createdAt, 'newSpaces');
    const spWishes = readWishesForSpace(sp.id).filter((w) => !w.isSeed);
    for (const w of spWishes) bumpDaily(w.createdAt, 'newWishes');
  }

  const totalSpaces = customSpaces.length;
  const totalWishes = carmenWishes.length + totalCustomWishes;
  const avgWishesPerCustomSpace = totalSpaces > 0 ? Number((totalCustomWishes / totalSpaces).toFixed(2)) : 0;
  const avgWishesAllSpaces = Number((totalWishes / (totalSpaces + 1)).toFixed(2));
  const activationRatePct = totalSpaces > 0 ? Number(((activeCustomSpaces / totalSpaces) * 100).toFixed(1)) : 0;

  const topPresets = Object.entries(presetCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([presetId, count]) => ({ presetId, count }));

  const daily = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      carmenWishCount: carmenWishes.length,
      customSpaceCount: totalSpaces,
      activeCustomSpaceCount: activeCustomSpaces,
      activationRatePct,
      totalWishes,
      totalCustomWishes,
      avgWishesPerCustomSpace,
      avgWishesAllSpaces,
      maxCustomWishes,
      totalVoiceWishes,
      totalTextOnlyWishes: Math.max(0, totalWishes - totalVoiceWishes),
      totalUnlockListens: totalUnlocks
    },
    topPresets,
    daily,
    spaces: customSpaces.slice(0, 200)
  };
}

function renderAdminDashboardHtml(ownerKey) {
  const safeKey = encodeURIComponent(ownerKey);
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>2027 祝福数据看板 · 主人专属</title>
  <style>
    :root { --bg:#FFF9F3; --card:#FFFFFF; --ink:#3A2320; --sub:#8C6C66; --accent:#EE5A64; --border:#F3E2D8; }
    * { box-sizing:border-box; }
    body { margin:0; font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Helvetica Neue",sans-serif; background:var(--bg); color:var(--ink); padding:20px 16px 40px; }
    .wrap { max-width:860px; margin:0 auto; }
    .top { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; margin-bottom:18px; }
    h1 { margin:0; font-size:22px; }
    .sub { color:var(--sub); font-size:13px; margin-top:4px; }
    .btns { display:flex; flex-wrap:wrap; gap:8px; }
    .btn { text-decoration:none; border:1px solid var(--border); background:#fff; color:var(--ink); padding:8px 14px; border-radius:999px; font-size:13px; font-weight:600; cursor:pointer; }
    .btn.primary { background:var(--accent); color:#fff; border-color:var(--accent); }
    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(160px,1fr)); gap:12px; margin-bottom:20px; }
    .kpi { background:var(--card); border:1px solid var(--border); border-radius:16px; padding:16px; }
    .kpi-label { font-size:12px; color:var(--sub); }
    .kpi-val { font-size:28px; font-weight:800; margin-top:6px; color:var(--ink); }
    .kpi-val.accent { color:var(--accent); }
    .kpi-note { font-size:12px; color:var(--sub); margin-top:4px; }
    .panel { background:var(--card); border:1px solid var(--border); border-radius:16px; padding:16px; margin-bottom:16px; overflow-x:auto; }
    .panel h2 { margin:0 0 12px; font-size:15px; }
    table { width:100%; border-collapse:collapse; font-size:13px; }
    th, td { text-align:left; padding:9px 10px; border-bottom:1px solid #F7ECE5; white-space:nowrap; }
    th { color:var(--sub); font-weight:600; font-size:12px; }
    .empty { color:var(--sub); font-size:13px; padding:12px 0; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">
      <div>
        <h1>2027 祝福数据看板</h1>
        <div class="sub" id="updatedAt">实时统计中…</div>
      </div>
      <div class="btns">
        <button class="btn" id="refreshBtn">刷新数据</button>
        <a class="btn" href="/api/admin/stats.csv?owner=${safeKey}">导出表格 CSV</a>
        <a class="btn primary" href="/api/spaces/carmen/backup.tar.gz?owner=${safeKey}">下载卡文语音备份包</a>
      </div>
    </div>
    <div class="grid" id="kpiGrid"></div>
    <div class="panel">
      <h2>每日新增趋势</h2>
      <div id="dailyTable"></div>
    </div>
    <div class="panel">
      <h2>已生成的同款空间明细（按收到祝福数排序）</h2>
      <div id="spacesTable"></div>
    </div>
  </div>
  <script>
    const key = ${JSON.stringify(ownerKey)};
    function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
    async function load() {
      const res = await fetch('/api/admin/stats?owner=' + encodeURIComponent(key), { cache:'no-store' });
      const data = await res.json();
      if (!data.ok) return;
      const s = data.summary;
      document.getElementById('updatedAt').textContent = '统计时间：' + new Date(data.generatedAt).toLocaleString('zh-CN');
      const cards = [
        ['制作同款人数', s.customSpaceCount, '活跃占比 ' + s.activationRatePct + '%（收到≥1条祝福）', true],
        ['全站累计祝福', s.totalWishes, '卡文主页 ' + s.carmenWishCount + ' 条 · 同款空间 ' + s.totalCustomWishes + ' 条', false],
        ['人均收到祝福', s.avgWishesPerCustomSpace, '单人最高收到 ' + s.maxCustomWishes + ' 条', true],
        ['原声语音祝福', s.totalVoiceWishes, '纯文字 ' + s.totalTextOnlyWishes + ' 条 · 偷听解锁 ' + s.totalUnlockListens + ' 次', false]
      ];
      document.getElementById('kpiGrid').innerHTML = cards.map(([l,v,n,a]) =>
        '<div class="kpi"><div class="kpi-label">'+esc(l)+'</div><div class="kpi-val'+(a?' accent':'')+'">'+esc(v)+'</div><div class="kpi-note">'+esc(n)+'</div></div>'
      ).join('');
      document.getElementById('dailyTable').innerHTML = data.daily.length
        ? '<table><thead><tr><th>日期</th><th>新增同款人数</th><th>新增祝福数</th></tr></thead><tbody>' +
          data.daily.map(d => '<tr><td>'+esc(d.date)+'</td><td>'+d.newSpaces+'</td><td>'+d.newWishes+'</td></tr>').join('') +
          '</tbody></table>'
        : '<div class="empty">还没有新增记录，发出链接后这里会自动统计</div>';
      document.getElementById('spacesTable').innerHTML = data.spaces.length
        ? '<table><thead><tr><th>空间主人</th><th>收到祝福</th><th>原声语音</th><th>独立访客</th><th>3D形象</th><th>创建时间</th><th>主页</th></tr></thead><tbody>' +
          data.spaces.map(sp => '<tr><td>'+esc(sp.name)+'</td><td><strong>'+sp.wishCount+'</strong></td><td>'+sp.voiceCount+'</td><td>'+sp.visitorCount+'</td><td>'+esc(sp.presetId)+'</td><td>'+esc((sp.createdAt||'').slice(0,16).replace('T',' '))+'</td><td><a href="/s/'+encodeURIComponent(sp.id)+'" target="_blank">打开</a></td></tr>').join('') +
          '</tbody></table>'
        : '<div class="empty">还没有朋友制作同款，上线后这里会自动列出每一个同款空间</div>';
    }
    document.getElementById('refreshBtn').addEventListener('click', load);
    load();
  </script>
</body>
</html>`;
}

// 0. Health check
    if (pathname === '/api/health' && req.method === 'GET') {
      const catalog = loadPresetCatalog();
      return sendJson(res, 200, { ok: true, presets: catalog.length });
    }

    // 0a. Public preset figurine catalog for fast picker UI
    if (pathname === '/api/presets' && req.method === 'GET') {
      const catalog = loadPresetCatalog().map((p) => ({
        id: p.id,
        gender: p.gender,
        hair: p.hair || '',
        bald: Boolean(p.bald),
        webp: p.webp || (p.poses && p.poses.idle) || '',
        hairMask: p.bald ? '' : (p.hairMask || (p.hairMasks && p.hairMasks.idle) || '')
      }));
      return sendJson(res, 200, { ok: true, presets: catalog });
    }

    // 0b. Owner-only Analytics Dashboard & CSV export (/admin, /api/admin/stats, /api/admin/stats.csv)
    if (pathname === '/api/admin/stats' && req.method === 'GET') {
      if (!isSiteAdmin(req, urlObj)) {
        return sendJson(res, 403, { ok: false, error: '仅主人本人可查看统计数据' });
      }
      return sendJson(res, 200, { ok: true, ...collectAdminStats() });
    }

    if (pathname === '/api/admin/stats.csv' && req.method === 'GET') {
      if (!isSiteAdmin(req, urlObj)) {
        return sendJson(res, 403, { ok: false, error: '仅主人本人可导出统计数据' });
      }
      const stats = collectAdminStats();
      const rows = [
        ['空间ID', '空间主人', '收到祝福数', '原声语音数', '独立访客数', '偷听解锁次数', '3D形象ID', '发色', '创建时间'],
        ['carmen', 'Baby 卡文（主空间）', stats.summary.carmenWishCount, '', '', '', 'carmen', '', '']
      ];
      for (const sp of stats.spaces) {
        rows.push([
          sp.id,
          sp.name,
          sp.wishCount,
          sp.voiceCount,
          sp.visitorCount,
          sp.unlockCount,
          sp.presetId,
          sp.hairColorHex,
          sp.createdAt
        ]);
      }
      const csvBody = '\uFEFF' + rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      res.writeHead(200, {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="blessing-2027-stats-${getLocalDateStamp()}.csv"`,
        'Cache-Control': 'no-store'
      });
      return res.end(csvBody);
    }

    if (pathname === '/admin' && req.method === 'GET') {
      if (!isSiteAdmin(req, urlObj)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('仅主人本人可访问数据看板');
      }
      const ownerKey = (urlObj.searchParams.get('owner') || '').trim();
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      return res.end(renderAdminDashboardHtml(ownerKey));
    }

    // 1. Optional videos detection
    if (pathname === '/api/videos' && req.method === 'GET') {
      const vidDir = path.join(PUBLIC_DIR, 'assets', 'videos');
      const available = {};
      if (fs.existsSync(vidDir)) {
        for (const f of fs.readdirSync(vidDir)) {
          if (f.endsWith('.mp4')) {
            available[path.basename(f, '.mp4')] = `/assets/videos/${f}`;
          }
        }
      }
      return sendJson(res, 200, { ok: true, videos: available });
    }

    // 2. Serve standalone recorded audio files with Range support + permission enforcement
    const audioMatch = pathname.match(/^\/api\/audio\/([^/]+)\/([^/]+)$/);
    if (audioMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const spaceId = audioMatch[1];
      const filename = audioMatch[2];
      if (!isValidSpaceId(spaceId) || !isValidFilename(filename)) {
        res.writeHead(400);
        return res.end('Invalid audio path');
      }
      const meta = readSpaceMeta(spaceId);
      if (!meta) {
        res.writeHead(404);
        return res.end('Not Found');
      }
      const wishId = path.basename(filename, path.extname(filename));
      const ctx = getViewerContext(spaceId, meta, req, urlObj);
      const allowed = ctx.isOwner || ctx.sentWishIds.includes(wishId) || ctx.unlockedWishIds.includes(wishId);
      if (!allowed) {
        return sendJson(res, 403, { ok: false });
      }
      const audioPath = path.join(AUDIO_DIR, spaceId, filename);
      if (!audioPath.startsWith(AUDIO_DIR)) {
        res.writeHead(403);
        return res.end('Forbidden');
      }
      return serveAudioFile(req, res, audioPath);
    }

    // 2b. Clean static-like OG image route (/og/:spaceId.png) for WeChat Share Extension compatibility
    const ogImgMatch = pathname.match(/^\/og\/([^/]+)\.png$/);
    if (ogImgMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const spaceId = ogImgMatch[1];
      const filePath = spaceId === DEFAULT_SPACE_ID
        ? path.join(PUBLIC_DIR, 'assets', 'share-icon.png')
        : (isValidSpaceId(spaceId) ? path.join(getSpaceDir(spaceId), 'share-icon.png') : '');
      const fallbackPath = path.join(PUBLIC_DIR, 'assets', 'share-icon.png');
      const target = (filePath && fs.existsSync(filePath)) ? filePath : fallbackPath;
      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': fs.statSync(target).size,
        'Cache-Control': 'public, max-age=86400'
      });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(target).pipe(res);
    }

    // 3. Space custom assets (/api/spaces/:spaceId/assets/:filename)
    const spaceAssetMatch = pathname.match(/^\/api\/spaces\/([^/]+)\/assets\/([^/]+)$/);
    if (spaceAssetMatch && (req.method === 'GET' || req.method === 'HEAD')) {
      const spaceId = spaceAssetMatch[1];
      const filename = spaceAssetMatch[2];
      if (!isValidSpaceId(spaceId) || !isValidFilename(filename)) {
        res.writeHead(400);
        return res.end('Invalid asset path');
      }
      const spaceDir = getSpaceDir(spaceId);
      const filePath = filename === 'share-icon.png'
        ? path.join(spaceDir, 'share-icon.png')
        : path.join(spaceDir, 'sprites', filename);
      if (!filePath.startsWith(spaceDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Asset Not Found');
      }
      const ext = path.extname(filePath).toLowerCase();
      const stat = fs.statSync(filePath);
      res.writeHead(200, {
        'Content-Type': MIME[ext] || 'application/octet-stream',
        'Content-Length': stat.size,
        'Cache-Control': 'public, max-age=86400'
      });
      if (req.method === 'HEAD') return res.end();
      return fs.createReadStream(filePath).pipe(res);
    }

    // 4. Create new custom user space
    if (pathname === '/api/spaces' && req.method === 'POST') {
      return await handleCreateSpace(req, res);
    }

    // 4b. Owner-only backup download (/api/spaces/:spaceId/backup.tar.gz)
    const spaceBackupMatch = pathname.match(/^\/api\/spaces\/([^/]+)\/backup\.tar\.gz$/);
    if (spaceBackupMatch && req.method === 'GET') {
      const spaceId = spaceBackupMatch[1];
      if (!isValidSpaceId(spaceId)) {
        return sendJson(res, 400, { ok: false, error: '无效的空间 ID' });
      }
      return await handleDownloadBackup(req, res, urlObj, spaceId);
    }

    // 4c. Unlock a single wish for a visitor who has sent a wish (/api/spaces/:spaceId/unlock/:wishId)
    const spaceUnlockMatch = pathname.match(/^\/api\/spaces\/([^/]+)\/unlock\/([^/]+)$/);
    if (spaceUnlockMatch && req.method === 'POST') {
      const spaceId = spaceUnlockMatch[1];
      const wishId = spaceUnlockMatch[2];
      if (!isValidSpaceId(spaceId) || !isValidWishId(wishId)) {
        return sendJson(res, 400, { ok: false, error: '无效的请求参数' });
      }
      return await handleUnlockWish(req, res, urlObj, spaceId, wishId);
    }

    // 5. Space-scoped wishes (/api/spaces/:spaceId/wishes)
    const spaceWishesMatch = pathname.match(/^\/api\/spaces\/([^/]+)\/wishes$/);
    if (spaceWishesMatch) {
      const spaceId = spaceWishesMatch[1];
      if (!isValidSpaceId(spaceId)) {
        return sendJson(res, 400, { ok: false, error: '无效的空间 ID' });
      }
      if (req.method === 'GET') {
        const meta = readSpaceMeta(spaceId);
        if (!meta) return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
        const ctx = getViewerContext(spaceId, meta, req, urlObj);
        const list = readWishesForSpace(spaceId).map((w) => serializeWishForViewer(w, ctx));
        return sendJson(res, 200, {
          ok: true,
          wishes: list,
          viewer: serializeViewerPublic(ctx)
        });
      }
      if (req.method === 'POST') {
        return await handleCreateWish(req, res, urlObj, spaceId);
      }
    }

    // 6. Get space info + wishes (/api/spaces/:spaceId)
    const spaceInfoMatch = pathname.match(/^\/api\/spaces\/([^/]+)$/);
    if (spaceInfoMatch && req.method === 'GET') {
      const spaceId = spaceInfoMatch[1];
      if (!isValidSpaceId(spaceId)) {
        return sendJson(res, 400, { ok: false, error: '无效的空间 ID' });
      }
      const meta = readSpaceMeta(spaceId);
      if (!meta) {
        return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
      }
      const ctx = getViewerContext(spaceId, meta, req, urlObj);
      const list = readWishesForSpace(spaceId).map((w) => serializeWishForViewer(w, ctx));
      return sendJson(res, 200, {
        ok: true,
        space: sanitizePublicSpaceMeta(meta),
        wishes: list,
        viewer: serializeViewerPublic(ctx)
      });
    }

    // 7. Backward-compatible /api/wishes (defaults to 'carmen', supports ?space=)
    if (pathname === '/api/wishes' && req.method === 'GET') {
      const qSpace = urlObj.searchParams.get('space');
      const spaceId = qSpace && isValidSpaceId(qSpace) ? qSpace : DEFAULT_SPACE_ID;
      const meta = readSpaceMeta(spaceId);
      if (!meta) {
        return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
      }
      const ctx = getViewerContext(spaceId, meta, req, urlObj);
      const list = readWishesForSpace(spaceId).map((w) => serializeWishForViewer(w, ctx));
      return sendJson(res, 200, {
        ok: true,
        wishes: list,
        viewer: serializeViewerPublic(ctx)
      });
    }

    if (pathname === '/api/wishes' && req.method === 'POST') {
      const qSpace = urlObj.searchParams.get('space');
      const spaceId = qSpace && isValidSpaceId(qSpace) ? qSpace : DEFAULT_SPACE_ID;
      return await handleCreateWish(req, res, urlObj, spaceId);
    }

    // Owner or wish-author wish deletion: DELETE /api/spaces/:spaceId/wishes/:wishId
    const deleteWishMatch = pathname.match(/^\/api\/spaces\/([^/]+)\/wishes\/([^/]+)$/);
    if (deleteWishMatch && req.method === 'DELETE') {
      const spaceId = decodeURIComponent(deleteWishMatch[1]);
      const wishId = decodeURIComponent(deleteWishMatch[2]);
      if (!isValidSpaceId(spaceId)) {
        return sendJson(res, 400, { ok: false, error: '无效空间 ID' });
      }
      const meta = readSpaceMeta(spaceId);
      if (!meta) {
        return sendJson(res, 404, { ok: false, error: '未找到该祝福空间' });
      }
      const ctx = getViewerContext(spaceId, meta, req, urlObj);
      const isAuthor = ctx.sentWishIds.includes(wishId);
      if (!ctx.isOwner && !isAuthor) {
        return sendJson(res, 403, { ok: false, error: '只能删除自己送出的祝福' });
      }
      const result = await withSpaceLock(spaceId, async () => {
        const list = readWishesForSpace(spaceId);
        const idx = list.findIndex((item) => item.id === wishId);
        if (idx === -1) return { removed: false, ctx };
        const [target] = list.splice(idx, 1);
        writeWishesForSpace(spaceId, list);
        if (target && target.audioUrl && typeof target.audioUrl === 'string') {
          const baseName = path.basename(target.audioUrl.split('?')[0]);
          if (isValidFilename(baseName)) {
            const audioPath = path.join(AUDIO_DIR, spaceId, baseName);
            try { if (fs.existsSync(audioPath)) fs.unlinkSync(audioPath); } catch {}
          }
        }
        if (ctx.visitorId) {
          const visitorsMap = readVisitorsForSpace(spaceId);
          const rec = visitorsMap[ctx.visitorId];
          if (rec && Array.isArray(rec.sentWishIds)) {
            rec.sentWishIds = rec.sentWishIds.filter((id) => id !== wishId);
            visitorsMap[ctx.visitorId] = rec;
            writeVisitorsForSpace(spaceId, visitorsMap);
          }
        }
        return { removed: true, ctx: getViewerContext(spaceId, meta, req, urlObj) };
      });
      return sendJson(res, result.removed ? 200 : 404, {
        ok: result.removed,
        deletedId: wishId,
        viewer: serializeViewerPublic(result.ctx)
      });
    }

    // Internal seed management APIs (not exposed in UI)
    if (pathname === '/api/wishes/clear-seeds' && req.method === 'POST') {
      const list = readWishesForSpace(DEFAULT_SPACE_ID).filter((w) => !w.isSeed);
      writeWishesForSpace(DEFAULT_SPACE_ID, list);
      return sendJson(res, 200, { ok: true, wishes: list });
    }

    if (pathname === '/api/wishes/reset-demo' && req.method === 'POST') {
      writeWishesForSpace(DEFAULT_SPACE_ID, [...DEFAULT_WISHES]);
      return sendJson(res, 200, { ok: true, wishes: [...DEFAULT_WISHES] });
    }

    // 8. Dynamic HTML routes: "/" and "/s/:spaceId"
    const spacePageMatch = pathname.match(/^\/s\/([^/]+)\/?$/);
    if ((pathname === '/' || pathname === '/index.html' || spacePageMatch) && (req.method === 'GET' || req.method === 'HEAD')) {
      const rawSpace = spacePageMatch ? spacePageMatch[1] : urlObj.searchParams.get('space');
      const spaceId = rawSpace && isValidSpaceId(rawSpace) ? rawSpace : DEFAULT_SPACE_ID;
      const html = renderIndexHtml(req, spaceId);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache'
      });
      if (req.method === 'HEAD') return res.end();
      return res.end(html);
    }

    // 9. Static files under /public
    let safePath = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(PUBLIC_DIR, safePath);

    if (!filePath.startsWith(PUBLIC_DIR)) {
      res.writeHead(403);
      return res.end('Forbidden');
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      if (
        safePath.startsWith('/assets/') ||
        safePath.startsWith('/vendor/') ||
        safePath.startsWith('/api/') ||
        path.extname(safePath)
      ) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        return res.end('Not Found');
      }
      const html = renderIndexHtml(req, DEFAULT_SPACE_ID);
      res.writeHead(200, {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache'
      });
      return res.end(html);
    }

    const ext = path.extname(filePath).toLowerCase();
    const noCacheExts = new Set(['.html', '.js', '.css']);
    const mediaExts = new Set(['.m4a', '.mp3', '.mp4', '.wav', '.ogg', '.webm']);
    const stat = fs.statSync(filePath);
    const total = stat.size;
    const contentType = MIME[ext] || 'application/octet-stream';
    const cacheControl = noCacheExts.has(ext)
      ? 'no-store, no-cache, must-revalidate'
      : 'public, max-age=86400';

    if (mediaExts.has(ext) && req.headers.range) {
      const rangeMatch = String(req.headers.range).match(/bytes=(\d+)-(\d*)/);
      if (rangeMatch) {
        const start = Math.min(total - 1, Number(rangeMatch[1]) || 0);
        const end = rangeMatch[2] ? Math.min(total - 1, Number(rangeMatch[2])) : total - 1;
        const chunkSize = Math.max(0, end - start + 1);
        res.writeHead(206, {
          'Content-Type': contentType,
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunkSize,
          'Cache-Control': cacheControl
        });
        if (req.method === 'HEAD') return res.end();
        return fs.createReadStream(filePath, { start, end }).pipe(res);
      }
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': total,
      ...(mediaExts.has(ext) ? { 'Accept-Ranges': 'bytes' } : {}),
      'Cache-Control': cacheControl
    });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('[server] unhandled request error:', err.message);
    if (!res.headersSent) {
      sendJson(res, 500, { ok: false, error: '服务器开小差了，请稍后再试' });
    }
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Baby Carmen 2027 Blessing H5 running at http://localhost:${PORT}`);
});
