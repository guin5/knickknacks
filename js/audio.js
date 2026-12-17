// Timer and Alarm share a mute state and one context. Resume it from a user gesture
// because browsers can suspend audio created before interaction.
let audioCtx, isMuted = false;
document.querySelectorAll('.muteToggle').forEach(btn => {
    btn.addEventListener('click', () => {
        isMuted = !isMuted;
        if (!isMuted) ensureAudioContext();
        document.querySelectorAll('.muteToggle').forEach(b => b.classList.toggle('muted', isMuted));
        document.querySelectorAll('.icon-unmuted').forEach(el => { isMuted ? el.setAttribute('hidden','') : el.removeAttribute('hidden'); });
        document.querySelectorAll('.icon-muted').forEach(el => { !isMuted ? el.setAttribute('hidden','') : el.removeAttribute('hidden'); });
    });
});

export function ensureAudioContext() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    } catch { return null; }
    return audioCtx;
}

export function enableAudioOnInteraction() {
    document.addEventListener('click', ensureAudioContext, {once: true});
}

export function playBeep() {
    if (isMuted) return;
    const ctx = ensureAudioContext();
    if (!ctx || ctx.state !== "running") return;

    const playOsc = (freq, time, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + time);
        gain.gain.setValueAtTime(0.1, ctx.currentTime + time);
        osc.start(ctx.currentTime + time); osc.stop(ctx.currentTime + time + dur);
    };
    playOsc(880, 0, 0.2); playOsc(880, 0.3, 0.2); playOsc(1100, 0.6, 0.4);
}

export function readAlertState(tool) {
    try { return JSON.parse(localStorage.getItem(`knickknacks-${tool}`)); }
    catch { return null; }
}

export function saveAlertState(tool, state) {
    try {
        const key = `knickknacks-${tool}`;
        if (state) localStorage.setItem(key, JSON.stringify(state));
        else localStorage.removeItem(key);
    } catch { /* Alerts remain active in this page without storage. */ }
}

export function addAlertStatus(panel, tool) {
    const note = document.createElement('p');
    note.className = 'hint-text';
    note.textContent = 'Keep this page open and sound enabled. Suspended or closed pages cannot guarantee a timely alert.';
    const status = document.createElement('p');
    status.className = 'hint-text';
    status.id = tool + 'AlertStatus';
    status.setAttribute('role', 'status');
    status.hidden = true;
    panel.querySelector('.controls-row').after(status, note);
    return message => {
        status.textContent = message;
        status.hidden = !message;
    };
}

export function requestAlertPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
        try { Notification.requestPermission()?.catch(() => {}); } catch {}
    }
}

export function notifyAlert(message) {
    if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification(message); } catch {}
    }
}
