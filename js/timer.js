import { addAlertStatus, enableAudioOnInteraction, ensureAudioContext, notifyAlert, playBeep, readAlertState, requestAlertPermission, saveAlertState } from './audio.js';
import { createFsTipController } from './util.js';

/* --- TIMER --- */
try { (function() {
  let remainingMs = 0, deadline = 0, tickTimeout, mode = 'idle', alarmInterval, permissionRequested = false;
  const btn = document.getElementById('timerToggle'), tH = document.getElementById('tH'), tM = document.getElementById('tM'), tS = document.getElementById('tS');
  const tabTimer = document.getElementById('tab-timer');
  const timerInputs = document.getElementById('timerInputs');
  const timerFsBtn = document.getElementById('timerFsBtn');
  const tipCtrl = createFsTipController(document.getElementById('timerFsTip'));
  const setStatus = addAlertStatus(tabTimer, 'timer');
  const inputs = [tH, tM, tS];

  function syncFullscreenButton() {
    if (timerFsBtn) timerFsBtn.disabled = mode !== 'running' && !document.fullscreenElement?.contains(tabTimer);
  }
  document.addEventListener('fullscreenchange', syncFullscreenButton);

  function renderTime() {
    const seconds = Math.ceil(remainingMs / 1000);
    tH.value = String(Math.floor(seconds / 3600)).padStart(2, '0');
    tM.value = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
    tS.value = String(seconds % 60).padStart(2, '0');
  }

  function updateMode(nextMode) {
    mode = nextMode;
    inputs.forEach(input => { input.disabled = mode === 'running' || mode === 'ringing' || mode === 'missed'; });
    btn.textContent = {idle: 'Start', running: 'Pause', paused: 'Resume', ringing: 'Stop Alarm', missed: 'Dismiss'}[mode];
    syncFullscreenButton();
    if (mode === 'running') tipCtrl.show();
    else tipCtrl.hide();
    saveAlertState('timer', mode === 'idle' ? null : {mode, deadline, remainingMs});
  }

  timerInputs.addEventListener('click', (e) => {
    e.stopPropagation();
    if (document.fullscreenElement) return;
    if (mode === 'running') { tabTimer.classList.toggle('simple-mode'); tipCtrl.hide(); }
  });
  tabTimer.addEventListener('click', (e) => {
    if (tabTimer.classList.contains('simple-mode') && !timerInputs.contains(e.target) && !e.target.closest('.time-controls') && !e.target.closest('.controls-row')) {
      tabTimer.classList.remove('simple-mode');
    }
  });

  inputs.forEach(inp => {
    inp.addEventListener('blur', () => {
      if (!inp.value) inp.value = '00';
      else if (Number.isInteger(inp.valueAsNumber)) inp.value = String(inp.valueAsNumber).padStart(2, '0');
    });
    inp.addEventListener('input', () => {
      if (inp.value.length > 2) inp.value = inp.value.slice(-2);
      remainingMs = 0;
      if (mode === 'paused') updateMode('idle');
    });
    inp.addEventListener('keydown', e => {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
      e.preventDefault();
      startTimer();
    });
  });

  function resetTimer() {
    clearTimeout(tickTimeout);
    clearInterval(alarmInterval);
    remainingMs = 0;
    deadline = 0;
    renderTime();
    updateMode('idle');
    setStatus('');
  }

  function finishTimer(missed = false) {
    remainingMs = 0;
    renderTime();
    if (missed) {
      updateMode('missed');
      setStatus('Missed timer alert. The timer ended while this page was unavailable.');
      return;
    }
    updateMode('ringing');
    setStatus(Date.now() - deadline > 2000 ? 'Timer finished. The alert may have been delayed.' : 'Timer finished!');
    playBeep();
    alarmInterval = setInterval(playBeep, 1200);
    notifyAlert('Timer finished!');
  }

  function updateTimer() {
    clearTimeout(tickTimeout);
    if (mode !== 'running') return;
    remainingMs = Math.max(0, deadline - Date.now());
    renderTime();
    if (remainingMs > 0) {
      const seconds = Math.ceil(remainingMs / 1000);
      tickTimeout = setTimeout(updateTimer, remainingMs - (seconds - 1) * 1000);
      return;
    }
    finishTimer();
  }

  function pauseTimer() {
    updateTimer();
    if (mode !== 'running') return;
    clearTimeout(tickTimeout);
    updateMode('paused');
  }

  function resumeTimer() {
    if (mode !== 'paused') {
      if (!inputs.every(inp => inp.reportValidity() && Number.isInteger(inp.valueAsNumber))) return;
      const seconds = Number(tH.value) * 3600 + Number(tM.value) * 60 + Number(tS.value);
      if (seconds <= 0) return;
      remainingMs = seconds * 1000;
    }
    deadline = Date.now() + remainingMs;
    updateMode('running');
    setStatus('');
    updateTimer();
  }

  function startTimer() {
    if (!permissionRequested) { requestAlertPermission(); permissionRequested = true; }
    ensureAudioContext();
    if (mode === 'ringing' || mode === 'missed') { resetTimer(); return; }
    if (mode === 'running') { pauseTimer(); return; }
    resumeTimer();
  }

  btn.addEventListener('click', startTimer);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) updateTimer(); });
  document.getElementById('timerReset').addEventListener('click', resetTimer);

  const saved = readAlertState('timer');
  if (saved && ['running', 'paused', 'ringing', 'missed'].includes(saved.mode) && Number.isFinite(saved.deadline) && Number.isFinite(saved.remainingMs)) {
    deadline = saved.deadline;
    remainingMs = saved.remainingMs;
    if (saved.mode === 'ringing' || saved.mode === 'missed' || (saved.mode === 'running' && deadline <= Date.now())) {
      finishTimer(true);
    } else {
      updateMode(saved.mode);
      if (mode === 'running') {
        enableAudioOnInteraction();
        setStatus('Timer restored. Interact with the page to enable sound again if needed.');
        updateTimer();
      } else renderTime();
    }
  }
})(); } catch (e) { console.error('Timer failed to init', e); }
