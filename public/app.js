(() => {
  'use strict';

  const DEFAULT_SPRITES = {
    idle: '/assets/baby_idle.webp',
    listen: '/assets/baby_listen.webp',
    pretty: '/assets/baby_pretty.webp',
    cute: '/assets/baby_cute.webp',
    progress: '/assets/baby_progress.webp',
    rich: '/assets/baby_rich.webp',
    happy: '/assets/baby_happy.webp',
    party: '/assets/baby_party.webp',
    cry: '/assets/baby_cry.webp'
  };

  const CHARMS = {
    redpacket: '/assets/charm_redpacket.webp',
    envelope: '/assets/charm_envelope.webp',
    heart: '/assets/charm_heart.webp'
  };

  const REACTIONS = {
    pretty: {
      charm: 'heart',
      reply: (from) => `谢谢 ${from}，瞬间变美发光 ✨`,
      particles: ['✨', '⭐', '🌸', '💖'],
      notes: [587, 740, 880, 1175]
    },
    cute: {
      charm: 'heart',
      reply: (from) => `抱紧 ${from} 送来的大爱心 💗`,
      particles: ['💗', '💕', '🎀', '✨', '🌸'],
      notes: [523, 659, 784, 1046]
    },
    progress: {
      charm: 'envelope',
      reply: (from) => `收到 ${from} 加油，2027 冲鸭 💪`,
      particles: ['✨', '⭐', '🚀', '🔥'],
      notes: [440, 554, 659, 880]
    },
    rich: {
      charm: 'redpacket',
      reply: (from) => `接住 ${from} 的暴富好运 🧧`,
      particles: ['🧧', '✨', '💛', '⭐', '🪙'],
      notes: [659, 880, 1046, 1318]
    },
    happy: {
      charm: 'envelope',
      reply: (from) => `给 ${from} 暖暖抱抱，平安开心 🍀`,
      particles: ['🍀', '🌼', '✨', '💛', '🌸'],
      notes: [523, 587, 659, 784]
    },
    party: {
      charm: 'redpacket',
      reply: (from) => `谢谢 ${from}，2027 好运全开 🎊`,
      particles: ['🎉', '🎊', '✨', '⭐', '🧧'],
      notes: [523, 659, 784, 1046, 1318]
    }
  };

  /**
   * Organic gift-pile coordinates (% inside .pile-arena):
   * First 6 back-layer slots are cleanly staggered outside the center body silhouette
   * so sender names never clip half-hidden behind front charms.
   */
  const PILE_SLOTS = [
    // --- Phase 1: Staggered cleanly behind & flanking the character ---
    { x: 20, y: 80, size: 48, rot: -14, layer: 'back', z: 5 },
    { x: 80, y: 80, size: 48, rot: 14,  layer: 'back', z: 5 },
    { x: 13, y: 66, size: 45, rot: 10,  layer: 'back', z: 4 },
    { x: 87, y: 66, size: 45, rot: -11, layer: 'back', z: 4 },
    { x: 26, y: 55, size: 42, rot: -12, layer: 'back', z: 3 },
    { x: 74, y: 55, size: 42, rot: 12,  layer: 'back', z: 3 },
    { x: 16, y: 51, size: 40, rot: -18, layer: 'back', z: 2 },
    { x: 84, y: 51, size: 40, rot: 17,  layer: 'back', z: 2 },

    // --- Phase 2: Slowly spilling to sides & right in front of feet ---
    { x: 16, y: 90, size: 48, rot: -10, layer: 'front', z: 10 },
    { x: 84, y: 90, size: 48, rot: 12,  layer: 'front', z: 10 },
    { x: 34, y: 93, size: 46, rot: 8,   layer: 'front', z: 12 },
    { x: 66, y: 93, size: 46, rot: -11, layer: 'front', z: 12 },
    { x: 50, y: 95, size: 45, rot: 5,   layer: 'front', z: 14 },
    { x: 10, y: 76, size: 44, rot: 16,  layer: 'back',  z: 6 },
    { x: 90, y: 76, size: 44, rot: -16, layer: 'back',  z: 6 },
    { x: 25, y: 92, size: 45, rot: -18, layer: 'front', z: 11 },
    { x: 75, y: 92, size: 45, rot: 16,  layer: 'front', z: 11 },
    { x: 22, y: 63, size: 41, rot: -8,  layer: 'back',  z: 3 },
    { x: 78, y: 63, size: 41, rot: 10,  layer: 'back',  z: 3 },
    { x: 42, y: 94, size: 43, rot: -13, layer: 'front', z: 13 },
    { x: 58, y: 94, size: 43, rot: 10,  layer: 'front', z: 13 },
    { x: 10, y: 86, size: 42, rot: -14, layer: 'front', z: 9 },
    { x: 90, y: 86, size: 42, rot: 13,  layer: 'front', z: 9 },
    { x: 30, y: 47, size: 39, rot: 15,  layer: 'back',  z: 2 },
    { x: 70, y: 47, size: 39, rot: -15, layer: 'back',  z: 2 }
  ];

  const LEGACY_SENDER_KEY = 'baby_carmen_2027_sender_name';
  const SENDER_KEY = 'baby_carmen_2027_sender_locked_v2';
  const VISITOR_ID_KEY = 'blessing_2027_visitor_id';

  function getOrCreateVisitorId() {
    try {
      const existing = (localStorage.getItem(VISITOR_ID_KEY) || '').trim();
      if (/^[a-z0-9_-]{6,64}$/i.test(existing)) return existing;
    } catch {}
    let generated = '';
    try {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      generated = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      generated = Math.random().toString(16).slice(2) + Date.now().toString(16);
    }
    try {
      localStorage.setItem(VISITOR_ID_KEY, generated);
    } catch {}
    return generated;
  }

  // Detect active space from /s/:spaceId or ?space=:spaceId
  function detectSpaceId() {
    const pathMatch = window.location.pathname.match(/^\/s\/([^/]+)\/?$/);
    if (pathMatch && pathMatch[1]) {
      return decodeURIComponent(pathMatch[1]);
    }
    const params = new URLSearchParams(window.location.search);
    const qSpace = params.get('space');
    if (qSpace && /^[a-z0-9][a-z0-9_-]{0,31}$/i.test(qSpace)) {
      return qSpace;
    }
    return 'carmen';
  }

  const activeSpaceId = detectSpaceId();
  const visitorId = getOrCreateVisitorId();
  const OWNER_TOKEN_KEY = `blessing_2027_owner_${activeSpaceId}`;
  const STORAGE_KEY = `blessing_2027_wishes_${activeSpaceId}`;

  // Clean legacy test name & handle ?owner=<token>, ?guest=1, ?reset_name=1 URL params cleanly
  try {
    localStorage.removeItem(LEGACY_SENDER_KEY);
    const urlParams = new URLSearchParams(window.location.search);
    let urlChanged = false;
    if (urlParams.get('reset_name') === '1') {
      localStorage.removeItem(SENDER_KEY);
      urlParams.delete('reset_name');
      urlChanged = true;
    }
    if (urlParams.has('owner')) {
      const ownerParam = (urlParams.get('owner') || '').trim();
      if (ownerParam) {
        localStorage.setItem(OWNER_TOKEN_KEY, ownerParam);
      }
      urlParams.delete('owner');
      urlChanged = true;
    }
    if (urlParams.get('guest') === '1') {
      localStorage.removeItem(OWNER_TOKEN_KEY);
      urlParams.delete('guest');
      urlChanged = true;
    }
    if (urlChanged) {
      const nextSearch = urlParams.toString();
      window.history.replaceState({}, '', window.location.pathname + (nextSearch ? `?${nextSearch}` : ''));
    }
  } catch {}

  function getStoredOwnerToken() {
    try {
      return (localStorage.getItem(OWNER_TOKEN_KEY) || '').trim();
    } catch {
      return '';
    }
  }

  function getAuthHeaders(extra = {}) {
    const headers = { ...extra };
    if (visitorId) headers['X-Visitor-Id'] = visitorId;
    const ownerTok = getStoredOwnerToken();
    if (ownerTok) headers['X-Owner-Token'] = ownerTok;
    return headers;
  }

  const FALLBACK_SEEDS = [
    { id: 'seed-1', from: '阿鱼', text: '祝 Baby…', type: 'pretty', charm: 'heart', createdAt: '2026-12-31T00:01:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false },
    { id: 'seed-2', from: '桃子', text: '2027 暴…', type: 'rich', charm: 'redpacket', createdAt: '2026-12-31T00:02:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false },
    { id: 'seed-3', from: '小林', text: '永远这么可爱…', type: 'cute', charm: 'envelope', createdAt: '2026-12-31T00:03:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false },
    { id: 'seed-4', from: 'Momo', text: '新的一年一路…', type: 'progress', charm: 'envelope', createdAt: '2026-12-31T00:04:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false },
    { id: 'seed-5', from: 'CC', text: '愿你 202…', type: 'happy', charm: 'heart', createdAt: '2026-12-31T00:05:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false },
    { id: 'seed-6', from: '阿杰', text: '2027 新…', type: 'party', charm: 'redpacket', createdAt: '2026-12-31T00:06:00+08:00', isSeed: true, isFull: false, canListen: false, canUnlock: false }
  ];

  // Active space state
  let currentSpace = {
    id: activeSpaceId,
    name: 'Baby 卡文',
    title: '给Baby卡文投喂语音祝福',
    isDefault: activeSpaceId === 'carmen',
    status: 'ready',
    sprites: { ...DEFAULT_SPRITES },
    posterSprite: '/assets/baby_party.png',
    shareIcon: '/assets/share-icon.png'
  };

  let SPRITES = { ...DEFAULT_SPRITES };

  // DOM
  const appShell = document.getElementById('appShell');
  const mainTitle = document.getElementById('mainTitle');
  const fxCanvas = document.getElementById('fxCanvas');
  const fxCtx = fxCanvas.getContext('2d');
  const wishCountEl = document.getElementById('wishCount');
  const counterTrigger = document.getElementById('counterTrigger');
  const pileArena = document.getElementById('pileArena');
  const charmsBack = document.getElementById('charmsBack');
  const charmsFront = document.getElementById('charmsFront');
  const reactionBubble = document.getElementById('reactionBubble');
  const characterStage = document.getElementById('characterStage');
  const characterRig = document.getElementById('characterRig');
  const spriteA = document.getElementById('spriteA');
  const spriteB = document.getElementById('spriteB');
  const characterVideo = document.getElementById('characterVideo');
  const magicAura = document.getElementById('magicAura');
  const makeupSweep = document.getElementById('makeupSweep');
  const magicBurstRing = document.getElementById('magicBurstRing');

  const holdDock = document.getElementById('holdDock');
  const holdTopHint = document.getElementById('holdTopHint');
  const holdOrbWrap = document.getElementById('holdOrbWrap');
  const slideCancelZone = document.getElementById('slideCancelZone');
  const slideCancelPill = document.getElementById('slideCancelPill');
  const slideCancelText = document.getElementById('slideCancelText');
  const trashDropZone = document.getElementById('trashDropZone');
  const bgmAudio = document.getElementById('bgmAudio');
  const bgmToggleBtn = document.getElementById('bgmToggleBtn');

  // ===== Gentle Light-Music BGM Controller (Auto-play + WeChat Unlock + Auto-pause during Voice/Recording) =====
  const BGM_TARGET_VOL = 0.32;
  const bgmSuspends = new Set();
  let bgmUserMuted = false;

  function syncBgmUi() {
    if (!bgmToggleBtn || !bgmAudio) return;
    const isPlaying = !bgmAudio.paused && !bgmUserMuted;
    bgmToggleBtn.classList.toggle('playing', isPlaying);
    bgmToggleBtn.classList.toggle('muted', bgmUserMuted);
    bgmToggleBtn.setAttribute('aria-pressed', bgmUserMuted ? 'false' : 'true');
  }

  function tryStartBgm() {
    if (!bgmAudio || bgmUserMuted || bgmSuspends.size > 0 || document.hidden) {
      syncBgmUi();
      return;
    }
    bgmAudio.volume = BGM_TARGET_VOL;
    const p = bgmAudio.play();
    if (p && typeof p.then === 'function') {
      p.then(syncBgmUi).catch(() => syncBgmUi());
    } else {
      syncBgmUi();
    }
  }

  function suspendBgm(reason) {
    bgmSuspends.add(reason);
    if (bgmAudio && !bgmAudio.paused) {
      try { bgmAudio.pause(); } catch {}
    }
    syncBgmUi();
  }

  function resumeBgm(reason) {
    bgmSuspends.delete(reason);
    if (bgmSuspends.size === 0 && !bgmUserMuted && !document.hidden) {
      tryStartBgm();
    } else {
      syncBgmUi();
    }
  }

  if (bgmAudio) {
    bgmAudio.volume = BGM_TARGET_VOL;
    bgmAudio.addEventListener('play', syncBgmUi);
    bgmAudio.addEventListener('pause', syncBgmUi);

    // 1. Immediate autoplay attempt on load
    tryStartBgm();

    // 2. Official WeChat WebView autoplay hook (iOS & Android WeChat)
    document.addEventListener('WeixinJSBridgeReady', () => {
      tryStartBgm();
    }, false);
    if (window.WeixinJSBridge && typeof window.WeixinJSBridge.invoke === 'function') {
      try {
        window.WeixinJSBridge.invoke('getNetworkType', {}, () => tryStartBgm());
      } catch {}
    }

    // 3. Seamless first-gesture fallback for Safari/Chrome when autoplay is initially blocked
    const unlockOnGesture = (ev) => {
      if (bgmToggleBtn && ev && bgmToggleBtn.contains(ev.target)) return;
      if (bgmUserMuted || bgmSuspends.size > 0) return;
      if (bgmAudio.paused) tryStartBgm();
    };
    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('touchstart', unlockOnGesture, { passive: true });

    // 4. Pause when app/tab goes to background
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (!bgmAudio.paused) {
          try { bgmAudio.pause(); } catch {}
        }
        syncBgmUi();
      } else if (!bgmUserMuted && bgmSuspends.size === 0) {
        tryStartBgm();
      }
    });
  }

  if (bgmToggleBtn) {
    bgmToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      bgmUserMuted = !bgmUserMuted;
      if (bgmUserMuted) {
        if (bgmAudio && !bgmAudio.paused) {
          try { bgmAudio.pause(); } catch {}
        }
        syncBgmUi();
      } else {
        tryStartBgm();
      }
    });
  }
  const holdOrbBtn = document.getElementById('holdOrbBtn');
  const holdCaption = document.getElementById('holdCaption');
  const liveTranscript = document.getElementById('liveTranscript');

  const nameModal = document.getElementById('nameModal');
  const senderNameField = document.getElementById('senderNameField');
  const submitNameBtn = document.getElementById('submitNameBtn');

  const detailModal = document.getElementById('detailModal');
  const detailCharmImg = document.getElementById('detailCharmImg');
  const detailFrom = document.getElementById('detailFrom');
  const detailText = document.getElementById('detailText');
  const detailAudioWrap = document.getElementById('detailAudioWrap');
  const detailPlayBtn = document.getElementById('detailPlayBtn');
  const detailTime = document.getElementById('detailTime');

  const openShareBtn = document.getElementById('openShareBtn');
  const openCreatorBtn = document.getElementById('openCreatorBtn');
  const openInboxBtn = document.getElementById('openInboxBtn');

  const posterModal = document.getElementById('posterModal');
  const posterCanvas = document.getElementById('posterCanvas');
  const shareMomentsBtn = document.getElementById('shareMomentsBtn');
  const copyPosterUrlBtn = document.getElementById('copyPosterUrlBtn');
  const downloadPosterBtn = document.getElementById('downloadPosterBtn');
  const wxShareGuide = document.getElementById('wxShareGuide');

  const inboxModal = document.getElementById('inboxModal');
  const inboxTotalLabel = document.getElementById('inboxTotalLabel');
  const inboxList = document.getElementById('inboxList');

  // Creator modal DOM (Fast 3-Second 3D Figurine Picker)
  const creatorModal = document.getElementById('creatorModal');
  const creatorStepForm = document.getElementById('creatorStepForm');
  const creatorStepMorph = document.getElementById('creatorStepMorph');
  const creatorStepResult = document.getElementById('creatorStepResult');
  const creatorNameInput = document.getElementById('creatorNameInput');
  const creatorGenderGroup = document.getElementById('creatorGenderGroup');
  const hairCatTabs = document.getElementById('hairCatTabs');
  const avatarPickerGrid = document.getElementById('avatarPickerGrid');
  const hairColorBar = document.getElementById('hairColorBar');
  const hairColorDots = document.getElementById('hairColorDots');
  const creatorError = document.getElementById('creatorError');
  const creatorSubmitBtn = document.getElementById('creatorSubmitBtn');
  const morphAvatarShell = document.getElementById('morphAvatarShell');
  const morphSourceImg = document.getElementById('morphSourceImg');
  const morphResultImg = document.getElementById('morphResultImg');
  const mmCute = document.getElementById('mmCute');
  const mmWarm = document.getElementById('mmWarm');
  const mmStyle = document.getElementById('mmStyle');
  const morphProgressFill = document.getElementById('morphProgressFill');
  const morphStageText = document.getElementById('morphStageText');
  const morphPercentText = document.getElementById('morphPercentText');
  const creatorPosterCanvas = document.getElementById('creatorPosterCanvas');
  const creatorDownloadBtn = document.getElementById('creatorDownloadBtn');
  const creatorCopyBtn = document.getElementById('creatorCopyBtn');
  const creatorEnterBtn = document.getElementById('creatorEnterBtn');

  // State
  let wishes = [];
  let viewerState = { isOwner: false, hasSent: false, remainingUnlocks: 0 };
  let activeSpriteSlot = 'A';
  let resetTimer = null;
  let bubbleTimer = null;
  let audioCtx = null;
  let activeAudioState = null; // { audio, onStop }
  const audioBlobCache = new Map();
  let availableVideos = {};
  let spacePollTimer = null;
  let spacePollAttempts = 0;

  // Holding & Recording state
  let isHolding = false;
  let recognition = null;
  let recognizedText = '';
  let mediaRecorder = null;
  let mediaStream = null;
  let audioChunks = [];
  let recordStartedAt = 0;
  let pendingWishPayload = null;

  // Creator state
  const PICKER_CATEGORIES = {
    female: [
      { key: 'long', label: '长发', hairs: ['long_straight', 'long_wavy'] },
      { key: 'mid', label: '中短发', hairs: ['shoulder', 'bob'] },
      { key: 'pixie', label: '超短', hairs: ['pixie'] },
      { key: 'updo', label: '扎发', hairs: ['bun_double', 'bun_single', 'ponytail'] }
    ],
    male: [
      { key: 'short', label: '短发', hairs: ['short_bangs', 'comma_bangs', 'short_nobangs'] },
      { key: 'buzz', label: '光头/寸头', hairs: ['bald', 'buzz'] },
      { key: 'curly', label: '卷发/中长', hairs: ['short_curly', 'medium_art'] }
    ]
  };

  let presetCatalogCache = [];
  let selectedCreatorGender = 'female';
  let selectedHairCatKey = 'long';
  let selectedPresetId = '';
  let selectedHairHex = '';
  let createdSpaceResult = null;
  let isCreatingSpace = false;

  async function ensurePresetCatalogLoaded() {
    if (presetCatalogCache.length > 0) return presetCatalogCache;
    try {
      const res = await fetch('/api/presets', { cache: 'no-store' });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.presets)) {
        presetCatalogCache = data.presets;
      }
    } catch {}
    return presetCatalogCache;
  }

  function updateHairColorBarVisibility() {
    if (!hairColorBar) return;
    const item = presetCatalogCache.find((p) => p.id === selectedPresetId);
    hairColorBar.hidden = Boolean(item && item.bald);
    if (item && item.bald) {
      selectedHairHex = '';
    }
  }

  const pickerPreviewCache = new Map();

  function hexToRgbTuple(hex) {
    const h = String(hex || '').replace('#', '');
    if (h.length !== 6) return [58, 40, 32];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function rgbToHls(r, g, b) {
    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    if (max === min) return [0, l, 0];
    const d = max - min;
    const s = l <= 0.5 ? d / (max + min) : d / (2 - max - min);
    let h = 0;
    if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
    else if (max === gn) h = ((bn - rn) / d + 2) / 6;
    else h = ((rn - gn) / d + 4) / 6;
    return [h, l, s];
  }

  function hlsToRgb(h, l, s) {
    if (s === 0) {
      const v = Math.round(l * 255);
      return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      let x = t;
      if (x < 0) x += 1;
      if (x > 1) x -= 1;
      if (x < 1 / 6) return p + (q - p) * 6 * x;
      if (x < 1 / 2) return q;
      if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6;
      return p;
    };
    return [
      Math.max(0, Math.min(255, Math.round(hue2rgb(h + 1 / 3) * 255))),
      Math.max(0, Math.min(255, Math.round(hue2rgb(h) * 255))),
      Math.max(0, Math.min(255, Math.round(hue2rgb(h - 1 / 3) * 255)))
    ];
  }

  function loadImgObj(src) {
    return new Promise((resolve, reject) => {
      const im = new Image();
      im.crossOrigin = 'anonymous';
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = src;
    });
  }

  async function getPresetPreviewBuffers(item) {
    if (pickerPreviewCache.has(item.id)) return pickerPreviewCache.get(item.id);
    const W = 160, H = 190;
    const [baseImg, maskImg] = await Promise.all([
      loadImgObj(item.webp),
      item.hairMask ? loadImgObj(item.hairMask).catch(() => null) : Promise.resolve(null)
    ]);
    const c1 = document.createElement('canvas');
    c1.width = W; c1.height = H;
    const ctx1 = c1.getContext('2d', { willReadFrequently: true });
    ctx1.drawImage(baseImg, 0, 0, W, H);
    const baseData = ctx1.getImageData(0, 0, W, H);

    let maskPixels = null;
    let srcLMid = 0.42;
    if (maskImg && !item.bald) {
      const c2 = document.createElement('canvas');
      c2.width = W; c2.height = H;
      const ctx2 = c2.getContext('2d', { willReadFrequently: true });
      ctx2.drawImage(maskImg, 0, 0, W, H);
      maskPixels = ctx2.getImageData(0, 0, W, H).data;
      // Compute median hair luminance once
      const hist = new Uint32Array(256);
      let total = 0;
      const bd = baseData.data;
      for (let i = 0; i < bd.length; i += 4) {
        if (maskPixels[i] > 140 && bd[i + 3] > 120) {
          const g = Math.round(0.299 * bd[i] + 0.587 * bd[i + 1] + 0.114 * bd[i + 2]);
          hist[g]++;
          total++;
        }
      }
      if (total > 0) {
        let acc = 0;
        const half = total >> 1;
        for (let b = 0; b < 256; b++) {
          acc += hist[b];
          if (acc >= half) { srcLMid = Math.max(0.18, Math.min(0.75, b / 255)); break; }
        }
      }
    }
    const entry = { W, H, baseData, maskPixels, srcLMid };
    pickerPreviewCache.set(item.id, entry);
    return entry;
  }

  async function drawTintedCardCanvas(canvas, item, hairHex) {
    try {
      const { W, H, baseData, maskPixels, srcLMid } = await getPresetPreviewBuffers(item);
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W; canvas.height = H;
      }
      const ctx = canvas.getContext('2d');
      if (!hairHex || !maskPixels || item.bald) {
        ctx.putImageData(baseData, 0, 0);
        return;
      }
      const [tr, tg, tb] = hexToRgbTuple(hairHex);
      const [th, tl, ts] = rgbToHls(tr, tg, tb);
      const targetLMid = Math.max(0.12, Math.min(0.76, tl));
      const targetS = Math.max(0.05, Math.min(0.78, ts * 1.06));

      const lutR = new Uint8Array(256);
      const lutG = new Uint8Array(256);
      const lutB = new Uint8Array(256);
      for (let v = 0; v < 256; v++) {
        const rel = (v / 255) / srcLMid;
        const newL = Math.max(0.06, Math.min(0.94, targetLMid * (0.34 + 0.66 * rel)));
        const effS = targetS * (newL > 0.74 ? 0.68 : 1.0);
        const [nr, ng, nb] = hlsToRgb(th, newL, effS);
        lutR[v] = nr; lutG[v] = ng; lutB[v] = nb;
      }

      const out = new ImageData(new Uint8ClampedArray(baseData.data), W, H);
      const od = out.data;
      const bd = baseData.data;
      for (let i = 0; i < od.length; i += 4) {
        const m = maskPixels[i];
        if (m < 8 || bd[i + 3] < 10) continue;
        const w = (m / 255) * 0.92;
        const inv = 1 - w;
        const g = Math.min(255, Math.round(0.299 * bd[i] + 0.587 * bd[i + 1] + 0.114 * bd[i + 2]));
        od[i] = Math.round(bd[i] * inv + lutR[g] * w);
        od[i + 1] = Math.round(bd[i + 1] * inv + lutG[g] * w);
        od[i + 2] = Math.round(bd[i + 2] * inv + lutB[g] * w);
      }
      ctx.putImageData(out, 0, 0);
    } catch {}
  }

  function refreshAllVisibleCardColors() {
    if (!avatarPickerGrid) return;
    avatarPickerGrid.querySelectorAll('.avatar-pick-card').forEach((btn) => {
      const pid = btn.dataset.presetId;
      const canvas = btn.querySelector('canvas');
      const item = presetCatalogCache.find((p) => p.id === pid);
      if (canvas && item) {
        drawTintedCardCanvas(canvas, item, selectedHairHex);
      }
    });
  }

  function renderPickerGrid() {
    if (!avatarPickerGrid) return;
    const cats = PICKER_CATEGORIES[selectedCreatorGender] || PICKER_CATEGORIES.female;
    const cat = cats.find((c) => c.key === selectedHairCatKey) || cats[0];
    const items = presetCatalogCache.filter(
      (p) => p.gender === selectedCreatorGender && cat.hairs.includes(p.hair)
    );

    if (!items.some((p) => p.id === selectedPresetId)) {
      selectedPresetId = items[0] ? items[0].id : '';
    }

    avatarPickerGrid.innerHTML = '';
    items.forEach((item) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.presetId = item.id;
      btn.className = 'avatar-pick-card' + (item.id === selectedPresetId ? ' active' : '');
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', item.id === selectedPresetId ? 'true' : 'false');
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 190;
      btn.appendChild(canvas);
      drawTintedCardCanvas(canvas, item, selectedHairHex);
      btn.addEventListener('click', () => {
        selectedPresetId = item.id;
        avatarPickerGrid.querySelectorAll('.avatar-pick-card').forEach((el) => {
          const on = el === btn;
          el.classList.toggle('active', on);
          el.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        updateHairColorBarVisibility();
        creatorError.hidden = true;
      });
      avatarPickerGrid.appendChild(btn);
    });
    updateHairColorBarVisibility();
  }

  function renderHairCatTabs() {
    if (!hairCatTabs) return;
    const cats = PICKER_CATEGORIES[selectedCreatorGender] || PICKER_CATEGORIES.female;
    if (!cats.some((c) => c.key === selectedHairCatKey)) {
      selectedHairCatKey = cats[0].key;
    }
    hairCatTabs.innerHTML = '';
    cats.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hair-cat-tab' + (cat.key === selectedHairCatKey ? ' active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', cat.key === selectedHairCatKey ? 'true' : 'false');
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        selectedHairCatKey = cat.key;
        renderHairCatTabs();
        renderPickerGrid();
      });
      hairCatTabs.appendChild(btn);
    });
  }

  if (creatorGenderGroup) {
    creatorGenderGroup.querySelectorAll('.gender-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCreatorGender = btn.dataset.gender || 'female';
        creatorGenderGroup.querySelectorAll('.gender-pill').forEach((b) => {
          const active = b === btn;
          b.classList.toggle('active', active);
          b.setAttribute('aria-checked', active ? 'true' : 'false');
        });
        selectedHairCatKey = PICKER_CATEGORIES[selectedCreatorGender][0].key;
        renderHairCatTabs();
        renderPickerGrid();
        creatorError.hidden = true;
      });
    });
  }

  if (hairColorDots) {
    hairColorDots.querySelectorAll('.hair-dot').forEach((dot) => {
      dot.addEventListener('click', () => {
        const clickedHex = dot.dataset.hex || '';
        // Clicking the already-selected color toggles back to original hair color
        selectedHairHex = (selectedHairHex === clickedHex) ? '' : clickedHex;
        hairColorDots.querySelectorAll('.hair-dot').forEach((d) => {
          const on = Boolean(selectedHairHex && d.dataset.hex === selectedHairHex);
          d.classList.toggle('active', on);
          d.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        refreshAllVisibleCardColors();
      });
    });
  }

  function preloadImages(urls) {
    urls.forEach((src) => {
      if (!src) return;
      const img = new Image();
      img.src = src;
    });
  }

  preloadImages(Object.values(CHARMS));

  function applySpaceMeta(spaceMeta) {
    if (!spaceMeta) return;
    currentSpace = {
      ...currentSpace,
      ...spaceMeta
    };

    const nextSprites = spaceMeta.sprites && typeof spaceMeta.sprites === 'object'
      ? { ...DEFAULT_SPRITES, ...spaceMeta.sprites }
      : { ...DEFAULT_SPRITES };

    // Ensure custom space falls back cleanly to its own idle sprite, never Carmen's
    if (!currentSpace.isDefault && nextSprites.idle) {
      const idleFallback = nextSprites.idle;
      ['listen', 'pretty', 'cute', 'progress', 'rich', 'happy', 'party'].forEach((pose) => {
        if (!spaceMeta.sprites || !spaceMeta.sprites[pose]) {
          nextSprites[pose] = idleFallback;
        }
      });
    }

    SPRITES = nextSprites;
    preloadImages(Object.values(SPRITES));

    const titleText = currentSpace.isDefault
      ? '给Baby卡文投喂语音祝福'
      : `给${currentSpace.name}投喂语音祝福`;
    mainTitle.textContent = titleText;
    document.title = titleText;
    characterStage.setAttribute('aria-label', currentSpace.name);
    spriteA.alt = currentSpace.name;

    // Immediately show active space's idle sprite if idle
    if (!characterRig.className.includes('state-')) {
      const activeImg = activeSpriteSlot === 'A' ? spriteA : spriteB;
      if (activeImg.getAttribute('src') !== SPRITES.idle) {
        activeImg.src = SPRITES.idle;
      }
    }
  }

  // Auto-detect optional seamless video clips ONLY for default Carmen space
  async function detectOptionalVideos() {
    if (!currentSpace.isDefault) return;
    try {
      const res = await fetch('/api/videos', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.videos && typeof data.videos === 'object') {
          availableVideos = data.videos;
        }
      }
    } catch {}
  }

  let fxLastW = 0;
  let fxLastH = 0;
  let fxHasDrawn = false;

  function resizeFxCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = appShell.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (w !== fxLastW || h !== fxLastH) {
      fxLastW = w;
      fxLastH = h;
      fxCanvas.width = w;
      fxCanvas.height = h;
      fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }
  resizeFxCanvas();
  window.addEventListener('resize', resizeFxCanvas);

  // Cute Web Audio Synthesizer
  function playChime(notes = [523, 659], waveform = 'sine') {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const now = audioCtx.currentTime;
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = waveform;
        osc.frequency.setValueAtTime(freq, now + i * 0.068);
        gain.gain.setValueAtTime(0.001, now + i * 0.068);
        gain.gain.exponentialRampToValueAtTime(0.1, now + i * 0.068 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.068 + 0.25);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.068);
        osc.stop(now + i * 0.068 + 0.26);
      });
    } catch {}
  }

  // Particle System
  const particles = [];
  function spawnBurst(symbols, cx, cy, count = 26) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 2.4 + Math.random() * 4.6;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.3,
        gravity: 0.11,
        size: 14 + Math.random() * 11,
        alpha: 1,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.16,
        symbol: symbols[i % symbols.length]
      });
    }
  }

  function renderParticles() {
    if (particles.length === 0) {
      if (fxHasDrawn) {
        fxCtx.save();
        fxCtx.setTransform(1, 0, 0, 1, 0, 0);
        fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
        fxCtx.restore();
        fxHasDrawn = false;
      }
      requestAnimationFrame(renderParticles);
      return;
    }
    resizeFxCanvas();
    fxCtx.save();
    fxCtx.setTransform(1, 0, 0, 1, 0, 0);
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    fxCtx.restore();
    fxHasDrawn = true;
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += p.gravity;
      p.rot += p.vrot;
      p.alpha -= 0.018;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.globalAlpha = p.alpha;
      fxCtx.translate(p.x, p.y);
      fxCtx.rotate(p.rot);
      fxCtx.fillStyle = '#F2B24C';
      fxCtx.font = `${p.size}px sans-serif`;
      fxCtx.textAlign = 'center';
      fxCtx.textBaseline = 'middle';
      fxCtx.fillText(p.symbol, 0, 0);
      fxCtx.restore();
    }
    requestAnimationFrame(renderParticles);
  }
  renderParticles();

  // Smooth Crossfade Character Pose Switcher
  function switchPose(pose) {
    if (currentSpace.isDefault && availableVideos[pose]) {
      spriteA.classList.remove('active');
      spriteB.classList.remove('active');
      characterVideo.src = availableVideos[pose];
      characterVideo.loop = pose === 'idle' || pose === 'listen';
      characterVideo.classList.add('active');
      characterVideo.play().catch(() => {});
    } else {
      characterVideo.classList.remove('active');
      const nextSrc = SPRITES[pose] || SPRITES.idle;
      const incoming = activeSpriteSlot === 'A' ? spriteB : spriteA;
      const outgoing = activeSpriteSlot === 'A' ? spriteA : spriteB;
      incoming.src = nextSrc;
      incoming.classList.add('active');
      outgoing.classList.remove('active');
      activeSpriteSlot = activeSpriteSlot === 'A' ? 'B' : 'A';
    }

    characterRig.className = 'character-rig';
    if (pose !== 'idle') {
      characterRig.classList.add('state-' + pose);
    }
    magicAura.classList.toggle('active', pose !== 'idle' && pose !== 'listen');
  }

  function showBubble(text, durationMs = 4200) {
    clearTimeout(bubbleTimer);
    reactionBubble.textContent = text;
    reactionBubble.classList.add('visible');
    bubbleTimer = setTimeout(() => {
      reactionBubble.classList.remove('visible');
    }, durationMs);
  }

  // Strip whitespace BEFORE matching so spaced browser STT (e.g. "凯 文 你 真 漂 亮") matches reliably
  function classifyBlessing(text) {
    const normalized = String(text || '').replace(/\s+/g, '');
    if (/漂亮|美|好看|颜值|仙女|妆|气质|精致|青春|真漂|好漂/.test(normalized)) return 'pretty';
    if (/可爱|萌|贴贴|喜欢|爱你|宝贝|甜甜|软/.test(normalized)) return 'cute';
    if (/进步|加油|事业|升职|学习|成长|厉害|冲|成功|顺利|最棒|很棒|优秀|成就/.test(normalized)) return 'progress';
    if (/暴富|发财|有钱|搞钱|红包|加薪|赚大钱|财运|发大财/.test(normalized)) return 'rich';
    if (/健康|平安|开心|幸福|睡好|无忧|顺遂/.test(normalized)) return 'happy';
    if (/2027|新年|跨年|好运|锦鲤|心想事成|万事胜意|快乐/.test(normalized)) return 'party';
    const keys = Object.keys(REACTIONS);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  // Deterministic slight jitter per wish ID (gentle so back-layer sender names never collide)
  function hashJitter(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) - h) + str.charCodeAt(i);
      h |= 0;
    }
    return {
      dx: ((h & 7) - 3.5) * 0.45,
      dy: (((h >> 3) & 7) - 3.5) * 0.35,
      drot: (((h >> 6) & 15) - 7.5) * 1.4
    };
  }

  // Guaranteed front-layer slots for a user's OWN wishes so they are always unobstructed and draggable to the trash bin
  const FRONT_OWN_SLOTS = [
    { x: 34, y: 92, size: 50, rot: -6,  layer: 'front', z: 24 },
    { x: 66, y: 92, size: 50, rot: 7,   layer: 'front', z: 24 },
    { x: 50, y: 95, size: 49, rot: 3,   layer: 'front', z: 25 },
    { x: 20, y: 90, size: 48, rot: -10, layer: 'front', z: 23 },
    { x: 80, y: 90, size: 48, rot: 11,  layer: 'front', z: 23 },
    { x: 42, y: 94, size: 47, rot: -8,  layer: 'front', z: 24 },
    { x: 58, y: 94, size: 47, rot: 8,   layer: 'front', z: 24 }
  ];

  function getVisiblePileWishes() {
    const recent = wishes.slice(-25);
    const recentIds = new Set(recent.map((w) => w.id));
    const missingOwn = wishes.filter((w) => w.isOwn && !recentIds.has(w.id));
    if (!missingOwn.length) return recent;
    return [...recent.slice(missingOwn.length), ...missingOwn];
  }

  function computePileLayout(list) {
    let ownIdx = 0;
    let otherIdx = 0;
    return list.map((item) => {
      if (item && item.isOwn) {
        const base = FRONT_OWN_SLOTS[ownIdx % FRONT_OWN_SLOTS.length];
        const jitter = hashJitter(item.id || String(ownIdx));
        ownIdx++;
        return {
          item,
          slot: {
            x: Math.max(12, Math.min(88, base.x + jitter.dx * 0.6)),
            y: Math.max(84, Math.min(96, base.y + jitter.dy * 0.5)),
            size: base.size,
            rot: base.rot + jitter.drot * 0.5,
            layer: 'front',
            z: base.z + ownIdx
          }
        };
      }
      const slot = getSlotForIndex(otherIdx, item.id);
      otherIdx++;
      return { item, slot };
    });
  }

  function getSlotForIndex(idx, idStr) {
    const base = PILE_SLOTS[idx % PILE_SLOTS.length];
    const jitter = hashJitter(idStr || String(idx));
    const overflowRing = Math.floor(idx / PILE_SLOTS.length);
    return {
      x: Math.max(8, Math.min(92, base.x + jitter.dx + (overflowRing ? (idx % 2 ? 3 : -3) : 0))),
      y: Math.max(46, Math.min(96, base.y + jitter.dy - overflowRing * 4)),
      size: base.size,
      rot: base.rot + jitter.drot,
      layer: base.layer,
      z: base.z + overflowRing * 2
    };
  }

  function syncCanUnlockFlags() {
    const allowUnlock = !viewerState.isOwner && viewerState.hasSent && viewerState.remainingUnlocks > 0;
    wishes.forEach((w) => {
      if (!w.isFull) {
        w.canUnlock = allowUnlock;
      }
    });
  }

  async function unlockWishOnServer(item) {
    if (!item || item.isFull) return item;
    try {
      const res = await fetch(
        `/api/spaces/${encodeURIComponent(currentSpace.id)}/unlock/${encodeURIComponent(item.id)}`,
        {
          method: 'POST',
          headers: getAuthHeaders()
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.wish) {
          if (typeof data.remainingUnlocks === 'number') {
            viewerState.remainingUnlocks = data.remainingUnlocks;
          }
          const idx = wishes.findIndex((w) => w.id === item.id);
          if (idx >= 0) {
            wishes[idx] = data.wish;
          }
          syncCanUnlockFlags();
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
          } catch {}
          return data.wish;
        }
      } else if (res.status === 403) {
        viewerState.remainingUnlocks = 0;
        item.canUnlock = false;
        syncCanUnlockFlags();
      }
    } catch {}
    return item;
  }

  function scheduleSpacePosePoll() {
    clearTimeout(spacePollTimer);
    if (currentSpace.isDefault || currentSpace.status === 'ready' || spacePollAttempts >= 18) {
      return;
    }
    spacePollAttempts++;
    spacePollTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/spaces/${encodeURIComponent(activeSpaceId)}`, {
          cache: 'no-store',
          headers: getAuthHeaders()
        });
        if (res.ok) {
          const data = await res.json();
          if (data.ok && data.space) {
            applySpaceMeta(data.space);
            if (data.space.status !== 'ready') {
              scheduleSpacePosePoll();
            }
          }
        }
      } catch {
        scheduleSpacePosePoll();
      }
    }, 8000);
  }

  // Load space metadata + wishes
  async function loadSpaceAndWishes() {
    try {
      const res = await fetch(`/api/spaces/${encodeURIComponent(activeSpaceId)}`, {
        cache: 'no-store',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ok) {
          if (data.space) applySpaceMeta(data.space);
          if (data.viewer && typeof data.viewer === 'object') {
            viewerState = { ...viewerState, ...data.viewer };
          }
          if (Array.isArray(data.wishes)) {
            wishes = data.wishes;
            localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
            renderPile();
            scheduleSpacePosePoll();
            maybeAutoOpenInbox();
            detectOptionalVideos();
            return;
          }
        }
      } else if (res.status === 404 && activeSpaceId !== 'carmen') {
        showBubble('未找到该专属空间，已为你展示默认页面', 4000);
      }
    } catch {}

    // Offline / fallback path
    try {
      const cached = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      wishes = Array.isArray(cached) ? cached : (activeSpaceId === 'carmen' ? [...FALLBACK_SEEDS] : []);
    } catch {
      wishes = activeSpaceId === 'carmen' ? [...FALLBACK_SEEDS] : [];
    }
    renderPile();
    maybeAutoOpenInbox();
    detectOptionalVideos();
  }

  function maybeAutoOpenInbox() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('inbox') === '1') {
      openInbox();
      params.delete('inbox');
      const nextSearch = params.toString();
      const cleanUrl = window.location.pathname + (nextSearch ? `?${nextSearch}` : '');
      window.history.replaceState({}, '', cleanUrl);
    }
  }

  async function saveWish({ from, text, type, charm, audioDataUrl, audioDurationSec }) {
    const optimistic = {
      id: 'local-' + Date.now(),
      from,
      text,
      type,
      charm,
      audioUrl: null,
      audioDataUrl: audioDataUrl || null,
      audioDurationSec: audioDurationSec || null,
      createdAt: new Date().toISOString(),
      isSeed: false,
      isFull: true,
      canListen: true,
      canUnlock: false,
      isOwn: true,
      canDelete: true
    };

    const endpoint = currentSpace.isDefault
      ? '/api/wishes'
      : `/api/spaces/${encodeURIComponent(currentSpace.id)}/wishes`;

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ from, text, type, charm, audioDataUrl, audioDurationSec })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.ok && data.wish) {
          if (data.viewer && typeof data.viewer === 'object') {
            viewerState = { ...viewerState, ...data.viewer };
          }
          wishes.push(data.wish);
          syncCanUnlockFlags();
          localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
          return data.wish;
        }
      }
    } catch {}

    wishes.push(optimistic);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    return optimistic;
  }

  async function deleteWishById(wishItem) {
    if (!wishItem || !wishItem.id) return false;
    const prevWishes = wishes.slice();
    wishes = wishes.filter((w) => w.id !== wishItem.id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    renderPile();
    if (inboxModal.classList.contains('open')) renderInbox();

    if (String(wishItem.id).startsWith('local-')) {
      return true;
    }

    try {
      const res = await fetch(
        `/api/spaces/${encodeURIComponent(currentSpace.id)}/wishes/${encodeURIComponent(wishItem.id)}`,
        {
          method: 'DELETE',
          headers: getAuthHeaders()
        }
      );
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.viewer && typeof data.viewer === 'object') {
          viewerState = { ...viewerState, ...data.viewer };
          syncCanUnlockFlags();
        }
        return true;
      }
    } catch {}

    // Roll back only if server explicitly refused
    wishes = prevWishes;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(wishes));
    renderPile();
    return false;
  }

  function isPointOverTrash(clientX, clientY) {
    if (!trashDropZone) return false;
    const r = trashDropZone.getBoundingClientRect();
    const pad = 36;
    return (
      clientX >= r.left - pad &&
      clientX <= r.right + pad &&
      clientY >= r.top - pad &&
      clientY <= r.bottom + pad
    );
  }

  let cryLineIdx = 0;
  const CRY_LINES = [
    '呜呜…把给我的祝福扔掉啦 🥺',
    '呜呜呜别扔嘛，重新录一句哄哄我 😭',
    '哇——祝福飞走啦，快再说一句补偿我 🥺'
  ];

  function triggerCryReaction() {
    if (!currentSpace.isDefault || !SPRITES.cry) return;
    clearTimeout(resetTimer);
    playChime([523, 466, 392, 349], 'sine');
    switchPose('cry');
    showBubble(CRY_LINES[cryLineIdx % CRY_LINES.length], 3400);
    cryLineIdx++;
    resetTimer = setTimeout(() => {
      switchPose('idle');
    }, 3400);
  }

  function attachDragToTrash(btn, item) {
    let startX = 0;
    let startY = 0;
    let dragging = false;
    let suppressClick = false;
    let ghostEl = null;
    let activePointerId = null;

    function cleanupDrag() {
      dragging = false;
      activePointerId = null;
      btn.classList.remove('is-dragging-origin');
      if (ghostEl && ghostEl.parentNode) ghostEl.parentNode.removeChild(ghostEl);
      ghostEl = null;
      if (trashDropZone) {
        trashDropZone.classList.remove('active', 'hot');
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    }

    function onMove(ev) {
      if (activePointerId !== null && ev.pointerId !== activePointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 10) return;
        dragging = true;
        suppressClick = true;
        btn.classList.add('is-dragging-origin');
        ghostEl = document.createElement('div');
        ghostEl.className = 'dragging-charm-ghost';
        const gImg = document.createElement('img');
        gImg.src = CHARMS[item.charm] || CHARMS.heart;
        gImg.alt = '';
        const gLbl = document.createElement('span');
        gLbl.textContent = item.from;
        ghostEl.appendChild(gImg);
        ghostEl.appendChild(gLbl);
        document.body.appendChild(ghostEl);
        if (trashDropZone) trashDropZone.classList.add('active');
      }
      ev.preventDefault();
      if (ghostEl) {
        ghostEl.style.left = `${ev.clientX}px`;
        ghostEl.style.top = `${ev.clientY}px`;
      }
      const over = isPointOverTrash(ev.clientX, ev.clientY);
      if (trashDropZone) trashDropZone.classList.toggle('hot', over);
      if (ghostEl) ghostEl.classList.toggle('over-trash', over);
    }

    function onUp(ev) {
      if (activePointerId !== null && ev.pointerId !== activePointerId) return;
      const wasDragging = dragging;
      const droppedOnTrash = wasDragging && isPointOverTrash(ev.clientX, ev.clientY);
      cleanupDrag();
      if (droppedOnTrash) {
        if (navigator.vibrate) {
          try { navigator.vibrate(18); } catch {}
        }
        if (currentSpace.isDefault && SPRITES.cry) {
          triggerCryReaction();
        } else {
          playChime([440, 330], 'sine');
        }
        deleteWishById(item);
      }
      if (wasDragging) {
        setTimeout(() => { suppressClick = false; }, 120);
      }
    }

    function onCancel() {
      cleanupDrag();
      setTimeout(() => { suppressClick = false; }, 120);
    }

    btn.addEventListener('pointerdown', (ev) => {
      if (ev.button !== undefined && ev.button !== 0) return;
      startX = ev.clientX;
      startY = ev.clientY;
      activePointerId = ev.pointerId;
      dragging = false;
      suppressClick = false;
      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
    });

    btn.addEventListener('click', (ev) => {
      if (suppressClick) {
        ev.preventDefault();
        ev.stopPropagation();
        return;
      }
      openDetailModal(item);
    });
  }

  // Render Naturally Piled Wishes
  function renderPile(options = {}) {
    const { hideLast = false, bounceLast = false } = options;
    wishCountEl.textContent = String(wishes.length);
    charmsBack.innerHTML = '';
    charmsFront.innerHTML = '';

    const visible = getVisiblePileWishes();
    const layout = computePileLayout(visible);
    layout.forEach(({ item, slot }, idx) => {
      const isLast = idx === layout.length - 1;
      if (hideLast && isLast) return;

      const canDrag = Boolean(item.canDelete || item.isOwn || viewerState.isOwner);
      const canOpen = Boolean(item.isFull || item.isOwn || viewerState.isOwner);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'charm-node'
        + (bounceLast && isLast ? ' land-bounce just-landed' : '')
        + (canDrag ? ' is-draggable' : '')
        + (!canOpen ? ' is-locked-charm' : '');
      btn.dataset.wishId = item.id;
      btn.style.left = `${slot.x}%`;
      btn.style.top = `${slot.y}%`;
      btn.style.zIndex = String(slot.z);
      btn.style.setProperty('--charm-size', `${slot.size}px`);
      btn.style.setProperty('--charm-rot', `${slot.rot}deg`);
      btn.setAttribute('aria-label', `来自 ${item.from} 的祝福`);

      const img = document.createElement('img');
      img.className = 'charm-img';
      img.src = CHARMS[item.charm] || CHARMS.heart;
      img.alt = '';
      img.draggable = false;

      const label = document.createElement('span');
      label.className = 'charm-sender';
      label.textContent = item.from;

      btn.appendChild(img);
      btn.appendChild(label);
      if (canDrag) {
        attachDragToTrash(btn, item);
      } else if (canOpen) {
        btn.addEventListener('click', () => openDetailModal(item));
      }

      const container = slot.layer === 'front' ? charmsFront : charmsBack;
      container.appendChild(btn);
    });
  }

  function jostleNearbyPile() {
    const nodes = pileArena.querySelectorAll('.charm-node');
    const count = nodes.length;
    for (let i = Math.max(0, count - 4); i < count - 1; i++) {
      const node = nodes[i];
      node.classList.remove('jostled');
      void node.offsetWidth;
      node.classList.add('jostled');
    }
  }

  /**
   * Drop from above onto character's head -> BONK & transform ->
   * bounce off head in a playful gravity arc -> scatter into pile!
   */
  async function fireBlessing({ from, text, audioDataUrl, audioDurationSec }) {
    const cleanFrom = (from || '').trim() || '好友';
    const cleanText = (text || '').trim() || '送来了一段 2027 语音祝福';
    const type = classifyBlessing(cleanText);
    const cfg = REACTIONS[type] || REACTIONS.party;

    const saved = await saveWish({
      from: cleanFrom,
      text: cleanText,
      type,
      charm: cfg.charm,
      audioDataUrl,
      audioDurationSec
    });

    renderPile({ hideLast: true });

    const layoutAfter = computePileLayout(getVisiblePileWishes());
    const matchedEntry = layoutAfter.find((entry) => entry.item.id === saved.id) || layoutAfter[layoutAfter.length - 1];
    const targetSlot = matchedEntry ? matchedEntry.slot : FRONT_OWN_SLOTS[0];

    const shellRect = appShell.getBoundingClientRect();
    const arenaRect = pileArena.getBoundingClientRect();
    const charRect = characterStage.getBoundingClientRect();

    const dropStartX = charRect.left + charRect.width / 2 - shellRect.left;
    const dropStartY = Math.max(24, charRect.top - shellRect.top - 132);

    const headX = dropStartX;
    const headY = charRect.top - shellRect.top + 38;

    const landX = arenaRect.left - shellRect.left + (arenaRect.width * targetSlot.x) / 100;
    const landY = arenaRect.top - shellRect.top + (arenaRect.height * targetSlot.y) / 100;

    const falling = document.createElement('img');
    falling.src = CHARMS[cfg.charm] || CHARMS.heart;
    falling.className = 'falling-charm';
    falling.style.left = `${dropStartX - 27}px`;
    falling.style.top = `${dropStartY - 27}px`;
    appShell.appendChild(falling);

    const dropDuration = 380;
    const dropStart = performance.now();

    function animateDrop(now) {
      const t = Math.min(1, (now - dropStart) / dropDuration);
      const easeIn = t * t;
      const curY = dropStartY + (headY - dropStartY) * easeIn;
      const scale = 0.88 + t * 0.34;
      falling.style.left = `${headX - 27}px`;
      falling.style.top = `${curY - 27}px`;
      falling.style.transform = `scale(${scale}) rotate(${t * 18}deg)`;

      if (t < 1) {
        requestAnimationFrame(animateDrop);
      } else {
        triggerReaction(type, cfg, saved);
        animateScatterBounce(falling, headX, headY, landX, landY, targetSlot.rot);
      }
    }
    requestAnimationFrame(animateDrop);
  }

  function animateScatterBounce(el, startX, startY, endX, endY, finalRot) {
    const bounceDuration = 620;
    const bounceStart = performance.now();
    const peakLift = 86;
    const spinDir = endX >= startX ? 1 : -1;

    function step(now) {
      const t = Math.min(1, (now - bounceStart) / bounceDuration);
      const x = startX + (endX - startX) * t;
      const linearY = startY + (endY - startY) * (t * t * 0.85 + t * 0.15);
      const arcOffset = -Math.sin(t * Math.PI) * peakLift;
      const y = linearY + arcOffset;
      const rot = spinDir * (18 + t * 240) + finalRot * t;
      const scale = 1.22 - t * 0.28;

      el.style.left = `${x - 27}px`;
      el.style.top = `${y - 27}px`;
      el.style.transform = `scale(${scale}) rotate(${rot}deg)`;

      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        el.remove();
        renderPile({ bounceLast: true });
        jostleNearbyPile();
      }
    }
    requestAnimationFrame(step);
  }

  function triggerReaction(type, cfg, wishObj) {
    clearTimeout(resetTimer);
    if (navigator.vibrate) {
      try { navigator.vibrate([18, 24, 20]); } catch {}
    }

    playChime(cfg.notes, type === 'rich' ? 'triangle' : 'sine');

    characterRig.className = 'character-rig state-bonk';
    magicBurstRing.classList.remove('burst');
    void magicBurstRing.offsetWidth;
    magicBurstRing.classList.add('burst');

    if (type === 'pretty') {
      makeupSweep.classList.remove('flash');
      void makeupSweep.offsetWidth;
      makeupSweep.classList.add('flash');
    }

    const shellRect = appShell.getBoundingClientRect();
    const charRect = characterStage.getBoundingClientRect();
    const cx = charRect.left + charRect.width / 2 - shellRect.left;
    const cy = charRect.top + charRect.height * 0.34 - shellRect.top;
    spawnBurst(cfg.particles, cx, cy, 28);

    setTimeout(() => {
      switchPose(type);
    }, 150);

    showBubble(cfg.reply(wishObj.from), 4500);

    resetTimer = setTimeout(() => {
      characterRig.className = 'character-rig state-bonk';
      setTimeout(() => {
        switchPose('idle');
      }, 140);
    }, 4600);
  }

  // Poke character directly
  let pokeCount = 0;

  function pokeCharacter() {
    const hostName = currentSpace.name || 'Baby 卡文';
    const pokeMessages = [
      '按住下面的圆按钮，对我说一句 2027 祝福呀～',
      '夸我变漂亮的话，我会闪一下变身给你看 ✨',
      '祝我 2027 暴富的话，我有隐藏小惊喜哦 🧧',
      `新的一年，也请多多夸夸 ${hostName} 呀 💗`
    ];
    playChime([523, 659], 'sine');
    characterRig.classList.remove('state-bonk');
    void characterRig.offsetWidth;
    characterRig.classList.add('state-bonk');

    const shellRect = appShell.getBoundingClientRect();
    const charRect = characterStage.getBoundingClientRect();
    spawnBurst(
      ['💗', '✨', '🌸'],
      charRect.left + charRect.width / 2 - shellRect.left,
      charRect.top + charRect.height * 0.4 - shellRect.top,
      10
    );

    showBubble(pokeMessages[pokeCount % pokeMessages.length], 3200);
    pokeCount++;
  }

  characterStage.addEventListener('click', pokeCharacter);
  characterStage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      pokeCharacter();
    }
  });

  // ===== Hold-to-Talk Voice Capture (Live Soft Transcript + Audio Record -> Clean Name Prompt) =====
  function stopMediaTracks() {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
      mediaStream = null;
    }
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  }

  function setLiveTranscript(text) {
    const clean = String(text || '').trim();
    if (!clean) {
      liveTranscript.textContent = '';
      liveTranscript.classList.remove('visible');
    } else {
      liveTranscript.textContent = `“${clean}”`;
      liveTranscript.classList.add('visible');
    }
  }

  let holdWarnTimer = null;
  let holdMaxTimer = null;
  let isSubmittingWish = false;
  let isGettingMic = false;
  let holdSessionId = 0;
  let holdStartY = 0;
  let holdPointerId = null;
  let isSlideCanceling = false;
  const MIN_HOLD_MS = 1000;

  function setSlideCancelUi(visible, hot) {
    if (holdDock) {
      holdDock.classList.toggle('is-holding', Boolean(visible));
      holdDock.classList.toggle('is-canceling', Boolean(visible && hot));
    }
    if (holdTopHint && visible && !hot) {
      holdTopHint.textContent = '松开 发送';
    }
    if (!slideCancelZone) return;
    slideCancelZone.classList.toggle('visible', Boolean(visible));
    slideCancelZone.classList.toggle('hot', Boolean(visible && hot));
    slideCancelZone.setAttribute('aria-hidden', visible ? 'false' : 'true');
    if (slideCancelText) {
      slideCancelText.textContent = hot ? '松开 取消录音' : '下滑取消';
    }
    holdOrbWrap.classList.toggle('canceling', Boolean(visible && hot));
    holdOrbBtn.classList.toggle('canceling', Boolean(visible && hot));
  }

  function isPointerInSlideCancel(clientX, clientY) {
    // Check if pointer moved into or below the crescent fan hugging the lower half of the red orb
    const orbRect = holdOrbBtn.getBoundingClientRect();
    const orbCx = orbRect.left + orbRect.width / 2;
    const orbCy = orbRect.top + orbRect.height / 2;
    const dx = clientX - orbCx;
    const dy = clientY - orbCy;
    const dist = Math.hypot(dx, dy);
    // Inside or past the crescent ring below the orb (y below orb center + 22px, outside orb radius)
    if (dy >= 24 && dist >= orbRect.width * 0.52) return true;
    if (clientY - holdStartY >= 46) return true;
    return false;
  }

  function onHoldPointerMove(ev) {
    if (!isHolding) return;
    if (holdPointerId !== null && ev.pointerId !== holdPointerId) return;
    ev.preventDefault();
    const nextCancel = isPointerInSlideCancel(ev.clientX, ev.clientY);
    if (nextCancel !== isSlideCanceling) {
      isSlideCanceling = nextCancel;
      setSlideCancelUi(true, isSlideCanceling);
      if (isSlideCanceling && navigator.vibrate) {
        try { navigator.vibrate(14); } catch {}
      }
    }
  }

  function abortHoldQuietly(bubbleMsg) {
    isHolding = false;
    isGettingMic = false;
    isSlideCanceling = false;
    holdPointerId = null;
    holdSessionId++;
    window.removeEventListener('pointermove', onHoldPointerMove);
    clearTimeout(holdWarnTimer);
    clearTimeout(holdMaxTimer);
    setSlideCancelUi(false, false);
    holdOrbWrap.classList.remove('holding');
    holdOrbBtn.classList.remove('holding');
    holdCaption.textContent = '按住说一句 2027 祝福';
    setLiveTranscript('');
    if (recognition) {
      try { recognition.stop(); } catch {}
      recognition = null;
    }
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      try { mediaRecorder.stop(); } catch {}
    }
    stopMediaTracks();
    mediaRecorder = null;
    audioChunks = [];
    recognizedText = '';
    resumeBgm('record');
    switchPose('idle');
    if (bubbleMsg) showBubble(bubbleMsg, 2600);
  }

  async function startHold(e) {
    e.preventDefault();
    if (isHolding) return;
    isHolding = true;
    isSlideCanceling = false;
    holdStartY = typeof e.clientY === 'number' ? e.clientY : 0;
    holdPointerId = e.pointerId !== undefined ? e.pointerId : null;
    const mySession = ++holdSessionId;
    suspendBgm('record');
    recognizedText = '';
    audioChunks = [];
    recordStartedAt = Date.now();
    window.addEventListener('pointermove', onHoldPointerMove, { passive: false });

    clearTimeout(holdWarnTimer);
    clearTimeout(holdMaxTimer);
    holdWarnTimer = setTimeout(() => {
      if (isHolding && holdSessionId === mySession && !isSlideCanceling && holdTopHint) {
        holdTopHint.textContent = '马上收尾啦，还剩 5 秒…';
      }
    }, 25000);
    holdMaxTimer = setTimeout(() => {
      if (isHolding && holdSessionId === mySession) endHold(null);
    }, 30000);

    holdOrbWrap.classList.add('holding');
    holdOrbBtn.classList.add('holding');
    setSlideCancelUi(true, false);
    setLiveTranscript('');

    clearTimeout(resetTimer);
    switchPose('listen');
    showBubble(`${currentSpace.name || 'Baby 卡文'} 正在竖起耳朵认真听哦～`, 6000);

    // 1. Live Speech Recognition
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRec) {
      try {
        recognition = new SpeechRec();
        recognition.lang = 'zh-CN';
        recognition.interimResults = true;
        recognition.continuous = true;
        recognition.onresult = (ev) => {
          let txt = '';
          for (let i = 0; i < ev.results.length; i++) {
            txt += ev.results[i][0].transcript;
          }
          recognizedText = txt.trim();
          if (isHolding && recognizedText) {
            setLiveTranscript(recognizedText);
          }
        };
        recognition.onerror = () => {};
        recognition.start();
      } catch {
        recognition = null;
      }
    }

    // 2. Record real voice quietly so host can listen in inbox later
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof MediaRecorder !== 'undefined') {
      isGettingMic = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        isGettingMic = false;
        // If user already released finger (e.g. to tap "Allow" on first-time mic popup), stop cleanly and don't record
        if (!isHolding || holdSessionId !== mySession) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStream = stream;
        const mimeOptions = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
        const supported = mimeOptions.find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
        mediaRecorder = supported ? new MediaRecorder(mediaStream, { mimeType: supported }) : new MediaRecorder(mediaStream);
        mediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
        };
        mediaRecorder.start();
      } catch {
        isGettingMic = false;
        mediaRecorder = null;
      }
    }
  }

  async function endHold(e) {
    if (!isHolding) return;
    if (e) e.preventDefault();
    window.removeEventListener('pointermove', onHoldPointerMove);

    const now = Date.now();
    const heldMs = now - recordStartedAt;

    // Slide-down-to-cancel: discard recording cleanly and let user re-record anytime
    if (isSlideCanceling) {
      abortHoldQuietly('');
      return;
    }

    // If first-time mic permission popup is currently open when touch ends/cancels, abort silently (never accidentally record)
    if (isGettingMic) {
      abortHoldQuietly('');
      return;
    }

    // On pointercancel: abort silently if < 1s; if user already held >= 1s, finish normally so their wish isn't lost
    if (e && e.type === 'pointercancel' && heldMs < MIN_HOLD_MS) {
      abortHoldQuietly('');
      return;
    }

    isHolding = false;
    isSlideCanceling = false;
    holdPointerId = null;
    holdSessionId++;
    clearTimeout(holdWarnTimer);
    clearTimeout(holdMaxTimer);

    const elapsedSec = Math.max(1, Math.min(30, Math.round(heldMs / 1000)));

    setSlideCancelUi(false, false);
    holdOrbWrap.classList.remove('holding');
    holdOrbBtn.classList.remove('holding');
    holdCaption.textContent = '按住说一句 2027 祝福';
    setLiveTranscript('');

    // Gracefully finalize speech recognition (wait up to 350ms so the last few spoken characters aren't cut off!)
    if (recognition) {
      const rec = recognition;
      recognition = null;
      await new Promise((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          resolve();
        };
        rec.onend = finish;
        setTimeout(finish, 350);
        try { rec.stop(); } catch { finish(); }
      });
    }

    let recordedBlob = null;
    if (mediaRecorder && mediaRecorder.state !== 'inactive') {
      recordedBlob = await new Promise((resolve) => {
        mediaRecorder.onstop = () => {
          const blob = audioChunks.length ? new Blob(audioChunks, { type: mediaRecorder.mimeType || 'audio/webm' }) : null;
          resolve(blob);
        };
        try { mediaRecorder.stop(); } catch { resolve(null); }
      });
    }
    stopMediaTracks();
    mediaRecorder = null;
    resumeBgm('record');

    switchPose('idle');

    // Strict >= 1 second hold guard (never submit accidental taps or < 1s touches)
    if (heldMs < MIN_HOLD_MS) {
      showBubble('按住至少 1 秒再松开说话哦～', 2200);
      return;
    }

    let audioDataUrl = null;
    if (recordedBlob && recordedBlob.size > 800) {
      audioDataUrl = await blobToDataUrl(recordedBlob);
    }

    const payload = {
      text: recognizedText || '送来了一句 2027 语音祝福',
      audioDataUrl,
      audioDurationSec: audioDataUrl ? elapsedSec : null
    };

    // Once a user has entered their name, lock it and fire directly without asking again
    const lockedName = (localStorage.getItem(SENDER_KEY) || '').trim();
    if (lockedName) {
      fireBlessing({
        from: lockedName,
        text: payload.text,
        audioDataUrl: payload.audioDataUrl,
        audioDurationSec: payload.audioDurationSec
      });
      return;
    }

    pendingWishPayload = payload;
    senderNameField.value = '';
    senderNameField.classList.remove('input-shake');
    openModal(nameModal);
    setTimeout(() => {
      senderNameField.focus();
    }, 100);
  }

  holdOrbBtn.addEventListener('pointerdown', startHold);
  window.addEventListener('pointerup', endHold);
  window.addEventListener('pointercancel', endHold);
  holdOrbBtn.addEventListener('contextmenu', (e) => e.preventDefault());

  function shakeInput(inputEl) {
    inputEl.classList.remove('input-shake');
    void inputEl.offsetWidth;
    inputEl.classList.add('input-shake');
    inputEl.focus();
  }

  // Submit Name-Only Modal (never injects placeholder text; anti-double-submit protected)
  async function confirmSendWithName() {
    if (isSubmittingWish) return;
    const name = senderNameField.value.trim();
    if (!name) {
      shakeInput(senderNameField);
      return;
    }
    isSubmittingWish = true;
    submitNameBtn.disabled = true;
    localStorage.setItem(SENDER_KEY, name);
    const payload = pendingWishPayload || { text: '2027 新年快乐！', audioDataUrl: null, audioDurationSec: null };
    pendingWishPayload = null;
    closeModal(nameModal);
    try {
      await fireBlessing({
        from: name,
        text: payload.text,
        audioDataUrl: payload.audioDataUrl,
        audioDurationSec: payload.audioDurationSec
      });
    } finally {
      isSubmittingWish = false;
      submitNameBtn.disabled = false;
    }
  }

  submitNameBtn.addEventListener('click', confirmSendWithName);
  senderNameField.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      confirmSendWithName();
    }
  });

  // ===== Modals =====
  function openModal(el) {
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
  }

  function closeModal(el) {
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    stopAudioPlayback();
  }

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.dataset.close);
      if (target) closeModal(target);
    });
  });

  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        if (backdrop === creatorModal && isCreatingSpace) return;
        closeModal(backdrop);
      }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop.open').forEach((m) => {
        if (m === creatorModal && isCreatingSpace) return;
        closeModal(m);
      });
    }
  });

  // Unified Audio Playback Controller (supports both /api/audio/... URLs and legacy data:audio/... URLs)
  function stopAudioPlayback() {
    if (activeAudioState) {
      const { audio, onStop } = activeAudioState;
      activeAudioState = null;
      try { audio.pause(); } catch {}
      try { audio.currentTime = 0; } catch {}
      if (typeof onStop === 'function') onStop();
    }
    resumeBgm('voice');
  }

  function getWishAudioSource(item) {
    if (!item || !item.isFull) return null;
    return item.audioUrl || item.audioDataUrl || null;
  }

  function buildAuthorizedAudioUrl(src) {
    if (!src) return null;
    if (src.startsWith('data:') || src.startsWith('blob:')) return src;
    const params = new URLSearchParams();
    const ownerTok = getStoredOwnerToken();
    if (ownerTok) params.set('owner', ownerTok);
    if (visitorId) params.set('vid', visitorId);
    const qs = params.toString();
    if (!qs) return src;
    return src + (src.includes('?') ? '&' : '?') + qs;
  }

  function playDetailAudio(src, btnEl, defaultText) {
    if (!src) return;
    const isSame = activeAudioState && activeAudioState.btnEl === btnEl;
    stopAudioPlayback();
    if (isSame) return;

    const playableUrl = buildAuthorizedAudioUrl(src);
    if (!playableUrl) return;

    const audio = new Audio();
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.preload = 'auto';
    audio.src = playableUrl;
    suspendBgm('voice');
    btnEl.textContent = '⏸ 停止播放';
    const reset = () => {
      btnEl.textContent = defaultText;
      resumeBgm('voice');
    };
    const stateObj = { audio, btnEl, onStop: reset };
    activeAudioState = stateObj;
    audio.onended = () => {
      if (activeAudioState === stateObj) activeAudioState = null;
      reset();
    };
    audio.onerror = () => {
      if (activeAudioState === stateObj) activeAudioState = null;
      reset();
    };

    // Call play() SYNCHRONOUSLY inside tap gesture so iOS Safari/WeChat never blocks playback
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (activeAudioState === stateObj) activeAudioState = null;
        reset();
      });
    }
  }

  function toggleVoiceBarPlayback(src, barEl, iconEl, progressEl, labelEl, knownSec) {
    if (!src) return;
    const isSame = activeAudioState && activeAudioState.barEl === barEl;
    stopAudioPlayback();
    if (isSame) return;

    const playableUrl = buildAuthorizedAudioUrl(src);
    if (!playableUrl) return;

    const audio = new Audio();
    audio.playsInline = true;
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.preload = 'auto';
    audio.src = playableUrl;
    suspendBgm('voice');
    let durSec = knownSec || null;
    const formatDur = (sec) => (sec ? `语音 ${sec}"` : '语音');

    const reset = () => {
      barEl.classList.remove('playing');
      iconEl.textContent = '▶';
      progressEl.style.width = '0%';
      labelEl.textContent = formatDur(durSec);
      resumeBgm('voice');
    };

    barEl.classList.add('playing');
    iconEl.textContent = '⏸';
    const stateObj = { audio, barEl, onStop: reset };
    activeAudioState = stateObj;

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        durSec = Math.max(1, Math.round(audio.duration));
        labelEl.textContent = formatDur(durSec);
      }
    });

    audio.addEventListener('timeupdate', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        const pct = Math.min(100, (audio.currentTime / audio.duration) * 100);
        progressEl.style.width = `${pct}%`;
      }
    });

    audio.onended = () => {
      if (activeAudioState === stateObj) activeAudioState = null;
      reset();
    };
    audio.onerror = () => {
      if (activeAudioState === stateObj) activeAudioState = null;
      reset();
    };

    // Call play() SYNCHRONOUSLY inside tap gesture so iOS Safari/WeChat never blocks playback
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        if (activeAudioState === stateObj) activeAudioState = null;
        reset();
      });
    }
  }

  // Detail Modal (auto-unlocks up to 2 wishes smoothly if eligible; zero lock icons or nagging copy)
  let currentDetailAudio = null;
  let currentDetailWishId = null;

  function openDetailModal(item) {
    const latest = wishes.find((w) => w.id === item.id) || item;
    if (!latest.isFull && !latest.isOwn && !viewerState.isOwner) return;
    currentDetailWishId = latest.id;
    detailCharmImg.src = CHARMS[latest.charm] || CHARMS.heart;
    detailFrom.textContent = `来自 ${latest.from}`;
    detailText.textContent = latest.text;
    currentDetailAudio = latest.isFull ? getWishAudioSource(latest) : null;
    detailAudioWrap.hidden = !currentDetailAudio;
    detailPlayBtn.textContent = '▶ 播放语音祝福';
    detailTime.textContent = formatTime(latest.createdAt);
    playChime([523, 659], 'sine');
    openModal(detailModal);

    if (!latest.isFull && latest.canUnlock) {
      unlockWishOnServer(latest).then((unlocked) => {
        if (!unlocked || !unlocked.isFull) return;
        if (detailModal.classList.contains('open') && currentDetailWishId === unlocked.id) {
          detailText.textContent = unlocked.text;
          currentDetailAudio = getWishAudioSource(unlocked);
          detailAudioWrap.hidden = !currentDetailAudio;
        }
        if (inboxModal.classList.contains('open') && !activeAudioState) {
          renderInbox();
        }
      });
    }
  }

  detailPlayBtn.addEventListener('click', () => {
    playDetailAudio(currentDetailAudio, detailPlayBtn, '▶ 播放语音祝福');
  });

  function formatTime(iso) {
    try {
      const d = new Date(iso);
      const m = d.getMonth() + 1;
      const day = d.getDate();
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${m}月${day}日 ${hh}:${mm}`;
    } catch {
      return '2027 新年';
    }
  }

  function createInboxTextChip(item) {
    const canOpen = Boolean(item.isFull || item.isOwn || viewerState.isOwner);
    if (!canOpen) {
      const staticChip = document.createElement('div');
      staticChip.className = 'inbox-text-chip is-static';
      staticChip.textContent = item.text || '送来了一句 2027 语音祝福';
      return staticChip;
    }
    const textChip = document.createElement('button');
    textChip.type = 'button';
    textChip.className = 'inbox-text-chip';
    textChip.textContent = item.text || '文字祝福';
    textChip.addEventListener('click', () => {
      closeModal(inboxModal);
      openDetailModal(item);
    });
    return textChip;
  }

  function refreshLockedInboxRows(excludeWishId) {
    if (viewerState.isOwner || (viewerState.hasSent && viewerState.remainingUnlocks > 0)) return;
    const lockedBars = inboxList.querySelectorAll('.inbox-item[data-locked-audio="1"]');
    lockedBars.forEach((row) => {
      const wid = row.dataset.wishId;
      if (!wid || wid === excludeWishId) return;
      const w = wishes.find((item) => item.id === wid);
      if (!w || w.isFull) return;
      const existingBar = row.querySelector('.inbox-voice-bar');
      if (existingBar) {
        row.dataset.lockedAudio = '0';
        existingBar.replaceWith(createInboxTextChip(w));
      }
    });
  }

  // ===== Ultra-Minimal Blessing Inbox (Progressive Batched Rendering: handles 500+ wishes smoothly) =====
  const INBOX_BATCH_SIZE = 20;
  let inboxOrdered = [];
  let inboxRenderedCount = 0;

  function buildInboxRow(item) {
    const row = document.createElement('div');
    row.className = 'inbox-item';
    row.dataset.wishId = item.id;

    // Element 1 & 3: Sender name + Timestamp
    const top = document.createElement('div');
    top.className = 'inbox-item-top';

    const fromEl = document.createElement('span');
    fromEl.className = 'inbox-item-from';
    fromEl.textContent = item.from;

    const timeEl = document.createElement('span');
    timeEl.className = 'inbox-item-time';
    timeEl.textContent = formatTime(item.createdAt);

    top.appendChild(fromEl);
    top.appendChild(timeEl);
    row.appendChild(top);

    // Element 2: Voice playback bar OR subtle compact text chip (zero lock icons / nagging copy)
    const fullAudioSrc = item.isFull ? getWishAudioSource(item) : null;
    const canUnlockAudio = !item.isFull && item.canUnlock && item.hasAudio;

    if (fullAudioSrc || canUnlockAudio) {
      if (canUnlockAudio) {
        row.dataset.lockedAudio = '1';
      }
      const bar = document.createElement('button');
      bar.type = 'button';
      bar.className = 'inbox-voice-bar';
      bar.setAttribute('aria-label', `播放 ${item.from} 的语音祝福`);

      const progressBg = document.createElement('span');
      progressBg.className = 'voice-progress-bg';

      const icon = document.createElement('span');
      icon.className = 'voice-play-icon';
      icon.textContent = '▶';

      const bars = document.createElement('span');
      bars.className = 'voice-bars';
      bars.setAttribute('aria-hidden', 'true');
      for (let b = 0; b < 8; b++) {
        bars.appendChild(document.createElement('span'));
      }

      const label = document.createElement('span');
      label.className = 'voice-label';
      const durSec = item.audioDurationSec ? Math.max(1, Math.round(item.audioDurationSec)) : null;
      label.textContent = durSec ? `语音 ${durSec}"` : '语音';

      bar.appendChild(progressBg);
      bar.appendChild(icon);
      bar.appendChild(bars);
      bar.appendChild(label);

      let unlocking = false;
      bar.addEventListener('click', async () => {
        const latest = wishes.find((w) => w.id === item.id) || item;
        if (latest.isFull) {
          const src = getWishAudioSource(latest);
          if (src) toggleVoiceBarPlayback(src, bar, icon, progressBg, label, durSec);
          return;
        }
        if (unlocking) return;
        unlocking = true;
        const unlocked = await unlockWishOnServer(latest);
        unlocking = false;
        if (unlocked && unlocked.isFull) {
          row.dataset.lockedAudio = '0';
          const src = getWishAudioSource(unlocked);
          if (src) {
            toggleVoiceBarPlayback(src, bar, icon, progressBg, label, durSec);
          }
          refreshLockedInboxRows(unlocked.id);
        } else {
          refreshLockedInboxRows(null);
        }
      });
      row.appendChild(bar);
    } else {
      row.appendChild(createInboxTextChip(item));
    }

    return row;
  }

  function appendNextInboxBatch() {
    if (inboxRenderedCount >= inboxOrdered.length) return;
    const end = Math.min(inboxOrdered.length, inboxRenderedCount + INBOX_BATCH_SIZE);
    const frag = document.createDocumentFragment();
    for (let i = inboxRenderedCount; i < end; i++) {
      frag.appendChild(buildInboxRow(inboxOrdered[i]));
    }
    inboxList.appendChild(frag);
    inboxRenderedCount = end;
  }

  inboxList.addEventListener('scroll', () => {
    if (inboxRenderedCount >= inboxOrdered.length) return;
    if (inboxList.scrollTop + inboxList.clientHeight >= inboxList.scrollHeight - 120) {
      appendNextInboxBatch();
    }
  });

  function renderInbox() {
    inboxTotalLabel.textContent = `共 ${wishes.length} 份`;
    inboxList.innerHTML = '';
    inboxList.scrollTop = 0;
    if (wishes.length === 0) {
      inboxOrdered = [];
      inboxRenderedCount = 0;
      const empty = document.createElement('p');
      empty.className = 'modal-desc';
      empty.style.textAlign = 'center';
      empty.style.padding = '28px 0';
      empty.textContent = '还没有收到祝福，分享你的二维码给朋友们吧～';
      inboxList.appendChild(empty);
      return;
    }

    inboxOrdered = [...wishes].reverse();
    inboxRenderedCount = 0;
    appendNextInboxBatch();
  }

  function openInbox() {
    renderInbox();
    openModal(inboxModal);
  }

  counterTrigger.addEventListener('click', openInbox);
  openInboxBtn.addEventListener('click', openInbox);

  // Main subtle footer "分享给朋友" opens the 1:1 QR poster modal
  function getCurrentSpaceShareUrl() {
    if (currentSpace.isDefault) {
      return `${window.location.origin}/`;
    }
    return `${window.location.origin}/s/${encodeURIComponent(currentSpace.id)}`;
  }

  openShareBtn.addEventListener('click', async () => {
    const shareUrl = getCurrentSpaceShareUrl();
    openModal(posterModal);
    await renderMomentsPoster(shareUrl, {
      canvas: posterCanvas,
      title: currentSpace.isDefault ? '给Baby卡文投喂语音祝福' : `给${currentSpace.name}投喂语音祝福`,
      characterSrc: currentSpace.posterSprite || SPRITES.party || SPRITES.idle
    });
  });

  // ===== Minimal High-Res Moments Poster Renderer (QR Dead Center) =====
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  async function renderMomentsPoster(targetUrl, options = {}) {
    const canvas = options.canvas || posterCanvas;
    const titleText = options.title || (currentSpace.isDefault ? '给Baby卡文投喂语音祝福' : `给${currentSpace.name}投喂语音祝福`);
    const characterSrc = options.characterSrc || currentSpace.posterSprite || SPRITES.party || SPRITES.idle;

    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 1. Warm Festive 1:1 Square Background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#FFFDF9');
    bgGrad.addColorStop(0.5, '#FFF3E7');
    bgGrad.addColorStop(1, '#FFE6D8');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    const glow = ctx.createRadialGradient(W / 2, H * 0.48, 50, W / 2, H * 0.48, 490);
    glow.addColorStop(0, 'rgba(255, 160, 148, 0.24)');
    glow.addColorStop(0.55, 'rgba(255, 208, 152, 0.13)');
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = 'rgba(217, 161, 74, 0.5)';
    [
      [112, 138, 24], [968, 152, 22], [116, 610, 20], [962, 595, 22]
    ].forEach(([sx, sy, sz]) => {
      ctx.font = `${sz}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('✦', sx, sy);
    });

    // 2. Full, crisp Top Title
    ctx.textAlign = 'center';
    ctx.fillStyle = '#D9A14A';
    ctx.font = '700 25px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('2027 · NEW YEAR', W / 2, 74);

    ctx.fillStyle = '#4A2722';
    const titleSize = titleText.length > 14 ? 54 : 62;
    ctx.font = `800 ${titleSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", sans-serif`;
    ctx.fillText(titleText, W / 2, 148);

    // 3. Load 3D figurine + festive charms
    const [babyImg, redPacketImg, heartImg, envImg] = await Promise.all([
      loadImage(characterSrc).catch(() => loadImage('/assets/baby_party.png')),
      loadImage('/assets/charm_redpacket.png'),
      loadImage('/assets/charm_heart.png'),
      loadImage('/assets/charm_envelope.png')
    ]);

    ctx.save();
    ctx.translate(168, 344);
    ctx.rotate(-0.18);
    ctx.drawImage(redPacketImg, -76, -76, 152, 152);
    ctx.restore();

    ctx.save();
    ctx.translate(912, 336);
    ctx.rotate(0.16);
    ctx.drawImage(heartImg, -78, -78, 156, 156);
    ctx.restore();

    ctx.save();
    ctx.translate(888, 868);
    ctx.rotate(-0.12);
    ctx.drawImage(envImg, -68, -68, 136, 136);
    ctx.restore();

    // Generous 3D Figurine right above the dead-center QR card
    const maxCharW = 352;
    const maxCharH = 358;
    const charScale = Math.min(maxCharW / babyImg.width, maxCharH / babyImg.height);
    const charW = Math.round(babyImg.width * charScale);
    const charH = Math.round(babyImg.height * charScale);
    ctx.drawImage(babyImg, (W - charW) / 2, 174 + Math.max(0, (maxCharH - charH) / 2), charW, charH);

    // 4. Full, prominent Dead-Center QR Code Card
    const cardSize = 408;
    const cardX = (W - cardSize) / 2;
    const cardY = 532;

    ctx.save();
    ctx.shadowColor = 'rgba(168, 76, 62, 0.17)';
    ctx.shadowBlur = 38;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, cardX, cardY, cardSize, cardSize, 40);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(232, 178, 158, 0.45)';
    ctx.lineWidth = 3;
    drawRoundedRect(ctx, cardX + 1.5, cardY + 1.5, cardSize - 3, cardSize - 3, 38);
    ctx.stroke();

    const urlStr = (targetUrl || window.location.href).trim() || `${window.location.origin}/`;
    const qr = window.qrcode(0, 'H');
    qr.addData(urlStr);
    qr.make();
    const count = qr.getModuleCount();
    const qrDrawSize = 324;
    const qrStartX = cardX + (cardSize - qrDrawSize) / 2;
    const qrStartY = cardY + (cardSize - qrDrawSize) / 2;
    const cell = qrDrawSize / count;

    ctx.fillStyle = '#4A2722';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          const x = qrStartX + c * cell;
          const y = qrStartY + r * cell;
          drawRoundedRect(ctx, x + 0.4, y + 0.4, cell - 0.5, cell - 0.5, cell * 0.24);
          ctx.fill();
        }
      }
    }

    const badgeSize = 72;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, W / 2 - badgeSize / 2, cardY + cardSize / 2 - badgeSize / 2, badgeSize, badgeSize, 18);
    ctx.fill();
    ctx.drawImage(heartImg, W / 2 - 27, cardY + cardSize / 2 - 27, 54, 54);

    // 5. Single clean bottom prompt (NO extra filler subtitle!)
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5B322C';
    ctx.font = '700 36px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
    ctx.fillText('长按扫码 · 说一句 2027 祝福', W / 2, 1014);
  }

  function openWxShareGuide() {
    if (!wxShareGuide) return;
    wxShareGuide.classList.add('open');
    wxShareGuide.setAttribute('aria-hidden', 'false');
  }

  function closeWxShareGuide() {
    if (!wxShareGuide) return;
    wxShareGuide.classList.remove('open');
    wxShareGuide.setAttribute('aria-hidden', 'true');
  }

  if (wxShareGuide) {
    wxShareGuide.addEventListener('click', closeWxShareGuide);
  }

  if (shareMomentsBtn) {
    shareMomentsBtn.addEventListener('click', async () => {
      const url = getCurrentSpaceShareUrl();
      const title = currentSpace.isDefault ? '给Baby卡文投喂语音祝福' : `给${currentSpace.name}投喂语音祝福`;
      const text = `长按说一句 2027 新年祝福，投喂给可爱的 ${currentSpace.name || 'Baby 卡文'}`;
      const isWeChat = /MicroMessenger/i.test(navigator.userAgent || '');

      if (isWeChat) {
        closeModal(posterModal);
        openWxShareGuide();
        return;
      }

      if (navigator.share) {
        try {
          await navigator.share({ title, text, url });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }

      try {
        await copyText(url);
        shareMomentsBtn.textContent = '已复制链接，去微信粘贴发朋友圈 ✓';
        setTimeout(() => {
          shareMomentsBtn.textContent = '转发到朋友圈';
        }, 2200);
      } catch {}
    });
  }

  copyPosterUrlBtn.addEventListener('click', async () => {
    const url = getCurrentSpaceShareUrl();
    try {
      await copyText(url);
      copyPosterUrlBtn.textContent = '已复制 ✓';
      setTimeout(() => {
        copyPosterUrlBtn.textContent = '复制链接';
      }, 1800);
    } catch {}
  });

  downloadPosterBtn.addEventListener('click', () => {
    const a = document.createElement('a');
    const safeName = (currentSpace.name || 'Baby卡文').replace(/\s+/g, '');
    a.download = `给${safeName}的2027祝福-二维码海报.png`;
    a.href = posterCanvas.toDataURL('image/png');
    a.click();
  });

  // ===== Multi-User Creator Modal ("做个同款", <= 6s Playful Morph, Zero-Fail) =====
  function resetCreatorModal() {
    createdSpaceResult = null;
    isCreatingSpace = false;
    creatorStepForm.hidden = false;
    creatorStepMorph.hidden = true;
    creatorStepResult.hidden = true;
    creatorError.hidden = true;
    creatorError.textContent = '';
    creatorSubmitBtn.disabled = false;
    creatorCopyBtn.textContent = '复制链接';
    morphAvatarShell.className = 'morph-avatar-shell';
    morphProgressFill.style.width = '0%';
    morphPercentText.textContent = '0%';
  }

  function showCreatorError(msg) {
    creatorError.textContent = msg;
    creatorError.hidden = false;
  }

  function resizeImageFileToDataUrl(file, maxDim = 640) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('读取图片失败，请重新选择'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('不支持的图片格式，请选择 JPG 或 PNG 照片'));
        img.onload = () => {
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL('image/jpeg', 0.86));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function sleep(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  async function runFastRevealAnimation(previewSrc, spacePromise) {
    morphSourceImg.src = previewSrc;
    morphResultImg.src = previewSrc;
    morphAvatarShell.className = 'morph-avatar-shell morphing';
    mmCute.textContent = '99%';
    mmWarm.textContent = '98%';
    mmStyle.textContent = '定制中';
    morphProgressFill.style.width = '28%';
    morphPercentText.textContent = '28%';
    morphStageText.textContent = '正在准备你的专属 3D 小人与 4 套动作…';

    const [data] = await Promise.all([spacePromise, sleep(650)]);
    const finalSrc = data.posterSprite || (data.sprites && data.sprites.idle) || previewSrc;
    morphResultImg.src = finalSrc;
    mmStyle.textContent = (data.analysis && data.analysis.styleTag) || '已就绪';
    morphAvatarShell.classList.remove('morphing');
    morphAvatarShell.classList.add('revealed');
    morphProgressFill.style.width = '100%';
    morphPercentText.textContent = '100%';
    morphStageText.textContent = '专属 2027 祝福小人已就绪 ✨';
    playChime([523, 659, 784, 1046], 'sine');
    await sleep(600);
    return data;
  }

  openCreatorBtn.addEventListener('click', async () => {
    resetCreatorModal();
    openModal(creatorModal);
    await ensurePresetCatalogLoaded();
    renderHairCatTabs();
    renderPickerGrid();
  });

  creatorSubmitBtn.addEventListener('click', async () => {
    if (isCreatingSpace) return;
    creatorError.hidden = true;

    const name = creatorNameInput.value.trim();
    if (!selectedPresetId) {
      showCreatorError('请先挑一个喜欢的 3D 形象');
      return;
    }
    if (!name) {
      shakeInput(creatorNameInput);
      showCreatorError('请填写你的名字');
      return;
    }

    const pickedItem = presetCatalogCache.find((p) => p.id === selectedPresetId);
    const previewSrc = (pickedItem && pickedItem.webp) || '/assets/presets/girl_bob.webp';

    isCreatingSpace = true;
    creatorSubmitBtn.disabled = true;
    creatorStepForm.hidden = true;
    creatorStepMorph.hidden = false;

    const createSpaceRequest = (async () => {
      let lastErr = null;
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          const res = await fetch('/api/spaces', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name,
              presetId: selectedPresetId,
              hairColorHex: selectedHairHex
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.ok) return data;
          lastErr = new Error(data.error || '生成失败');
        } catch (err) {
          lastErr = err;
        }
        await sleep(250);
      }
      throw lastErr || new Error('网络开小差了，请重试');
    })();

    try {
      const data = await runFastRevealAnimation(previewSrc, createSpaceRequest);
      createdSpaceResult = data;
      try {
        localStorage.setItem(`blessing_2027_owner_${data.spaceId}`, data.ownerToken || '');
      } catch {}

      const shareUrl = `${window.location.origin}/s/${encodeURIComponent(data.spaceId)}`;
      await renderMomentsPoster(shareUrl, {
        canvas: creatorPosterCanvas,
        title: `给${data.name}投喂语音祝福`,
        characterSrc: data.posterSprite || (data.sprites && data.sprites.idle)
      });

      creatorStepMorph.hidden = true;
      creatorStepResult.hidden = false;
    } catch (err) {
      creatorStepMorph.hidden = true;
      creatorStepForm.hidden = false;
      creatorSubmitBtn.disabled = false;
      showCreatorError(err.message || '网络有点慢，请再点一次');
    } finally {
      isCreatingSpace = false;
    }
  });

  creatorNameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      creatorSubmitBtn.click();
    }
  });

  creatorDownloadBtn.addEventListener('click', () => {
    if (!createdSpaceResult) return;
    const a = document.createElement('a');
    const safeName = (createdSpaceResult.name || '我的').replace(/\s+/g, '');
    a.download = `给${safeName}的2027祝福-二维码海报.png`;
    a.href = creatorPosterCanvas.toDataURL('image/png');
    a.click();
  });

  async function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }

  creatorCopyBtn.addEventListener('click', async () => {
    if (!createdSpaceResult) return;
    const url = `${window.location.origin}/s/${encodeURIComponent(createdSpaceResult.spaceId)}`;
    try {
      await copyText(url);
      creatorCopyBtn.textContent = '已复制 ✓';
      setTimeout(() => {
        creatorCopyBtn.textContent = '复制链接';
      }, 2200);
    } catch {
      creatorCopyBtn.textContent = '请手动复制';
    }
  });

  creatorEnterBtn.addEventListener('click', () => {
    if (!createdSpaceResult) return;
    window.location.href = `/s/${encodeURIComponent(createdSpaceResult.spaceId)}`;
  });

  // Expose helper for automated testing
  window.__BABY_CARMEN__ = {
    fireBlessing,
    classifyBlessing,
    renderMomentsPoster,
    switchPose,
    getWishes: () => wishes,
    getSpace: () => currentSpace
  };

  // Init
  loadSpaceAndWishes();
})();
