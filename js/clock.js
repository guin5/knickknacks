import { createFsTipController } from './util.js';

try { (function() {
  const big = document.getElementById('clockBig');
  const zoneEl = document.getElementById('clockZone');
  const dateEl = document.getElementById('clockDate');
  const worldEl = document.getElementById('clockWorld');
  const tabClock = document.getElementById('tab-clock');
  const timeOptions = {hour:'2-digit', minute:'2-digit', hour12:true};
  const zones = [
    {l:'New York',t:'America/New_York'},
    {l:'London',t:'Europe/London'},
    {l:'Delhi',t:'Asia/Kolkata'},
    {l:'Tokyo',t:'Asia/Tokyo'}
  ];
  let localFormat, dateFormat, localZoneLabel;

  // Construct Intl formatters on first use and reuse them across ticks and zone changes in the UI.
  function initializeFormats() {
    if (localFormat) return;
    localFormat = new Intl.DateTimeFormat('en-US', {...timeOptions, second:'2-digit'});
    dateFormat = new Intl.DateTimeFormat('en-US', {weekday:'long',month:'long',day:'numeric',year:'numeric'});
    localZoneLabel = localFormat.resolvedOptions().timeZone.split('/').pop().replace(/_/g, ' ');
    for (const zone of zones) {
      zone.minuteFormat = new Intl.DateTimeFormat('en-US', {...timeOptions, timeZone: zone.t});
      zone.secondFormat = new Intl.DateTimeFormat('en-US', {...timeOptions, timeZone: zone.t, second:'2-digit'});
    }
  }
  const tipCtrl = createFsTipController(document.getElementById('clockFsTip'));

  worldEl.innerHTML = zones.map((x,i) => `<div class="world-chip" data-idx="${i}" title="Click to enlarge"><span class="world-time"></span><span class="world-label">${x.l}</span></div>`).join('');
  const worldTimes = worldEl.querySelectorAll('.world-time');
  const timeNode = big.firstChild;
  const ampmEl = big.querySelector('.ampm');
  let enlarged = null;
  let active = false, tickInterval, lastMinute = -1;

  function tk() {
    initializeFormats();
    const now = new Date();
    const [time, period] = (enlarged?.secondFormat || localFormat).format(now).split(/\s+/);
    timeNode.nodeValue = time;
    ampmEl.textContent = period;
    zoneEl.textContent = enlarged?.l || localZoneLabel;

    const minute = Math.floor(now.getTime() / 60000);
    if (minute === lastMinute) return;
    lastMinute = minute;
    dateEl.textContent = dateFormat.format(now);
    zones.forEach((zone, i) => { worldTimes[i].textContent = zone.minuteFormat.format(now); });
  }

  function syncRefresh() {
    clearInterval(tickInterval);
    if (!active || document.hidden) return;
    tk();
    tickInterval = setInterval(tk, 1000);
  }

  window.addEventListener('toolchange', event => {
    const entering = !active && event.detail === 'clock';
    active = event.detail === 'clock';
    if (entering) tipCtrl.show();
    else if (!active) tipCtrl.hide();
    syncRefresh();
  });
  document.addEventListener('visibilitychange', syncRefresh);

  big.addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) return;
    tipCtrl.hide();
    tabClock.classList.toggle('simple-mode');
    enlarged = null;
    tk();
  });

  tabClock.addEventListener('click', (e) => {
    if (tabClock.classList.contains('simple-mode') && e.target !== big && !e.target.closest('.world-chip') && !e.target.closest('.time-controls')) {
      tabClock.classList.remove('simple-mode');
      enlarged = null;
      tk();
    }
  });

  worldEl.addEventListener('click', (e) => {
    const chip = e.target.closest('.world-chip');
    if (!chip) return;
    enlarged = zones[Number(chip.dataset.idx)];
    tabClock.classList.add('simple-mode');
    tk();
  });
})(); } catch (e) { console.error('Clock failed to init', e); }
