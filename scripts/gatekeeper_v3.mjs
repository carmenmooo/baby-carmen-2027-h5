import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/Users/kakabei/Documents/安装与部署/package.json');
const { chromium } = require('/Users/kakabei/Documents/安装与部署/node_modules/playwright');

const ROOT = '/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5';
const VERIFY_DIR = path.join(ROOT, 'output', 'verify');
fs.mkdirSync(VERIFY_DIR, { recursive: true });

const BASE_URL = 'http://localhost:3207';

async function main() {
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
    await page.waitForTimeout(500);

    // 1. Verify main screen structure & metrics
    const metrics = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      title: document.querySelector('.main-title')?.textContent?.trim(),
      hasLiveTranscript: !!document.getElementById('liveTranscript'),
      namePlaceholder: document.getElementById('senderNameField')?.getAttribute('placeholder'),
      footerTexts: Array.from(document.querySelectorAll('.subtle-footer button')).map((b) => b.textContent?.trim()),
      hasClearSeedsBtn: !!document.getElementById('clearSeedsBtn'),
      backCount: document.querySelectorAll('#charmsBack .charm-node').length,
      frontCount: document.querySelectorAll('#charmsFront .charm-node').length
    }));
    console.log('V3 main metrics:', JSON.stringify(metrics));
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v3_01_main.png') });

    // 2. Simulate holding & speaking with live transcript visible under button
    const orb = page.locator('#holdOrbBtn');
    const box = await orb.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const el = document.getElementById('liveTranscript');
      if (el) el.textContent = '“宝 宝 你 真 漂 亮”';
    });
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v3_02_holding_transcript.png') });
    await page.mouse.up();
    await page.waitForTimeout(350);

    // 3. Name-only modal (NO placeholder guidance text!)
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v3_03_name_modal_clean.png') });
    await page.click('[data-close="nameModal"]');
    await page.waitForTimeout(250);

    // 4. Open ultra-minimal Blessing Inbox
    await page.click('#openInboxBtn');
    await page.waitForTimeout(350);
    const inboxMetrics = await page.evaluate(() => ({
      rows: document.querySelectorAll('#inboxList .inbox-row, #inboxList .inbox-item').length,
      hasIconInsideInbox: document.querySelectorAll('#inboxList img').length,
      hasShareQrInInbox: !!document.getElementById('inboxShareQrBtn')
    }));
    console.log('V3 inbox metrics:', JSON.stringify(inboxMetrics));
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v3_04_minimal_inbox.png') });
    await page.click('[data-close="inboxModal"]');
    await page.waitForTimeout(250);

    // 5. Open "制作你的祝福收集" Creator Modal
    await page.click('#openCreatorBtn');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v3_05_creator_modal.png') });
    await page.click('[data-close="creatorModal"]');
    await page.waitForTimeout(250);

    const videoObj = page.video();
    await context.close();
    if (videoObj) {
      const rawPath = await videoObj.path();
      const targetPath = path.join(VERIFY_DIR, 'v3_final_audit.webm');
      if (fs.existsSync(rawPath)) {
        fs.renameSync(rawPath, targetPath);
        console.log('Saved V3 video:', targetPath);
      }
    }

    console.log('Errors:', errors.length ? errors : 'NONE');
    console.log('Failed requests:', failedRequests.length ? failedRequests : 'NONE');
    if (errors.length || failedRequests.length) process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
