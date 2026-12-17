import {
  checkFileSize, configurePdfWorker, formatBytes, getExt, JSZIP_URL, loadScript,
  MAX_CONVERT_MB, MAX_RASTER_MP, PDF_JS_URL, PDF_LIB_URL, setFileToolBusy,
  setToolStatus, triggerDownload, wireDropzone, yieldToBrowser
} from './util.js';

class ConversionDependencyError extends Error {}

async function loadConverterScript(url) {
  try {
    await loadScript(url);
  } catch (cause) {
    throw new ConversionDependencyError('Could not load a conversion library. Check your connection and retry.', { cause });
  }
}

/* --- CONVERT FILES --- */
try { (function() {
  let curr = null, sizes = {}, bmpCache = null;
  let fileVersion = 0;
  let videoJob, videoRetry;
  const info = document.getElementById('cvFileInfo'), acts = document.getElementById('cvActions'), err = document.getElementById('cvError');
  const retry = document.querySelector('#cvStatus .tool-retry');
  const RASTER = ['png','jpg','jpeg','webp','bmp','gif','ico','tif','tiff','heic','heif'];
  const VIDEO = ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi', 'mpeg', 'mpg'];
  const videoTargets = [
    { fmt: 'mp4', label: 'Convert to MP4' },
    { fmt: 'webm', label: 'Convert to WebM' },
    { fmt: 'mp3', label: 'Extract Audio (MP3)' },
  ];

  function clearError() { err.hidden = true; }
  function showError(msg) { err.hidden = false; err.textContent = msg; }

  // Which output formats a given input extension can target.
  // fallow-ignore-next-line complexity
  function targetsFor(ext) {
    if (RASTER.includes(ext)) return [{ fmt:'png', label:'PNG' }, { fmt:'jpeg', label:'JPEG' }, { fmt:'webp', label:'WEBP' }];
    if (ext === 'pdf') return [{ fmt:'md', label:'MD' }, { fmt:'txt', label:'TXT' }];
    if (ext === 'txt' || ext === 'md') return [{ fmt:'pdf', label:'PDF' }];
    if (ext === 'html' || ext === 'htm' || ext === 'docx') return [{ fmt:'txt', label:'TXT' }, { fmt:'md', label:'MD' }, { fmt:'pdf', label:'PDF' }];
    if (ext === 'xlsx') return [{ fmt:'csv', label:'CSV' }, { fmt:'txt', label:'TXT' }];
    if (ext === 'pptx') return [{ fmt:'txt', label:'TXT' }, { fmt:'md', label:'MD' }];
    return [];
  }

  /* --- raster --- */
  async function getBitmap(f) {
    if (bmpCache && bmpCache.file === f) return bmpCache.bmp;
    const ext = getExt(f.name); let blob = f;
    if (ext === 'heic' || ext === 'heif') {
      await loadConverterScript('https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js');
      blob = [].concat(await heic2any({ blob: f, toType: 'image/png' }))[0];
    } else if (ext === 'tif' || ext === 'tiff') blob = await tiffToBlob(f);
    const bmp = await createImageBitmap(blob);
    if (curr === f) bmpCache = { file: f, bmp };
    return bmp;
  }
  async function tiffToBlob(f) {
    await loadConverterScript('https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js');
    const buf = new Uint8Array(await f.arrayBuffer()), ifds = UTIF.decode(buf);
    UTIF.decodeImage(buf, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]);
    const c = document.createElement('canvas'); c.width = ifds[0].width; c.height = ifds[0].height;
    const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height);
    img.data.set(rgba); ctx.putImageData(img, 0, 0);
    return await new Promise(r => c.toBlob(r, 'image/png'));
  }
  async function rasterTo(fmt, f) {
    const bmp = await getBitmap(f), c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d');
    if (fmt === 'jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(bmp, 0, 0);
    const blob = await new Promise(r => c.toBlob(r, 'image/' + fmt, 0.92));
    if (!blob) throw new Error('This browser cannot encode ' + fmt.toUpperCase());
    return blob;
  }

  /* --- text / markup --- */
  async function pdfPages(f) {
    await loadConverterScript(PDF_JS_URL);
    configurePdfWorker();
    const doc = await pdfjsLib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, pages = [];
    for (let i = 1; i <= doc.numPages; i++) {
      let p = ''; (await (await doc.getPage(i)).getTextContent()).items.forEach(it => p += (p && !p.endsWith(' ') ? ' ' : '') + it.str);
      pages.push(p);
    }
    return pages;
  }
  async function docxHtml(f) {
    await loadConverterScript('https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js');
    return (await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value;
  }
  async function htmlOf(f, ext) {
    if (ext === 'html' || ext === 'htm') return await f.text();
    if (ext === 'docx') return await docxHtml(f);
    throw new Error('Not an HTML source');
  }
  function stripHtml(html) {
    const d = document.createElement('div'); d.innerHTML = html;
    d.querySelectorAll('br').forEach(e => e.replaceWith('\n'));
    d.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article').forEach(e => { e.appendChild(document.createTextNode('\n')); });
    return (d.textContent || '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
  }
  let _td;
  async function toMd(html) {
    if (!_td) { await loadConverterScript('https://cdn.jsdelivr.net/npm/turndown@7.2.0/dist/turndown.min.js'); _td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }); }
    return _td.turndown(html);
  }
  async function pptxText(f) {
    await loadConverterScript(JSZIP_URL);
    const zip = await JSZip.loadAsync(await f.arrayBuffer());
    const slides = Object.keys(zip.files).filter(n => /ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a, b) => +a.match(/slide(\d+)/)[1] - +b.match(/slide(\d+)/)[1]);
    const out = [];
    for (const s of slides) {
      const xml = await zip.files[s].async('string');
      const runs = xml.match(/<a:t>([\s\S]*?)<\/a:t>/g) || [];
      out.push(runs.map(x => x.replace(/<a:t>|<\/a:t>/g, '')).join(' ').trim());
    }
    return out.map((t, i) => `## Slide ${i + 1}\n\n${t}`).join('\n\n');
  }
  async function xlsxText(f, asCsv) {
    await loadConverterScript('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js');
    const wb = XLSX.read(await f.arrayBuffer(), { type: 'array' }), out = [];
    wb.SheetNames.forEach(n => {
      out.push('# ' + n);
      XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })
        .forEach(r => out.push(r.join(asCsv ? ',' : '\t')));
    });
    return out.join('\n');
  }

  async function textToPdf(text) {
    await loadConverterScript(PDF_LIB_URL);
    const doc = await PDFLib.PDFDocument.create(), font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
    const size = 12, lineH = 16, margin = 40, maxW = 595 - margin * 2;
    let page = doc.addPage([595, 842]), y = page.getHeight() - margin, line = '';
    const newPage = () => { page = doc.addPage([595, 842]); y = page.getHeight() - margin; };
    for (const w of text.split(/\s+/)) {
      const test = line ? line + ' ' + w : w;
      if (font.widthOfTextAtSize(test, size) > maxW) {
        page.drawText(line, { x: margin, y, size, font, maxWidth: maxW, lineHeight: lineH });
        y -= lineH; line = w;
        if (y < margin) newPage();
      } else line = test;
    }
    if (line) page.drawText(line, { x: margin, y, size, font, maxWidth: maxW, lineHeight: lineH });
    return new Blob([await doc.save()], { type: 'application/pdf' });
  }

  /* --- per-format producers --- */
  async function produceFromPdf(fmt, f) {
    const pages = await pdfPages(f);
    if (fmt === 'md') return new Blob([pages.map((p, i) => `## Page ${i + 1}\n\n${p}`).join('\n\n')], { type: 'text/markdown' });
    if (fmt === 'txt') return new Blob([pages.map((p, i) => `Page ${i}\n${'-'.repeat(20)}\n${p}`).join('\n\n')], { type: 'text/plain' });
    throw new Error('Unsupported conversion');
  }
  async function produceFromText(fmt, f) {
    if (fmt !== 'pdf') throw new Error('Unsupported conversion');
    return textToPdf(await f.text());
  }
  async function produceFromHtml(fmt, f, ext) {
    const html = await htmlOf(f, ext);
    if (fmt === 'txt') return new Blob([stripHtml(html)], { type: 'text/plain' });
    if (fmt === 'md') return new Blob([await toMd(html)], { type: 'text/markdown' });
    if (fmt === 'pdf') return textToPdf(stripHtml(html));
    throw new Error('Unsupported conversion');
  }
  async function produceFromXlsx(fmt, f) {
    if (fmt === 'csv') return new Blob([await xlsxText(f, true)], { type: 'text/csv' });
    if (fmt === 'txt') return new Blob([await xlsxText(f, false)], { type: 'text/plain' });
    throw new Error('Unsupported conversion');
  }
  async function produceFromPptx(fmt, f) {
    const txt = await pptxText(f);
    if (fmt === 'txt') return new Blob([txt], { type: 'text/plain' });
    if (fmt === 'md') return new Blob([txt], { type: 'text/markdown' });
    throw new Error('Unsupported conversion');
  }
  /* --- single entry point --- */
  async function produce(fmt, f, ext) {
    if (RASTER.includes(ext)) return rasterTo(fmt, f);
    if (ext === 'pdf') return produceFromPdf(fmt, f);
    if (ext === 'txt' || ext === 'md') return produceFromText(fmt, f);
    if (ext === 'html' || ext === 'htm' || ext === 'docx') return produceFromHtml(fmt, f, ext);
    if (ext === 'xlsx') return produceFromXlsx(fmt, f);
    if (ext === 'pptx') return produceFromPptx(fmt, f);
    throw new Error('Unsupported conversion');
  }
  const EXT = { jpeg: 'jpg', png: 'png', webp: 'webp', md: 'md', txt: 'txt', pdf: 'pdf', csv: 'csv' };

  async function downloadVideo(fmt) {
    if (!curr || videoJob) return;
    const job = new AbortController();
    const file = curr;
    const buttons = acts.querySelectorAll('button');
    videoJob = job;
    videoRetry = null;
    clearError();
    buttons.forEach(button => { button.disabled = true; });
    setFileToolBusy('cv', true);
    setToolStatus('cv', 'Loading Video Converter…');
    let video;
    try {
      video = await import('./video.js');
      const output = await video.convertVideo(file, fmt, {
        signal: job.signal,
        onReady: () => setToolStatus('cv', fmt === 'mp3' ? 'Extracting Audio…' : 'Converting Video…'),
      });
      if (job.signal.aborted) return;
      const base = file.name.replace(/\.[^.]+$/, '');
      const suffix = getExt(file.name) === fmt ? '-converted' : '';
      triggerDownload(output, `${base}${suffix}.${fmt}`);
      setToolStatus('cv', 'Download Started', { state: 'success' });
    } catch (error) {
      if (job.signal.aborted) return;
      if (video && error instanceof video.VideoEngineLoadError) {
        videoRetry = fmt;
        setToolStatus('cv', error.message, { state: 'error', retry: true });
      } else {
        setToolStatus('cv');
        showError(error.message || 'Could not process this video.');
      }
    } finally {
      if (videoJob === job) {
        videoJob = null;
        buttons.forEach(button => { button.disabled = false; });
        setFileToolBusy('cv', false);
      }
    }
  }

  async function setFile(f) {
    const version = ++fileVersion;
    videoJob?.abort();
    videoJob = null;
    videoRetry = null;
    curr = f; sizes = {}; bmpCache = null; clearError();
    acts.replaceChildren();
    setToolStatus('cv');
    if (!f) { info.hidden = true; setFileToolBusy('cv', false); return; }
    setFileToolBusy('cv', true);
    try {
      const sizeErr = checkFileSize(f, MAX_CONVERT_MB);
      if (sizeErr) { showError(sizeErr); info.hidden = true; curr = null; return; }
      info.hidden = false;
      document.getElementById('cvFileName').textContent = f.name;
      document.getElementById('cvFileMeta').textContent = formatBytes(f.size);
      setToolStatus('cv', `Reading ${f.name}…`);
      await yieldToBrowser();
      if (version !== fileVersion) return;
      let ext = getExt(f.name);
      if (VIDEO.includes(ext) || f.type.startsWith('video/')) {
        acts.innerHTML = videoTargets.map(({ fmt, label }) =>
          `<button type="button" class="format-btn" data-video-format="${fmt}">${label}</button>`).join('');
        setToolStatus('cv');
        return;
      }
      if (!targetsFor(ext).length) {
        const head = (await f.slice(0, 512).text()).trim().toLowerCase();
        if (/^<!doctype html|<html|<\?xml/.test(head)) ext = 'html';
      }
      if (version !== fileVersion) return;
      const targets = targetsFor(ext);
      if (!targets.length) { showError('Unsupported file type' + (ext ? ` (.${ext})` : '') + '.'); return; }
      if (RASTER.includes(ext)) {
        const bmp = await getBitmap(f);
        if (version !== fileVersion) return;
        const px = bmp.width * bmp.height, maxPx = MAX_RASTER_MP * 1e6;
        if (px > maxPx) {
          const width = bmp.width, height = bmp.height;
          bmp.close(); bmpCache = null; curr = null;
          showError(`Image is ${width}×${height} (${(px / 1e6).toFixed(0)} MP) — the limit for this tool is ${MAX_RASTER_MP} MP. Try a smaller or lower-resolution image.`);
          return;
        }
      }
      let completed = 0, successful = 0, dependencyError;
      acts.innerHTML = targets.map(t => `<button class="format-btn calcing" data-fmt="${t.fmt}" disabled>${t.label}<span class="fmt-size">…</span></button>`).join('');
      setToolStatus('cv', `Preparing Formats… (0/${targets.length})`, { value: 0, max: targets.length });
      await yieldToBrowser();
      if (version !== fileVersion) return;
      await Promise.all(targets.map(async t => {
        const btn = acts.querySelector(`.format-btn[data-fmt="${t.fmt}"]`);
        try {
          const blob = await produce(t.fmt, f, ext);
          if (version !== fileVersion) return;
          sizes[t.fmt] = blob;
          btn.querySelector('.fmt-size').textContent = ' · ' + formatBytes(blob.size);
          successful++;
        } catch (e) {
          if (version !== fileVersion) return;
          btn.querySelector('.fmt-size').textContent = ' · n/a';
          btn.classList.add('failed');
          btn.title = e.message || 'This format could not be prepared.';
          if (e instanceof ConversionDependencyError) dependencyError = e;
        } finally {
          if (version === fileVersion) {
            completed++;
            btn.classList.remove('calcing');
            setToolStatus('cv', `Preparing Formats… (${completed}/${targets.length})`, { value: completed, max: targets.length });
          }
        }
      }));
      if (version !== fileVersion) return;
      acts.querySelectorAll('.format-btn:not(.failed)').forEach(btn => btn.disabled = false);
      if (dependencyError) setToolStatus('cv', dependencyError.message, { state: 'error', retry: true });
      else if (successful) setToolStatus('cv', targets.length === 1 ? 'Format Ready to Download' : `${successful} of ${targets.length} Formats Ready to Download`, { state: 'success' });
      else { setToolStatus('cv'); showError('Could not prepare this file. Try another file or format.'); }
    } catch (e) {
      if (version !== fileVersion) return;
      if (e instanceof ConversionDependencyError) {
        setToolStatus('cv', e.message, { state: 'error', retry: true });
      } else {
        acts.replaceChildren();
        curr = null;
        showError('Could not read this file: ' + (e.message || e));
      }
    } finally {
      if (version === fileVersion) {
        if (!err.hidden) setToolStatus('cv');
        setFileToolBusy('cv', false);
      }
    }
  }

  wireDropzone(document.getElementById('cvDropzone'), document.getElementById('cvFileInput'), document.getElementById('cvBrowseBtn'), files => setFile(files[0]));
  const cvMaxEl = document.querySelector('#cvMaxSize .upload-size');
  if (cvMaxEl) cvMaxEl.textContent = `${MAX_CONVERT_MB} MB`;
  document.getElementById('cvClearBtn').addEventListener('click', () => setFile(null));
  retry.addEventListener('click', () => {
    if (videoRetry) downloadVideo(videoRetry);
    else if (curr) setFile(curr);
  });

  acts.addEventListener('click', e => {
    const videoButton = e.target.closest('button[data-video-format]');
    if (videoButton && !videoButton.disabled) {
      downloadVideo(videoButton.dataset.videoFormat);
      return;
    }
    const btn = e.target.closest('.format-btn');
    if (!btn || btn.disabled || !curr) return;
    const fmt = btn.dataset.fmt, base = curr.name.replace(/\.[^.]+$/, '');
    clearError();
    try {
      triggerDownload(sizes[fmt], `${base}.${EXT[fmt] || fmt}`);
      if (retry.hidden) setToolStatus('cv', 'Download Started', { state: 'success' });
    } catch (error) {
      showError('Download error: ' + error.message);
    }
  });
})(); } catch (e) { console.error('Convert files failed to init', e); throw e; }
