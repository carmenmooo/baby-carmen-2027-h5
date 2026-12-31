import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/Users/kakabei/Documents/安装与部署/package.json');
const { chromium } = require('/Users/kakabei/Documents/安装与部署/node_modules/playwright');

const ROOT = '/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5';
const DATA_FILE = path.join(ROOT, 'data', 'wishes.json');
const VERIFY_DIR = path.join(ROOT, 'output', 'verify');
fs.mkdirSync(VERIFY_DIR, { recursive: true });

const BASE_URL = 'http://localhost:3207';

async function main() {
  // Backup existing wishes.json so verification never destroys user's test wishes
  const originalData = fs.existsSync(DATA_FILE) ? fs.readFileSync(DATA_FILE, 'utf8') : null;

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

    // Reset to clean 6 seeds for initial pile screenshot
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      await fetch('/api/wishes/reset-demo', { method: 'POST' });
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(500);

    // 1. Initial 6 wishes piled behind Baby Carmen
    const metrics = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      backCount: document.querySelectorAll('#charmsBack .charm-node').length,
      frontCount: document.querySelectorAll('#charmsFront .charm-node').length,
      hasTranscriptEl: !!document.getElementById('liveTranscript'),
      hasAudioPreviewEl: !!document.getElementById('previewAudioBtn'),
      hasWishTextarea: !!document.getElementById('wishTextField')
    }));
    console.log('V2 initial metrics:', JSON.stringify(metrics));
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v2_01_pile_6_behind.png') });

    // 2. Hold orb -> release -> verify ONLY name modal appears
    const orb = page.locator('#holdOrbBtn');
    const box = await orb.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v2_02_name_only_modal.png') });

    // 3. Fill name only -> submit -> capture drop from head -> bonk -> scatter into pile!
    await page.fill('#senderNameField', '小梨');
    await page.click('#submitNameBtn');
    await page.waitForTimeout(330);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v2_03_head_bonk_scatter.png') });
    await page.waitForTimeout(700);

    // 4. Add more blessings to showcase pile growing from behind -> sides -> front of feet
    const extraWishes = [
      { from: '阿凯', text: '祝你2027越来越漂亮！' },
      { from: '豆豆', text: '2027暴富发大财！' },
      { from: '林林', text: '永远可爱贴贴！' },
      { from: '大白', text: '2027一路进步加油！' },
      { from: '悠悠', text: '平安健康开心！' },
      { from: '七七', text: '2027新年快乐好运！' },
      { from: '小美', text: '2027越来越漂亮发光！' },
      { from: '橘子', text: '暴富暴瘦暴开心！' }
    ];
    for (const w of extraWishes) {
      await page.evaluate((payload) => window.__BABY_CARMEN__.fireBlessing(payload), w);
      await page.waitForTimeout(950);
    }

    await page.waitForTimeout(500);
    const grownMetrics = await page.evaluate(() => ({
      total: document.getElementById('wishCount')?.textContent,
      backCount: document.querySelectorAll('#charmsBack .charm-node').length,
      frontCount: document.querySelectorAll('#charmsFront .charm-node').length
    }));
    console.log('V2 grown pile metrics:', JSON.stringify(grownMetrics));
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v2_04_pile_15_full.png') });

    const videoObj = page.video();
    await context.close();

    if (videoObj) {
      const rawPath = await videoObj.path();
      const targetPath = path.join(VERIFY_DIR, 'v2_pile_demo.webm');
      if (fs.existsSync(rawPath)) {
        fs.renameSync(rawPath, targetPath);
        console.log('Saved V2 interaction video:', targetPath);
      }
    }

    console.log('Errors:', errors.length ? errors : 'NONE');
    console.log('Failed requests:', failedRequests.length ? failedRequests : 'NONE');
    if (errors.length || failedRequests.length) process.exitCode = 1;
  } finally {
    await browser.close();
    // Restore original user wishes.json so nothing user recorded is lost
    if (originalData !== null) {
      fs.writeFileSync(DATA_FILE, originalData, 'utf8');
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
