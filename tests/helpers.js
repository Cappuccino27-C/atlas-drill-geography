// Shared by the tests and by scripts/screenshot.js
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const DIST = path.join(root, 'dist', 'atlas-drill.html');
if (!fs.existsSync(DIST)) execFileSync(process.execPath, [path.join(root, 'build.js')], { cwd: root, stdio: 'inherit' });
const URL = pathToFileURL(DIST).href;
const GEO = JSON.parse(fs.readFileSync(DIST, 'utf8').match(/<script id="geodata" type="application\/json">([\s\S]*?)<\/script>/)[1].split('<\\/').join('</'));
const BY_NAME = new Map(), BY_FLAG = new Map(), BY_CODE = new Map();
for (const c of GEO.countries) { BY_NAME.set(c.name, c); BY_NAME.set(c.namePt, c); BY_FLAG.set(c.flag, c); BY_CODE.set(c.code, c); }


// Plays one "Learn" session from the Today tab, answering everything correctly, until the results card shows.
async function playLearn(page, groupId) {
  await page.click(`[data-learn="${groupId}"]`);
  for (let step = 0; step < 80; step++) {
    await page.waitForSelector('.resultcard, #qcard #nextBtn, #qcard #dkBtn');
    if (await page.locator('.resultcard').count()) return;
    const kind = await page.evaluate(() => {
      const q = document.querySelector('#qcard');
      if (!document.querySelector('#dkBtn')) return { type: 'meet' };
      const flagImg = q.querySelector('img.flagbig');
      const typed = !!q.querySelector('#typeIn');
      if (flagImg) return { type: 'flag', typed, src: flagImg.getAttribute('src') };
      const big = q.querySelector('.big');
      const name = big ? big.textContent.trim() : '';
      if (big && big.querySelector('img.fi')) return { type: 'cap', typed, name };
      return { type: 'map', name };
    });
    if (kind.type === 'meet') { await page.click('#nextBtn'); continue; }
    if (kind.type === 'map') {
      const code = BY_NAME.get(kind.name).code;
      await page.evaluate(c => document.querySelector(`[data-c="${c}"]:not(.out)`).dispatchEvent(new MouseEvent('click', { bubbles: true })), code);
    } else if (kind.type === 'flag') {
      const c = BY_FLAG.get(kind.src);
      if (kind.typed) { await page.fill('#typeIn', c.name); await page.press('#typeIn', 'Enter'); }
      else await page.click(`#choices .choice[data-c="${c.code}"]`);
    } else {
      const c = BY_NAME.get(kind.name);
      if (kind.typed) { await page.fill('#typeIn', c.caps[0]); await page.press('#typeIn', 'Enter'); }
      else await page.click(`#choices .choice[data-c="${c.code}"]`);
    }
    await page.waitForSelector('#nextBtn'); // the answer is shown
    await page.keyboard.press('Enter'); // next card (a correct answer would also advance by itself)
  }
  throw new Error('The Learn session did not reach the results screen');
}


module.exports = { URL, playLearn };
