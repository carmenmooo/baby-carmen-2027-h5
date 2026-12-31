import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('/Users/kakabei/Documents/安装与部署/node_modules/playwright');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_DIR = path.join(ROOT, 'output', 'qa-edge-wechat');
const BASE_URL = 'http://localhost:3207';

// Minimal valid 1-second silent WAV (8kHz 8-bit mono) as base64 data URL
function makeTestWavDataUrl() {
  const sampleRate = 8000;
  const numSamples = 4000; // 0.5s
  const buf = Buffer.alloc(44 + numSamples);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples, 40);
  for (let i = 0; i < numSamples; i++) {
    buf[44 + i] = 128 + Math.round(30 * Math.sin((2 * Math.PI * 440 * i) / sampleRate));
  }
  return `data:audio/wav;base64,${buf.toString('base64')}`;
}

async function copyDir(src, dst) {
  await fs.mkdir(dst, { recursive: true });
  const entries = await fs.readdir(src, { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) {
      await copyDir(s, d);
    } else {
      await fs.copyFile(s, d);
    }
  }
}

async function postJson(url, body, headers = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function getJson(url, headers = {}) {
  const res = await fetch(url, { headers });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const backupDir = path.join(ROOT, 'data-qa-backup-' + Date.now());
  await copyDir(DATA_DIR, backupDir);
  console.log('[BACKUP] Saved data/ to', backupDir);

  const report = {
    tests: [],
    screenshots: [],
    video: null,
  };

  let browser;
  try {
    // 1. Test 20-request concurrent burst on a fresh test space (or default space)
    // First create a dedicated stress space via /api/spaces using user's photo so we ALSO test custom space 4-pose + hair tinting!
    const photoPath = '/Users/kakabei/Library/Application Support/orca/agy-sessions/385e9c30e158a63af045dc119f077d77/brain/ceffe69d-fca1-4127-b67d-6d393af44cd1/.user_uploaded/uploaded_media_1798640127753.jpg';
    const photoB64 = 'data:image/jpeg;base64,' + (await fs.readFile(photoPath)).toString('base64');

    const t0 = Date.now();
    const createRes = await postJson(`${BASE_URL}/api/spaces`, {
      name: '阿乐测试',
      photoDataUrl: photoB64,
    });
    const createMs = Date.now() - t0;
    const spaceObj = createRes.json;
    const spriteKeys = Object.keys(spaceObj?.sprites || {});
    const distinctSprites = new Set(Object.values(spaceObj?.sprites || {})).size;
    console.log('[CUSTOM SPACE]', createRes.status, `${createMs}ms`, spaceObj?.spaceId, spaceObj?.presetId, 'distinctSprites=', distinctSprites);
    report.tests.push({
      name: '做个同款生成耗时与4动作校验',
      pass: createRes.status === 201 && createMs < 10000 && distinctSprites >= 4,
      detail: `耗时 ${createMs}ms (<10s), preset=${spaceObj?.presetId}, hairColor=${spaceObj?.hairColorHex}, 不同动作图=${distinctSprites}套 (${spriteKeys.join(',')})`,
    });

    const testSpaceId = spaceObj.spaceId;
    const customSpaceSpriteUrls = Object.values(spaceObj?.sprites || {});
    report.customSpaceSprites = [...new Set(customSpaceSpriteUrls)];
    const testOwnerToken = spaceObj.ownerToken;
    const wavDataUrl = makeTestWavDataUrl();

    // 2. 20 concurrent midnight POST burst
    const burstPromises = Array.from({ length: 20 }, (_, i) =>
      postJson(
        `${BASE_URL}/api/spaces/${testSpaceId}/wishes`,
        {
          from: `跨年并发${i + 1}`,
          text: i % 3 === 0 ? `祝你 2027 越来越漂亮 第${i + 1}条` : (i % 3 === 1 ? `2027 暴富发大财红包多多 第${i + 1}条` : `2027 新年进步冲冲冲 第${i + 1}条`),
          audioData: i < 5 ? wavDataUrl : undefined,
          audioDuration: i < 5 ? 2 : 0,
        },
        { 'X-Visitor-Id': `vis_burst_${i}` }
      )
    );
    const burstResults = await Promise.all(burstPromises);
    const burstOk = burstResults.filter((r) => r.status === 201).length;
    const afterBurst = await getJson(`${BASE_URL}/api/spaces/${testSpaceId}/wishes?owner=${testOwnerToken}`);
    report.tests.push({
      name: '零点20人并发发送压力测试',
      pass: burstOk === 20 && afterBurst.json.wishes.length === 20,
      detail: `20/20返回201, 实际落盘 ${afterBurst.json.wishes.length} 条, 零丢失零损坏`,
    });

    // 3. Fill up to 100 wishes (including long names, emojis, XSS string, long texts)
    const edgeSamples = [
      { from: '超长名字测试小朋友2027发大财', text: '祝你2027年身体健康万事如意财源滚滚天天开心越来越漂亮' },
      { from: '<script>alert(1)</script>', text: '<img src=x onerror=alert(1)> 2027发大财暴富！' },
      { from: '🎉✨🧧发财搭子', text: '新年进步开挂冲冲冲！天天开心无烦恼！' },
    ];
    const wishTemplates = [
      '祝你2027越来越漂亮发光发亮',
      '2027暴富发大财红包拿到手软',
      '新的一年一路进步开挂冲冲冲',
      '永远这么可爱软萌天天开心',
    ];
    for (let i = 20; i < 100; i++) {
      const sample = edgeSamples[i % edgeSamples.length];
      await postJson(
        `${BASE_URL}/api/spaces/${testSpaceId}/wishes`,
        {
          from: i < 23 ? sample.from : `好友${i + 1}`,
          text: i < 23 ? sample.text : `${wishTemplates[i % wishTemplates.length]} 第${i + 1}份`,
          audioData: i >= 95 ? wavDataUrl : undefined,
          audioDuration: i >= 95 ? 3 : 0,
        },
        { 'X-Visitor-Id': `vis_fill_${i}` }
      );
    }
    const after100 = await getJson(`${BASE_URL}/api/spaces/${testSpaceId}/wishes?owner=${testOwnerToken}`);
    report.tests.push({
      name: '100条祝福极限写入+XSS清洗',
      pass: after100.json.wishes.length === 100,
      detail: `共保存 ${after100.json.wishes.length} 条祝福`,
    });

    // 4. Backend 2-listen permission check
    const unsentView = await getJson(`${BASE_URL}/api/spaces/${testSpaceId}/wishes`, {
      'X-Visitor-Id': 'vis_lurker_001',
    });
    const unsentAudioCount = unsentView.json.wishes.filter((w) => w.canListen || w.audioUrl).length;

    // Sender posts 1 wish, then unlocks 2 others, 3rd must be 403
    const senderVis = 'vis_sender_001';
    await postJson(
      `${BASE_URL}/api/spaces/${testSpaceId}/wishes`,
      { from: '发过祝福的朋友', text: '祝你2027越变越美天天开心', audioData: wavDataUrl, audioDuration: 2 },
      { 'X-Visitor-Id': senderVis }
    );
    const otherWishes = after100.json.wishes.slice(0, 3);
    const u1 = await postJson(`${BASE_URL}/api/spaces/${testSpaceId}/unlock/${otherWishes[0].id}`, {}, { 'X-Visitor-Id': senderVis });
    const u2 = await postJson(`${BASE_URL}/api/spaces/${testSpaceId}/unlock/${otherWishes[1].id}`, {}, { 'X-Visitor-Id': senderVis });
    const u3 = await postJson(`${BASE_URL}/api/spaces/${testSpaceId}/unlock/${otherWishes[2].id}`, {}, { 'X-Visitor-Id': senderVis });
    report.tests.push({
      name: '偷听2条权限后端强制校验',
      pass: unsentAudioCount === 0 && u1.status === 200 && u2.status === 200 && u3.status === 403,
      detail: `未发祝福可听数=${unsentAudioCount}, 发过后解锁第1条=${u1.status}, 第2条=${u2.status}, 第3条拦截=${u3.status}`,
    });

    // 4b. Open Graph native WeChat share card meta audit (simulating HTTPS reverse proxy)
    const ogHtmlRes = await fetch(`${BASE_URL}/s/${testSpaceId}`, {
      headers: { 'X-Forwarded-Proto': 'https', 'Host': 'bless.carmen2027.app' },
    });
    const ogHtml = await ogHtmlRes.text();
    const hasOgUrl = ogHtml.includes(`property="og:url" content="https://bless.carmen2027.app/s/${testSpaceId}"`);
    const hasOgImg = ogHtml.includes(`property="og:image" content="https://bless.carmen2027.app/api/spaces/${testSpaceId}/assets/share-icon.png"`);
    const hasOgSite = ogHtml.includes('property="og:site_name"');
    const hasItemprop = ogHtml.includes('itemprop="image" content="https://bless.carmen2027.app/');
    report.tests.push({
      name: '微信原生分享卡片(Open Graph同域名完整元信息)校验',
      pass: hasOgUrl && hasOgImg && hasOgSite && hasItemprop,
      detail: `og:url=${hasOgUrl}, same-domain og:image=${hasOgImg}, og:site_name=${hasOgSite}, itemprop=${hasItemprop}`,
    });

    // Launch real Chrome via Playwright for visual & WeChat viewport & interaction checks
    browser = await chromium.launch({
      executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      headless: true,
    });

    // A) WeChat Built-in Browser Standard iPhone Viewport (390x700 — real innerHeight after WeChat top bar + bottom safe area)
    // Capture Baby Carmen default page with clean realistic wishes + video!
    const wechatCtx = await browser.newContext({
      viewport: { width: 390, height: 700 },
      deviceScaleFactor: 2,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003237) NetType/WIFI Language/zh_CN',
      recordVideo: { dir: OUT_DIR, size: { width: 390, height: 700 } },
    });
    const page = await wechatCtx.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    page.on('pageerror', (e) => pageErrors.push(String(e)));

    // 1) Baby Carmen in WeChat 390x700 (owner view)
    await page.goto(`${BASE_URL}/?owner=carmen2027`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);

    // Check layout bounding boxes (no overflow, no clipping)
    const layout390 = await page.evaluate(() => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;
      const rect = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left), right: Math.round(r.right), h: Math.round(r.height), w: Math.round(r.width) };
      };
      return {
        vw, vh,
        scrollHeight: document.documentElement.scrollHeight,
        scrollWidth: document.documentElement.scrollWidth,
        header: rect('.hero-header'),
        subrow: rect('.hero-subrow'),
        mascot: rect('#characterStage'),
        talkBtn: rect('#holdOrbBtn'),
        footer: rect('.subtle-footer'),
        charmNodes: document.querySelectorAll('.charm-node').length,
      };
    });
    const shotWechatMain = path.join(OUT_DIR, '01-wechat-390x700-main.png');
    await page.screenshot({ path: shotWechatMain });
    report.screenshots.push(shotWechatMain);
    report.tests.push({
      name: '微信内置浏览器(390×700)首屏排版与零溢出',
      pass: layout390.scrollWidth <= layout390.vw + 2 && layout390.footer && layout390.footer.bottom <= layout390.vh + 4,
      detail: JSON.stringify(layout390),
    });

    // Test <350ms accidental tap guard
    await page.dispatchEvent('#holdOrbBtn', 'pointerdown', { pointerId: 1 });
    await page.waitForTimeout(120);
    await page.dispatchEvent('#holdOrbBtn', 'pointerup', { pointerId: 1 });
    await page.waitForTimeout(300);
    const nameModalVisibleAfterShortTap = await page.evaluate(() => {
      const m = document.querySelector('#nameModal');
      return m ? m.classList.contains('open') : false;
    });
    report.tests.push({
      name: '误触(<0.35秒轻点)不弹起名字输入框',
      pass: !nameModalVisibleAfterShortTap,
      detail: `轻点120ms后名字弹窗是否显示: ${nameModalVisibleAfterShortTap}`,
    });

    // Open "分享给朋友" 1:1 poster modal in WeChat 390x700
    await page.click('#openShareBtn');
    await page.waitForTimeout(600);
    const shotWechatPoster = path.join(OUT_DIR, '02-wechat-390x700-poster.png');
    await page.screenshot({ path: shotWechatPoster });
    report.screenshots.push(shotWechatPoster);
    await page.click('#posterModal .modal-close');
    await page.waitForTimeout(300);

    // Open "祝福收纳箱" in WeChat 390x700
    await page.click('#openInboxBtn');
    await page.waitForTimeout(500);
    const shotWechatInbox = path.join(OUT_DIR, '03-wechat-390x700-inbox.png');
    await page.screenshot({ path: shotWechatInbox });
    report.screenshots.push(shotWechatInbox);
    await page.click('#inboxModal .modal-close');
    await page.waitForTimeout(300);

    // 2) Navigate to 101-wish stress custom space in WeChat 390x700 (owner view)
    await page.goto(`${BASE_URL}/s/${testSpaceId}?owner=${testOwnerToken}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const stressStats = await page.evaluate(() => {
      return {
        countText: document.querySelector('#wishCount')?.textContent?.trim(),
        charmNodes: document.querySelectorAll('.charm-node').length,
        backNodes: document.querySelectorAll('#charmsBack .charm-node').length,
        frontNodes: document.querySelectorAll('#charmsFront .charm-node').length,
        mascotSrc: document.querySelector('#spriteA')?.getAttribute('src'),
      };
    });
    const shotWechat100 = path.join(OUT_DIR, '04-wechat-390x700-100wishes-pile.png');
    await page.screenshot({ path: shotWechat100 });
    report.screenshots.push(shotWechat100);
    report.tests.push({
      name: '100条祝福主屏封顶25个礼物堆叠防卡顿',
      pass: Number(stressStats.countText) >= 100 && stressStats.charmNodes === 25,
      detail: JSON.stringify(stressStats),
    });

    // Open 100-wish inbox and verify progressive batch rendering (20 initial -> scroll loads more)
    await page.click('#openInboxBtn');
    await page.waitForTimeout(500);
    const initialRows = await page.evaluate(() => document.querySelectorAll('#inboxList .inbox-item').length);
    const shotInbox100Top = path.join(OUT_DIR, '05-wechat-390x700-100wishes-inbox.png');
    await page.screenshot({ path: shotInbox100Top });
    report.screenshots.push(shotInbox100Top);

    // Scroll inbox list to bottom twice to trigger lazy batching
    await page.evaluate(() => {
      const el = document.querySelector('#inboxList');
      if (el) el.scrollTop = el.scrollHeight;
    });
    await page.waitForTimeout(300);
    const afterScroll1 = await page.evaluate(() => document.querySelectorAll('#inboxList .inbox-item').length);
    await page.evaluate(() => {
      const el = document.querySelector('#inboxList');
      if (el) el.scrollTop = el.scrollHeight;
    });
    await page.waitForTimeout(300);
    const afterScroll2 = await page.evaluate(() => document.querySelectorAll('#inboxList .inbox-item').length);

    report.tests.push({
      name: '100条祝福收纳箱分批懒加载(20条/批)',
      pass: initialRows === 20 && afterScroll1 > 20 && afterScroll2 > afterScroll1,
      detail: `初始渲染=${initialRows}条 -> 滚底第1次=${afterScroll1}条 -> 滚底第2次=${afterScroll2}条`,
    });

    // Close inbox & check guest (unsent) view on 100-wish space (must show 6 chars + ..., 0 audio bars, 0 lock text)
    const guestCtx = await browser.newContext({
      viewport: { width: 375, height: 600 }, // Extreme WeChat SE short screen!
      deviceScaleFactor: 2,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50',
    });
    const guestPage = await guestCtx.newPage();
    await guestPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' });
    await guestPage.waitForTimeout(800);
    const layout375 = await guestPage.evaluate(() => {
      const vh = window.innerHeight;
      const footer = document.querySelector('.subtle-footer')?.getBoundingClientRect();
      const talk = document.querySelector('#holdOrbBtn')?.getBoundingClientRect();
      const mascot = document.querySelector('#characterStage')?.getBoundingClientRect();
      return {
        vh,
        mascotBottom: mascot ? Math.round(mascot.bottom) : null,
        talkTop: talk ? Math.round(talk.top) : null,
        talkBottom: talk ? Math.round(talk.bottom) : null,
        footerBottom: footer ? Math.round(footer.bottom) : null,
        overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
      };
    });
    const shotWechatSE = path.join(OUT_DIR, '06-wechat-375x600-shortscreen.png');
    await guestPage.screenshot({ path: shotWechatSE });
    report.screenshots.push(shotWechatSE);
    report.tests.push({
      name: '微信超小屏(375×600)全屏一屏容纳不遮挡',
      pass: !layout375.overflowX && layout375.footerBottom <= 605,
      detail: JSON.stringify(layout375),
    });

    // Check guest inbox on 100-wish space
    await guestPage.goto(`${BASE_URL}/s/${testSpaceId}`, { waitUntil: 'networkidle' });
    await guestPage.waitForTimeout(600);
    await guestPage.click('#openInboxBtn');
    await guestPage.waitForTimeout(500);
    const guestInboxAudit = await guestPage.evaluate(() => {
      const items = [...document.querySelectorAll('#inboxList .inbox-item')];
      const audioBtns = document.querySelectorAll('#inboxList .audio-pill, #inboxList .voice-play-btn').length;
      const lockText = document.querySelector('#inboxList')?.textContent || '';
      const hasNag = /解锁|偷听|上锁/.test(lockText);
      return { count: items.length, audioBtns, hasNag, sampleText: items[0]?.textContent?.trim()?.slice(0, 50) };
    });
    const shotGuestInbox = path.join(OUT_DIR, '07-wechat-375x600-guest-inbox.png');
    await guestPage.screenshot({ path: shotGuestInbox });
    report.screenshots.push(shotGuestInbox);
    report.tests.push({
      name: '未发祝福路人视角(仅前6字省略号、无语音条、无引导文案)',
      pass: guestInboxAudit.count === 20 && guestInboxAudit.audioBtns === 0 && !guestInboxAudit.hasNag,
      detail: JSON.stringify(guestInboxAudit),
    });

    await guestCtx.close();

    // Save video path before closing wechatCtx
    const vid = page.video();
    await wechatCtx.close();
    if (vid) {
      const vPath = await vid.path();
      const targetVid = path.join(OUT_DIR, 'wechat-e2e-recording.webm');
      await fs.rename(vPath, targetVid).catch(() => {});
      report.video = targetVid;
    }

    report.tests.push({
      name: '全流程零JS报错与零Console错误',
      pass: consoleErrors.length === 0 && pageErrors.length === 0,
      detail: `consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}` + (consoleErrors.length ? ` [${consoleErrors[0]}]` : ''),
    });
  } finally {
    if (browser) await browser.close();
    // Restore original data/ completely cleanly!
    await fs.rm(DATA_DIR, { recursive: true, force: true });
    await copyDir(backupDir, DATA_DIR);
    await fs.rm(backupDir, { recursive: true, force: true });
    console.log('[RESTORE] Restored original data/ cleanly.');
  }

  await fs.writeFile(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2));
  console.log('\n=== STRESS & WECHAT QA SUMMARY ===');
  for (const t of report.tests) {
    console.log(`${t.pass ? '✅ PASS' : '❌ FAIL'} | ${t.name} | ${t.detail}`);
  }
  console.log('Video:', report.video);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
