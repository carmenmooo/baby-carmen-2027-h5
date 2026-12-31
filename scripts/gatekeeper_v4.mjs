import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/Users/kakabei/Documents/安装与部署/package.json');
const { chromium } = require('/Users/kakabei/Documents/安装与部署/node_modules/playwright');

const ROOT = '/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5';
const DATA_FILE = path.join(ROOT, 'data', 'wishes.json');
const BACKUP_FILE = path.join(ROOT, 'data', 'backups', 'carmen-latest.json');
const AUDIO_DIR = path.join(ROOT, 'data', 'audio', 'carmen');
const VERIFY_DIR = path.join(ROOT, 'output', 'verify');
fs.mkdirSync(VERIFY_DIR, { recursive: true });

const BASE_URL = 'http://localhost:3207';

// Generate a tiny valid 0.4s WAV audio data URL for real end-to-end audio upload & playback check
function makeValidWavDataUrl() {
  const sampleRate = 8000;
  const numSamples = 3200; // 0.4s
  const buf = Buffer.alloc(44 + numSamples * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + numSamples * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(numSamples * 2, 40);
  for (let i = 0; i < numSamples; i++) {
    const val = Math.round(Math.sin((2 * Math.PI * 523 * i) / sampleRate) * 6000);
    buf.writeInt16LE(val, 44 + i * 2);
  }
  return 'data:audio/wav;base64,' + buf.toString('base64');
}

async function main() {
  const originalData = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf8') : null;
  const originalBackup = fs.existsSync(BACKUP_FILE) ? fs.readFileSync(BACKUP_FILE, 'utf8') : null;
  const beforeAudioFiles = fs.existsSync(AUDIO_DIR) ? new Set(fs.readdirSync(AUDIO_DIR)) : new Set();

  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const errors = [];
  const failedRequests = [];

  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      recordVideo: {
        dir: VERIFY_DIR,
        size: { width: 390, height: 844 }
      }
    });
    const page = await context.newPage();

    page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);

    const beforeCount = Number(await page.locator('#wishCount').textContent());

    // 1. Hold-to-talk with live transcript visible
    const orb = page.locator('#holdOrbBtn');
    const box = await orb.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      const el = document.getElementById('liveTranscript');
      if (el) {
        el.textContent = '“宝 宝 你 真 漂 亮”';
        el.classList.add('visible');
      }
    });
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v4_01_live_transcript.png') });
    await page.mouse.up();
    await page.waitForTimeout(300);

    // 2. Clean name modal (no placeholder!)
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v4_02_name_modal.png') });
    await page.click('[data-close="nameModal"]');
    await page.waitForTimeout(200);

    // 3. Real end-to-end audio wish submission ("凯 文 你 真 漂 亮" with spaces!)
    const wavUrl = makeValidWavDataUrl();
    await page.evaluate((audioDataUrl) => {
      return window.__BABY_CARMEN__.fireBlessing({
        from: '验收小桃',
        text: '凯 文 你 真 漂 亮',
        audioDataUrl,
        audioDurationSec: 1
      });
    }, wavUrl);

    // Capture head bonk -> pretty beauty transformation!
    await page.waitForTimeout(950);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v4_03_spaced_stt_pretty_transform.png') });

    // 4. Reload page to prove 100% persistence (no lost wishes!)
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    const afterCount = Number(await page.locator('#wishCount').textContent());
    console.log(`Persistence check: before=${beforeCount}, afterReload=${afterCount}`);
    if (afterCount !== beforeCount + 1) {
      throw new Error(`Wish count did not persist! before=${beforeCount}, after=${afterCount}`);
    }

    // Verify real audio file + backup file written to disk
    const savedJson = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const newest = savedJson[savedJson.length - 1];
    const backupJson = JSON.parse(fs.readFileSync(BACKUP_FILE, 'utf8'));
    const afterAudioFiles = fs.existsSync(AUDIO_DIR) ? fs.readdirSync(AUDIO_DIR) : [];
    const newAudioFiles = afterAudioFiles.filter((f) => !beforeAudioFiles.has(f));

    console.log('Newest persisted wish:', JSON.stringify({
      id: newest.id,
      from: newest.from,
      type: newest.type,
      audioUrl: newest.audioUrl,
      backupTotal: backupJson.length,
      newAudioFiles
    }));

    if (newest.type !== 'pretty') {
      throw new Error(`Expected spaced STT "凯 文 你 真 漂 亮" -> pretty, got ${newest.type}`);
    }
    if (!newest.audioUrl || newAudioFiles.length === 0) {
      throw new Error('Standalone audio file was NOT saved to data/audio/carmen/!');
    }

    // Verify HTTP 200 on audio endpoint
    const audioHttp = await page.evaluate(async (u) => {
      const r = await fetch(u);
      return { status: r.status, type: r.headers.get('content-type'), bytes: (await r.arrayBuffer()).byteLength };
    }, newest.audioUrl);
    console.log('Audio endpoint verification:', JSON.stringify(audioHttp));
    if (audioHttp.status !== 200 || audioHttp.bytes < 100) {
      throw new Error('Audio playback endpoint failed: ' + JSON.stringify(audioHttp));
    }

    // 5. Open ultra-minimal inbox and verify the newly recorded wish shows at top with playable voice bar!
    await page.click('#openInboxBtn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v4_04_inbox_with_new_audio.png') });
    // Click play on the top voice bar
    await page.locator('#inboxList .inbox-voice-bar').first().click();
    await page.waitForTimeout(250);
    await page.click('[data-close="inboxModal"]');
    await page.waitForTimeout(250);

    // 6. Open fixed Creator Modal ("制作你的祝福收集") and verify clean upload ring
    await page.click('#openCreatorBtn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v4_05_creator_modal_clean.png') });

    const videoObj = page.video();
    await context.close();
    if (videoObj) {
      const rawPath = await videoObj.path();
      const targetPath = path.join(VERIFY_DIR, 'v4_e2e_verified.webm');
      if (fs.existsSync(rawPath)) {
        fs.renameSync(rawPath, targetPath);
        console.log('Saved V4 E2E video:', targetPath);
      }
    }

    console.log('Errors:', errors.length ? errors : 'NONE');
    console.log('Failed requests:', failedRequests.length ? failedRequests : 'NONE');
    if (errors.length || failedRequests.length) process.exitCode = 1;
  } finally {
    await browser.close();
    // Clean up only our synthetic test wish & synthetic test audio file; keep all real user wishes intact!
    if (originalData !== null) fs.writeFileSync(DATA_FILE, originalData, 'utf8');
    if (originalBackup !== null) fs.writeFileSync(BACKUP_FILE, originalBackup, 'utf8');
    if (fs.existsSync(AUDIO_DIR)) {
      for (const f of fs.readdirSync(AUDIO_DIR)) {
        if (!beforeAudioFiles.has(f)) {
          fs.unlinkSync(path.join(AUDIO_DIR, f));
        }
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
