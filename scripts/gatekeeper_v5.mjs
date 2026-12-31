import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('/Users/kakabei/Documents/安装与部署/package.json');
const { chromium } = require('/Users/kakabei/Documents/安装与部署/node_modules/playwright');

const ROOT = '/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5';
const OUT_DIR = path.join(ROOT, 'output');
const VERIFY_DIR = path.join(ROOT, 'output', 'verify');
const TEST_PHOTO = '/Users/kakabei/Library/Application Support/orca/agy-sessions/385e9c30e158a63af045dc119f077d77/brain/ceffe69d-fca1-4127-b67d-6d393af44cd1/.user_uploaded/uploaded_media_1798640127753.jpg';
fs.mkdirSync(VERIFY_DIR, { recursive: true });

const BASE_URL = 'http://localhost:3207';

async function main() {
  const browser = await chromium.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  });
  const errors = [];
  const failedRequests = [];
  let createdSpaceId = null;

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

    // 1. Verify footer text = "做个同款"
    const footerBtnText = await page.locator('#openCreatorBtn').textContent();
    console.log('Footer creator button text:', footerBtnText?.trim());

    // 2. Click footer "分享给朋友" -> Verify 1:1 square poster + "复制" button + NO filler subtitle
    await page.click('#openShareBtn');
    await page.waitForTimeout(700);

    const posterInfo = await page.evaluate(() => {
      const c = document.getElementById('posterCanvas');
      const btn = document.getElementById('copyPosterUrlBtn');
      return { w: c.width, h: c.height, copyBtnText: btn?.textContent?.trim() };
    });
    console.log('Poster modal info:', JSON.stringify(posterInfo));
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v5_01_poster_1to1_modal.png') });

    // Export Carmen's updated 1080x1080 1:1 square Moments poster PNG
    const dataUrl = await page.evaluate(() => document.getElementById('posterCanvas').toDataURL('image/png'));
    const posterPath = path.join(OUT_DIR, '给Baby卡文的2027祝福-朋友圈海报.png');
    fs.writeFileSync(posterPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
    console.log('Exported 1:1 poster:', posterPath);

    await page.click('[data-close="posterModal"]');
    await page.waitForTimeout(200);

    // 3. Test full "做个同款" flow & measure exact elapsed seconds (MUST be < 10s!)
    await page.click('#openCreatorBtn');
    await page.waitForTimeout(250);
    await page.setInputFiles('#creatorPhotoInput', TEST_PHOTO);
    await page.waitForTimeout(350);
    await page.fill('#creatorNameInput', '小梨');

    const t0 = Date.now();
    await page.click('#creatorSubmitBtn');

    // Capture playful magic morph + data analysis progress mid-flight
    await page.waitForTimeout(1900);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v5_02_creator_morph_progress.png') });

    // Wait for Step 2 Result to become visible
    await page.locator('#creatorStepResult').waitFor({ state: 'visible', timeout: 10000 });
    const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);
    console.log(`Creator total elapsed time: ${elapsedSec}s (limit < 10s)`);
    if (Number(elapsedSec) >= 10) {
      throw new Error(`Creator flow exceeded 10s limit: ${elapsedSec}s`);
    }

    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v5_03_creator_result_1to1.png') });

    // Switch preset 3D figurine instantaneously & verify canvas updates
    await page.locator('#creatorPresetStrip .preset-thumb-btn').nth(4).click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(VERIFY_DIR, 'v5_04_creator_preset_switched.png') });

    // Enter newly created space & verify zero 404s
    await page.click('#creatorEnterBtn');
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(500);
    const spaceUrl = page.url();
    const match = spaceUrl.match(/\/s\/([^/?#]+)/);
    if (match) createdSpaceId = match[1];
    const spaceTitle = await page.locator('.main-title').textContent();
    console.log('Entered custom space:', spaceUrl, '| title:', spaceTitle?.trim());

    const videoObj = page.video();
    await context.close();
    if (videoObj) {
      const rawPath = await videoObj.path();
      const targetPath = path.join(VERIFY_DIR, 'v5_creator_10s_audit.webm');
      if (fs.existsSync(rawPath)) {
        fs.renameSync(rawPath, targetPath);
        console.log('Saved V5 video:', targetPath);
      }
    }

    console.log('Errors:', errors.length ? errors : 'NONE');
    console.log('Failed requests:', failedRequests.length ? failedRequests : 'NONE');
    if (errors.length || failedRequests.length) process.exitCode = 1;
  } finally {
    await browser.close();
    // Clean up temporary synthetic space created during test
    if (createdSpaceId) {
      const tmpDir = path.join(ROOT, 'data', 'spaces', createdSpaceId);
      if (fs.existsSync(tmpDir)) {
        fs.rmSync(tmpDir, { recursive: true, force: true });
        console.log('Cleaned up test space:', createdSpaceId);
      }
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
