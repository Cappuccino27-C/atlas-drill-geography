// Generates docs/screenshot.png: the Today tab after one Learn session, so the progress bars are filled in.
const path = require('path');
const { chromium } = require('playwright');
const { URL, playLearn } = require('../tests/helpers');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-GB' })).newPage();
  await page.goto(URL);
  await page.waitForSelector('#learnBtn');
  await playLearn(page, 'weu');
  await page.click('#homeBtn');
  await page.waitForSelector('#learnBtn');
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(__dirname, '..', 'docs', 'screenshot.png') });
  await browser.close();
})();
