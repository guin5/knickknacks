import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({channel: process.env.CHANNEL || undefined, headless: true});
const context = await browser.newContext();
let page = await context.newPage();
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

try {
  await open('units');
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
  await page.locator('#tM').fill('02');
  await page.locator('#timerToggle').click();
  await page.clock.runFor(1234);
  await page.reload();
  await waitText('#timerToggle', 'Pause');
  await page.locator('#timerToggle').click();
  await waitText('#timerToggle', 'Resume');
  const savedPause = await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-timer')));
  assert.equal(savedPause.mode, 'paused');
  await page.reload();
  await waitText('#timerToggle', 'Resume');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-timer')).remainingMs), savedPause.remainingMs);
  await page.evaluate(() => localStorage.setItem('knickknacks-timer', JSON.stringify({mode:'running', deadline:Date.now()-1000, remainingMs:1000})));
  await page.reload();
  await waitText('#timerToggle', 'Dismiss');
  assert.match(await page.locator('#timerAlertStatus').textContent(), /Missed timer/);
  await page.locator('#timerToggle').click();
  assert.equal(await page.evaluate(() => localStorage.getItem('knickknacks-timer')), null);

  await open('alarm');
  await page.locator('#aH').fill('08');
  await page.locator('#aM').fill('15');
  await page.locator('#alarmToggle').click();
  await waitText('#alarmToggle', 'Cancel Alarm');
  const deadline = await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-alarm')).deadline);
  await page.reload();
  await waitText('#alarmToggle', 'Cancel Alarm');
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('knickknacks-alarm')).deadline), deadline);
  await page.evaluate(() => localStorage.setItem('knickknacks-alarm', JSON.stringify({mode:'active', deadline:Date.now()-1000})));
  await page.reload();
  await waitText('#alarmToggle', 'Dismiss');
  assert.match(await page.locator('#alarmAlertStatus').textContent(), /Missed alarm/);
  await page.locator('#alarmToggle').click();

  await page.close();
  page = await (await browser.newContext()).newPage();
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
} finally {
  await browser.close();
}
