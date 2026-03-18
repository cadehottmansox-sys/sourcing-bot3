const { chromium } = require('playwright');
const path = require('path');

const SESSION_DIR = path.join(__dirname, 'chrome-session');

(async () => {
  console.log('Opening browser to log into 1688...');
  const browser = await chromium.launchPersistentContext(SESSION_DIR, {
    headless: false,
    args: ['--no-sandbox'],
  });
  const page = await browser.newPage();
  await page.goto('https://login.1688.com');
  console.log('Log in via QR code, then press Enter here...');
  await new Promise(resolve => process.stdin.once('data', resolve));
  await browser.close();
  console.log('✅ Session saved to chrome-session folder!');
  process.exit(0);
})();
