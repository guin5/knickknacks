import { addAlertStatus, enableAudioOnInteraction, ensureAudioContext, notifyAlert, playBeep, readAlertState, requestAlertPermission, saveAlertState } from './audio.js';
import { createFsTipController } from './util.js';

/* --- ALARM --- */
try { (function() {
    const h = document.getElementById('aH'), m = document.getElementById('aM'), ampm = document.getElementById('aAmPm'), btn = document.getElementById('alarmToggle');
    let pollInterval, deadline, mode = 'idle', ringInterval, permissionRequested = false;
    const setStatus = addAlertStatus(document.getElementById('tab-alarm'), 'alarm');
    const tipCtrl = createFsTipController(document.getElementById('alarmFsTip'));

    [h, m].forEach(inp => {
        inp.addEventListener('blur', () => {
            if (!inp.value) inp.value = '00';
            else if (Number.isInteger(inp.valueAsNumber)) inp.value = String(inp.valueAsNumber).padStart(2, '0');
        });
        inp.addEventListener('input', () => { if(inp.value.length > 2) inp.value = inp.value.slice(-2); });
    });

    function updateMode(nextMode) {
        mode = nextMode;
        h.disabled = m.disabled = ampm.disabled = mode !== 'idle';
        btn.textContent = {idle:'Set Alarm', active:'Cancel Alarm', ringing:'Stop Alarm', missed:'Dismiss'}[mode];
        if (mode === 'active') tipCtrl.show();
        else tipCtrl.hide();
        saveAlertState('alarm', mode === 'idle' ? null : {mode, deadline});
    }

    function finishAlarm(missed = false) {
        clearInterval(pollInterval);
        if (missed) {
            updateMode('missed');
            setStatus('Missed alarm. The alarm time passed while this page was unavailable.');
            return;
        }
        updateMode('ringing');
        setStatus(Date.now() - deadline > 2000 ? 'Alarm ringing. The alert may have been delayed.' : 'Alarm ringing!');
        playBeep();
        ringInterval = setInterval(playBeep, 1200);
        notifyAlert('Alarm Ringing!');
    }

    function checkAlarm() {
        if (mode === 'active' && Date.now() >= deadline) finishAlarm();
    }

    function cancelAlarm() {
        clearInterval(pollInterval);
        clearInterval(ringInterval);
        updateMode('idle');
        setStatus('');
    }

    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAlarm(); });

    btn.addEventListener('click', () => {
        if (!permissionRequested) { requestAlertPermission(); permissionRequested = true; }
        ensureAudioContext();

        if (mode !== 'idle') { cancelAlarm(); return; }
        const hour = h.valueAsNumber, minute = m.valueAsNumber;
        if (!h.reportValidity() || !m.reportValidity() || !Number.isInteger(hour) || !Number.isInteger(minute)) return;

        const now = Date.now();
        const next = new Date(now);
        const targetHour = hour % 12 + (ampm.value === 'PM' ? 12 : 0);
        next.setHours(targetHour, minute, 0, 0);
        if (next.getTime() <= now) {
            next.setDate(next.getDate() + 1);
            next.setHours(targetHour, minute, 0, 0);
        }
        deadline = next.getTime();
        updateMode('active');
        pollInterval = setInterval(checkAlarm, 1000);
    });

    const saved = readAlertState('alarm');
    if (saved && ['active', 'ringing', 'missed'].includes(saved.mode) && Number.isFinite(saved.deadline)) {
        deadline = saved.deadline;
        const restored = new Date(deadline);
        const hour = restored.getHours();
        h.value = String(hour % 12 || 12).padStart(2, '0');
        m.value = String(restored.getMinutes()).padStart(2, '0');
        ampm.value = hour >= 12 ? 'PM' : 'AM';

        if (saved.mode !== 'active' || deadline <= Date.now()) finishAlarm(true);
        else {
            updateMode('active');
            enableAudioOnInteraction();
            setStatus('Alarm restored. Interact with the page to enable sound again if needed.');
            pollInterval = setInterval(checkAlarm, 1000);
        }
    }
})(); } catch (e) { console.error('Alarm failed to init', e); }
