import {startCoverage, saveCoverage, reloadPage} from './coverage.mjs';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({channel: process.env.CHANNEL || undefined, headless: true});
const context = await browser.newContext();
let page = await context.newPage();
await startCoverage(page);
const base = process.env.BASE_URL || 'http://127.0.0.1:8080/';
const errors = [];
page.on('pageerror', error => errors.push(error.message));

async function open(tool) {
  await page.goto(base + '#' + tool);
  await page.locator('#tab-' + tool).waitFor({state:'visible'});
}

async function waitText(selector, value) {
  await page.waitForFunction(({selector,value}) => document.querySelector(selector)?.textContent === value, {selector,value});
}

async function checkTimeInput(selector) {
  const field = page.locator(selector);
  await field.fill('107');
  assert.equal(await field.inputValue(),'07');
  await field.fill('3');
  await field.blur();
  assert.equal(await field.inputValue(),'03');
  await field.fill('');
  await field.blur();
  assert.equal(await field.inputValue(),'00');
}

async function checkAmounts() {
  const amount = page.locator('#num-in'), from = page.locator('#src-in');
  const to = page.locator('#dest-in'), result = page.locator('#result-display');
  await amount.fill('  -1.25E+3 mm  ');
  assert.equal(await amount.inputValue(), '-1.25E+3');
  assert.equal(await from.inputValue(), 'mm');
  await from.press('Enter');
  await to.fill('m');
  assert.equal(await result.textContent(), '-1.25 meters');
  await to.press('Enter');
  assert.equal(await page.locator('.history-item .dest-part').first().textContent(), '-1.25 m');
  assert.equal(await result.textContent(), '');
  await amount.fill('2');
  assert.equal(await result.textContent(), '', 'No stale destination after saving');
  await from.fill('m');
  await from.press('Tab');
  await to.fill('m');
  await amount.fill('');
  await amount.pressSequentially('-2.5e-');
  assert.equal(await amount.evaluate(el=>el === document.activeElement),true);
  assert.equal(await result.textContent(),'');
  await amount.press('Tab');
  assert.match(await result.textContent(),/valid number/);
  assert.equal(await amount.getAttribute('aria-invalid'),'true');
  await amount.press('End');
  await amount.press('3');
  assert.equal(await result.textContent(),'-0.0025 meters');
  assert.equal(await amount.getAttribute('aria-invalid'),'false');
  for (const [input,expected] of [
    ['0','0'], ['-0e-12','0'], ['-12.5','-12.5'], ['-.5E+2','-50'],
    ['1,200.5e-1','120.05'], ['-1e-7','-0.0000001'], ['-1e9','-1000000000'],
    ['999999999','999999999'], ['1.2345678e-13','1.2345678e-13']
  ]) {
    await amount.fill(input);
    assert.equal(await result.textContent(),expected+' meters',input);
  }
  for (const input of ['1e','1e+','1e--2','1e2e3','1e3junk','1e309','-1e-400']) {
    await amount.fill(input);
    await amount.press('Tab');
    assert.match(await result.textContent(),/valid number|range/,input);
  }
  await from.fill('km');
  await from.press('Tab');
  await to.fill('mm');
  await amount.fill('1e308');
  await amount.press('Tab');
  assert.match(await result.textContent(),/range/);
  await to.press('Enter');
  assert.equal(await page.locator('.history-item').count(),1);
  await from.fill('mm');
  await to.fill('km');
  await amount.fill('1e-320');
  await amount.press('Tab');
  assert.match(await result.textContent(),/range/);
  await from.fill('F');
  await to.fill('F');
  await amount.fill('1e-15');
  assert.equal(await result.textContent(),'1e-15 °F');
  await amount.fill('0');
  await to.fill('C');
  await from.fill('F');
  await amount.fill('32');
  assert.equal(await result.textContent(),'0 °C');
  await amount.fill('1e307');
  assert.match(await result.textContent(),/^5\.5555556e\+306 °C$/);
  await from.fill('C');
  await to.fill('F');
  await amount.fill('5e307');
  assert.equal(await result.textContent(),'9e+307 °F');
  await amount.evaluate(el=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true})));
  assert.equal(await amount.evaluate(el=>el === document.activeElement),true);
  await amount.fill('1E+2');
  await from.fill('mm');
  await to.fill('m');
  await to.press('Enter');
  assert.equal(await page.locator('.history-item .dest-part').first().textContent(),'0.1 m');
  await amount.fill('2');
  await from.fill('m');
  await from.press('Space');
  await to.fill('kg');
  await to.press('Enter');
  assert.match(await result.textContent(),/mismatched/);
  assert.equal(await page.locator('.history-item').count(),2);
  await reloadPage(page);
}

try {
  await open('units');
  await checkAmounts();
  await page.locator('#num-in').fill('1,000');
  await page.locator('#num-in').press('Tab');
  assert.equal(await page.locator('#src-in').evaluate(node => node === document.activeElement), true);
  await page.locator('#src-in').fill('mm');
  await page.locator('#src-in').press('Tab');
  await page.locator('#dest-in').fill('m');
  await waitText('#result-display', '1 meters');
  await page.locator('#dest-in').press('Shift+Tab');
  assert.equal(await page.locator('#src-in').evaluate(node => node === document.activeElement), true);
  await page.locator('#num-in').fill('12,34');
  await page.locator('#num-in').press('Tab');
  assert.match(await page.locator('#result-display').textContent(), /valid number/);
  await page.locator('#num-in').fill('300');
  await page.locator('#src-in').fill('K');
  await page.locator('#dest-in').fill('C');
  await waitText('#result-display', '26.85 °C');
  await page.locator('#src-in').fill('USD');
  await page.locator('#dest-in').fill('EUR');
  assert.match(await page.locator('#result-display').textContent(), /estimate/);
  await page.locator('#src-in').fill('<img src=x onerror=alert(1)>');
  assert.equal(await page.locator('#src-ghost img').count(), 0);

  await open('clock');
  await page.locator('.world-time').first().waitFor({state:'visible'});
  await page.evaluate(() => {
    window.city = document.querySelector('.world-chip');
    window.cityChanges = 0;
    new MutationObserver(() => window.cityChanges++).observe(document.getElementById('clockWorld'), {
      subtree: true, childList: true, characterData: true
    });
  });
  await page.waitForTimeout(2200);
  assert.equal(await page.evaluate(() => window.city === document.querySelector('.world-chip')), true);
  await page.evaluate(() => { location.hash = 'home'; });
  await page.locator('#tab-clock').waitFor({state:'hidden'});
  const frozen = await page.locator('#clockBig').textContent();
  const changes = await page.evaluate(() => window.cityChanges);
  await page.waitForTimeout(2200);
  assert.equal(await page.locator('#clockBig').textContent(), frozen);
  assert.equal(await page.evaluate(() => window.cityChanges), changes);

  await page.clock.install();
  await open('stopwatch');
  await page.locator('#swToggle').click();
  await page.clock.fastForward(3661023);
  await page.locator('#swLap').click();
  assert.match(await page.locator('#swLaps').textContent(), /01:01:01\.\d{2}/);
  await page.clock.runFor(20);
  await page.locator('#swToggle').click();
  const paused = await page.locator('#swBig').textContent();
  assert.match(paused, /01:01:01\.\d{2}/);
  await page.clock.fastForward(1000);
  assert.equal(await page.locator('#swBig').textContent(), paused);

  await open('timer');
  await checkTimeInput('#tM');
  await page.locator('#tM').fill('02');
  await page.locator('#timerToggle').click();
  await page.clock.runFor(1234);
  await reloadPage(page);
  await waitText('#timerToggle', 'Pause');
  await page.locator('#timerToggle').click();
  await waitText('#timerToggle', 'Resume');
  const savedPause = await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-timer')));
  assert.equal(savedPause.mode, 'paused');
  await reloadPage(page);
  await waitText('#timerToggle', 'Resume');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-timer')).remainingMs), savedPause.remainingMs);
  await page.evaluate(() => localStorage.setItem('knickknacks-timer', JSON.stringify({mode:'running', deadline:Date.now()-1000, remainingMs:1000})));
  await reloadPage(page);
  await waitText('#timerToggle', 'Dismiss');
  assert.match(await page.locator('#timerAlertStatus').textContent(), /Missed timer/);
  await page.locator('#timerToggle').click();
  assert.equal(await page.evaluate(() => localStorage.getItem('knickknacks-timer')), null);

  await open('alarm');
  await checkTimeInput('#aM');
  await page.locator('#aH').fill('08');
  await page.locator('#aM').fill('15');
  await page.locator('#alarmToggle').click();
  await waitText('#alarmToggle', 'Cancel Alarm');
  const deadline = await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-alarm')).deadline);
  await reloadPage(page);
  await waitText('#alarmToggle', 'Cancel Alarm');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-alarm')).deadline), deadline);
  await page.evaluate(() => localStorage.setItem('knickknacks-alarm', JSON.stringify({mode:'active', deadline:Date.now()-1000})));
  await reloadPage(page);
  await waitText('#alarmToggle', 'Dismiss');
  assert.match(await page.locator('#alarmAlertStatus').textContent(), /Missed alarm/);
  await page.locator('#alarmToggle').click();

  await saveCoverage(page);
  await page.close();
  page = await (await browser.newContext()).newPage();
  await startCoverage(page);
  page.on('pageerror', error => errors.push(error.message));

  await open('words');
  await page.locator('#wcWordLimit').fill('2');
  for (const space of [' ', '\u00a0']) {
    await page.locator('#wcInput').fill(['one','two','three'].join(space));
    await waitText('#wcWords', '3');
    assert.equal(await page.locator('#wcHighlight mark').textContent(), `one${space}two${space}`);
  }

  const workerCreated = page.waitForEvent('worker');
  const sample = ('One two. Three\u00a0four! '.repeat(100) + '\n\n').repeat(100);
  await page.locator('#wcInput').evaluate((node, text) => {node.value = text; node.dispatchEvent(new Event('input'));}, sample);
  await page.waitForTimeout(100);
  await workerCreated;
  await waitText('#wcWords', '40000');
  await waitText('#wcSentences', '20000');
  await waitText('#wcParagraphs', '100');
  await page.locator('#wcInput').evaluate((node, text) => {node.value = text + 'Five'; node.dispatchEvent(new Event('input'));}, sample);
  await page.locator('#wcInput').evaluate(node => {node.value = 'Latest only'; node.dispatchEvent(new Event('input'));});
  await waitText('#wcWords', '2');
  await page.waitForTimeout(500);
  await waitText('#wcWords', '2');

  assert.deepEqual(errors, []);
  console.log('Units, clock, stopwatch, timer, alarm and words passed.');
  await saveCoverage(page);
} finally {
  await browser.close();
}
