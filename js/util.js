export const PDF_LIB_URL = './vendor/pdf-lib.min.js';
export const PDF_JS_URL = './vendor/pdf.js';
export const SORTABLE_URL = './vendor/Sortable.min.js';
export const JSZIP_URL = './vendor/jszip.min.js';
export function configurePdfWorker() {
  pdfjsLib.GlobalWorkerOptions.workerSrc = './vendor/pdf.worker.min.mjs';
}

const scripts = new Map();
export function loadScript(url) {
  if (scripts.has(url)) return scripts.get(url);
  const pending = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      clearTimeout(timer);
      script.remove();
      scripts.delete(url);
      reject(new Error('Failed to load ' + url));
    };
    const timer = setTimeout(fail, 20000);
    script.src = url;
    script.onerror = fail;
    script.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    document.head.appendChild(script);
  });
  scripts.set(url, pending);
  if (url === PDF_JS_URL && location.protocol === 'file:') {
    const local = pending.then(() => loadScript('./vendor/pdf-local-worker.js'))
      .catch(error => { scripts.delete(url); throw error; });
    scripts.set(url, local);
    return local;
  }
  return pending;
}
export function loadScripts(urls, { sequential = false } = {}) {
  // Some browser libraries capture their dependencies when the script executes.
  return sequential
    ? urls.reduce((previous, url) => previous.then(() => loadScript(url)), Promise.resolve())
    : Promise.all(urls.map(loadScript));
}

export function setToolStatus(prefix, message = '', { state = 'working', value = null, max = 1, retry = false } = {}) {
  const status = document.getElementById(`${prefix}Status`);
  status.hidden = !message;
  status.dataset.state = state;
  status.querySelector('.tool-status-message').textContent = message;
  status.querySelector('.tool-retry').hidden = !retry;
  const progress = status.querySelector('progress');
  progress.hidden = !message || state === 'error' || state === 'success';
  progress.max = Math.max(1, max);
  if (value === null) progress.removeAttribute('value');
  else progress.value = value;
}

export function setFileToolBusy(prefix, busy, { disabled = busy } = {}) {
  document.getElementById(`${prefix}Dropzone`).setAttribute('aria-busy', String(busy));
  document.getElementById(`${prefix}FileInput`).disabled = disabled;
  document.getElementById(`${prefix}BrowseBtn`).disabled = disabled;
}

export function yieldToBrowser() { return new Promise(resolve => setTimeout(resolve, 0)); }

// --- Hardware-aware file-size limits ---
// All file processing happens client-side, so oversized files blow up RAM
// (full ArrayBuffer + decoded bitmaps) and CPU (parse/render), which
// freezes or crashes the tab. We scale caps to the device's reported RAM
// (navigator.deviceMemory is Chromium-only; fall back to a safe 4 GB).
function getDeviceRamGB() { return (navigator.deviceMemory && navigator.deviceMemory > 0) ? navigator.deviceMemory : 4; }
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
const RAM_GB = getDeviceRamGB();

// Convert/Files tab: keep the enforced cap aligned with the upload instructions.
export const MAX_CONVERT_MB = 50;
// Merge/Reorder PDF tab: held decompressed in memory by two libs.
export const MAX_MERGE_MB = clamp(Math.round(RAM_GB * 25), 50, 200);
// Raster images: cap decoded pixel count so the bitmap/canvas fit in RAM.
export const MAX_RASTER_MP = clamp(Math.round(RAM_GB * 30), 25, 200);

// Returns an error string if `file` exceeds `maxMb`, otherwise null.
export function checkFileSize(file, maxMb) {
  const maxBytes = maxMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return `File is ${formatBytes(file.size)} — the limit for this tool is ${maxMb} MB. Try a smaller file.`;
  }
  return null;
}

export function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
}
export function escapeHtml(str) { const d = document.createElement('div'); d.textContent = str; return d.innerHTML; }
export function getExt(filename) { return filename.toLowerCase().split('.').pop() || ''; }
export function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function createFsTipController(fsTipEl) {
  let fsTipTimer = null;
  return {
    show() {
      if (!fsTipEl) return;
      fsTipEl.hidden = false;
      clearTimeout(fsTipTimer);
      fsTipTimer = setTimeout(() => { fsTipEl.hidden = true; }, 4000);
    },
    hide() {
      if (fsTipEl) fsTipEl.hidden = true;
      clearTimeout(fsTipTimer);
    },
  };
}

export function wireDropzone(drop, input, btn, cb) {
  drop.addEventListener('click', e => { if (!input.disabled && e.target !== input) input.click(); });
  btn.addEventListener('click', e => { e.stopPropagation(); if (!input.disabled) input.click(); });
  drop.addEventListener('dragover', e => { e.preventDefault(); if (!input.disabled) drop.classList.add('dragover'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('dragover'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('dragover'); if (!input.disabled && e.dataTransfer.files.length) cb(e.dataTransfer.files); });
  input.addEventListener('change', e => { if (!input.disabled && e.target.files.length) cb(e.target.files); input.value = ''; });
}

export function wireTimeInput(input) {
  input.addEventListener('input', () => {
    if (input.value.length > 2) input.value = input.value.slice(-2);
  });
  input.addEventListener('blur', () => {
    if (!input.value) input.value = '00';
    else if (Number.isInteger(input.valueAsNumber)) input.value = String(input.valueAsNumber).padStart(2, '0');
  });
}
