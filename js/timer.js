import { ensureAudioContext, playBeep } from './audio.js';
import { createFsTipController } from './util.js';

/* --- TIMER --- */
try { (function() {
  let remainingMs = 0, deadline = 0, tickTimeout, running = false, alarmInterval = null, permissionRequested = false;
  const btn = document.getElementById('timerToggle'), tH = document.getElementById('tH'), tM = document.getElementById('tM'), tS = document.getElementById('tS');
  const tabTimer = document.getElementById('tab-timer');
  const timerInputs = document.getElementById('timerInputs');
  const timerFsBtn = document.getElementById('timerFsBtn');

  const tipCtrl = createFsTipController(document.getElementById('timerFsTip'));

  function syncFullscreenButton() {
    if (timerFsBtn) timerFsBtn.disabled = !running && !document.fullscreenElement?.contains(tabTimer);
  }
  document.addEventListener('fullscreenchange', syncFullscreenButton);

  timerInputs.addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) return;
    if (running) { tabTimer.classList.toggle('simple-mode'); tipCtrl.hide(); }
  });
  tabTimer.addEventListener('click', (e) => {
    if (tabTimer.classList.contains('simple-mode') && !timerInputs.contains(e.target) && !e.target.closest('.time-controls') && !e.target.closest('.controls-row')) {
      tabTimer.classList.remove('simple-mode');
    }
  });

  [tH, tM, tS].forEach(inp => {
      inp.addEventListener('blur', () => { if(!inp.value) inp.value = '00'; else inp.value = String(parseInt(inp.value)).padStart(2, '0'); });
      inp.addEventListener('input', () => {
          if (inp.value.length > 2) inp.value = inp.value.slice(-2);
          remainingMs = 0;
      });
      inp.addEventListener('keydown', e => {
          if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
          e.preventDefault();
          startTimer();
      });
  });

  function setInputsReadonly(isRO) { tH.disabled = isRO; tM.disabled = isRO; tS.disabled = isRO; }
  
  function stopAlarm() {
      clearInterval(alarmInterval); alarmInterval = null; btn.textContent = 'Start'; running = false;
      tH.value = '00'; tM.value = '00'; tS.value = '00';
      syncFullscreenButton();
  }

  function updateTimer() {
      clearTimeout(tickTimeout);
      remainingMs = Math.max(0, deadline - Date.now());
      const seconds = Math.ceil(remainingMs / 1000);
      tH.value = String(Math.floor(seconds / 3600)).padStart(2, '0');
      tM.value = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
      tS.value = String(seconds % 60).padStart(2, '0');
      if (remainingMs > 0) {
          tickTimeout = setTimeout(updateTimer, remainingMs - (seconds - 1) * 1000);
          return;
      }

      running = false;
      setInputsReadonly(false);
      btn.textContent = 'Stop Alarm';
      syncFullscreenButton();
      tipCtrl.hide();
      playBeep();
      alarmInterval = setInterval(playBeep, 1200);
      if ('Notification' in window && Notification.permission === 'granted') new Notification("Timer finished!");
  }

  function pauseTimer() {
      updateTimer();
      if (!running) return;
      clearTimeout(tickTimeout);
      btn.textContent = 'Resume';
      running = false;
      setInputsReadonly(false);
      syncFullscreenButton();
      tipCtrl.hide();
  }

  function resumeTimer() {
      if (remainingMs === 0) {
          const seconds = Number(tH.value) * 3600 + Number(tM.value) * 60 + Number(tS.value);
          if (!Number.isFinite(seconds) || seconds <= 0) return;
          remainingMs = seconds * 1000;
      }
      deadline = Date.now() + remainingMs;
      running = true;
      btn.textContent = 'Pause';
      setInputsReadonly(true);
      syncFullscreenButton();
      tipCtrl.show();
      updateTimer();
  }

  function startTimer() {
      if (!permissionRequested && 'Notification' in window) { Notification.requestPermission(); permissionRequested = true; }
      ensureAudioContext();
      if (alarmInterval) { stopAlarm(); return; }
      if (running) { pauseTimer(); return; }
      resumeTimer();
  }

  btn.addEventListener('click', startTimer);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && running) updateTimer(); });
  document.getElementById('timerReset').addEventListener('click', () => { 
      clearTimeout(tickTimeout); if(alarmInterval) clearInterval(alarmInterval); alarmInterval = null;
      running = false; remainingMs = 0; btn.textContent = 'Start'; setInputsReadonly(false);
      tH.value = '00'; tM.value = '00'; tS.value = '00';
      syncFullscreenButton();
      tipCtrl.hide();
  });
})(); } catch (e) { console.error('Timer failed to init', e); }
