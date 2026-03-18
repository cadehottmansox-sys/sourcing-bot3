const { chromium } = require('playwright');

async function run() {
  const browser = await chromium.launch({ headless: false });
  const context = await browser.newContext({ locale: 'zh-CN' });
  const page = await context.newPage();
  await page.goto('https://login.1688.com');
  console.log('Log in manually in the browser, then press Enter here...');
  process.stdin.once('data', async () => {
    const cookies = await context.cookies();
    require('fs').writeFileSync('./cookies.json', JSON.stringify(cookies));
    console.log('✅ Cookies saved!');
    await browser.close();
    process.exit(0);
  });
}
run().catch(console.error);
