import { ensureAudioContext, playBeep } from './audio.js';
import { createFsTipController } from './util.js';

/* --- ALARM --- */
try { (function() {
    const h = document.getElementById('aH'), m = document.getElementById('aM'), ampm = document.getElementById('aAmPm'), btn = document.getElementById('alarmToggle');
    let intv, deadline, active = false, ringing = false, ringIntv, permissionRequested = false;
    const tipCtrl = createFsTipController(document.getElementById('alarmFsTip'));

    [h, m].forEach(inp => {
        inp.addEventListener('blur', () => { if(!inp.value) inp.value = '00'; else inp.value = String(parseInt(inp.value)).padStart(2, '0'); });
        inp.addEventListener('input', () => { if(inp.value.length > 2) inp.value = inp.value.slice(-2); });
    });

    function setInputsReadonly(isRO) { h.disabled = isRO; m.disabled = isRO; ampm.disabled = isRO; }

    function checkAlarm() {
        if (!active || ringing || Date.now() < deadline) return;
        clearInterval(intv);
        ringing = true;
        btn.textContent = 'Stop Alarm';
        playBeep();
        ringIntv = setInterval(playBeep, 1200);
        if ('Notification' in window && Notification.permission === 'granted') new Notification("Alarm Ringing!");
    }

    document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAlarm(); });

    btn.addEventListener('click', () => {
        if (!permissionRequested && 'Notification' in window) { Notification.requestPermission(); permissionRequested = true; }
        ensureAudioContext();

        if (ringing) {
            clearInterval(ringIntv); ringing = false; active = false;
            btn.textContent = 'Set Alarm'; setInputsReadonly(false);
            tipCtrl.hide();
        } else if (active) {
            clearInterval(intv); active = false;
            btn.textContent = 'Set Alarm'; setInputsReadonly(false);
            tipCtrl.hide();
        } else {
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
            active = true; btn.textContent = 'Cancel Alarm'; setInputsReadonly(true);
            intv = setInterval(checkAlarm, 1000);
            tipCtrl.show();
        }
    });
})(); } catch (e) { console.error('Alarm failed to init', e); }
