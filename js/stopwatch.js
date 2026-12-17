import { createFsTipController } from './util.js';

try { (function() {
  let started = 0, elapsed = 0, interval, running = false, active = false, laps = [];
  const big = document.getElementById('swBig'), bTog = document.getElementById('swToggle'), lst = document.getElementById('swLaps');
  const tabSW = document.getElementById('tab-stopwatch');
  const tipCtrl = createFsTipController(document.getElementById('swFsTip'));

  function fmt(ms) {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const pad = value => String(value).padStart(2, '0');
    const clock = `${pad(Math.floor(totalSeconds / 60) % 60)}:${pad(totalSeconds % 60)}.${pad(Math.floor(ms / 10) % 100)}`;
    return hours ? `${pad(hours)}:${clock}` : clock;
  }

  // Hidden panels stop repainting. The monotonic clock keeps the running interval independent of frames.
  function currentElapsed() {
    return running ? elapsed + performance.now() - started : elapsed;
  }

  function refresh() { big.textContent = fmt(currentElapsed()); }

  function syncRefresh() {
    clearInterval(interval);
    if (!active || document.hidden) return;
    refresh();
    if (running) interval = setInterval(refresh, 47);
  }

  window.addEventListener('toolchange', event => {
    active = event.detail === 'stopwatch';
    syncRefresh();
  });
  document.addEventListener('visibilitychange', syncRefresh);

  bTog.addEventListener('click', () => {
    if (running) {
      elapsed = currentElapsed();
      running = false;
      bTog.textContent = 'Resume';
      tipCtrl.hide();
    } else {
      started = performance.now();
      running = true;
      bTog.textContent = 'Stop';
      tipCtrl.show();
    }
    syncRefresh();
  });
  document.getElementById('swLap').addEventListener('click', () => {
    if (!running) return;
    const lap = currentElapsed();
    laps.unshift(lap);
    lst.innerHTML = laps.map((l,i) => `<div><span>Lap ${laps.length-i}</span><span>${fmt(l)}</span></div>`).join('');
    big.textContent = fmt(lap);
  });
  document.getElementById('swReset').addEventListener('click', () => {
    running = false;
    elapsed = 0;
    laps = [];
    bTog.textContent = 'Start';
    lst.replaceChildren();
    tipCtrl.hide();
    syncRefresh();
  });
  big.addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) return;
    if (running || tabSW.classList.contains('simple-mode')) { tabSW.classList.toggle('simple-mode'); tipCtrl.hide(); }
  });
  tabSW.addEventListener('click', (e) => {
    if (tabSW.classList.contains('simple-mode') && e.target !== big && !e.target.closest('.time-controls, .controls-row')) {
      tabSW.classList.remove('simple-mode');
    }
  });
})(); } catch (e) { console.error('Stopwatch failed to init', e); }
