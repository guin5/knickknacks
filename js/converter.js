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

try { (function() {
  let curr = null, session;
  // Type detection can finish after a new selection, before a session even exists.
  // Once installed, session identity also guards callbacks from codecs that cannot abort.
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
  function checkPixels(w,h) {
    if (w*h > MAX_RASTER_MP*1e6) throw new Error('Image exceeds the '+MAX_RASTER_MP+' MP limit.');
  }
  function checkJpeg(v) {
    const u = i => v.getUint8(i);
    for (let i=2;i+9<v.byteLength && u(i)===255;) {
      if ([192,193,194,195].includes(u(i+1))) return checkPixels(v.getUint16(i+5),v.getUint16(i+7));
      if (u(i+1)===218) break;
      i+=2+v.getUint16(i+2);
    }
  }

  async function checkHeader(file) {
    const v = new DataView(await file.slice(0,65536).arrayBuffer());
    if (v.byteLength < 26) return;
    switch (v.getUint16(0)) {
      case 0x8950: return checkPixels(v.getUint32(16),v.getUint32(20));
      case 0x4749: return checkPixels(v.getUint16(6,true),v.getUint16(8,true));
      case 0x424d: return checkPixels(v.getUint32(18,true),Math.abs(v.getInt32(22,true)));
      case 0x5249:
        if (v.byteLength >= 30 && v.getUint32(12) === 0x56503858)
          checkPixels(1+(v.getUint32(24,true)&0xffffff),1+(v.getUint32(26,true)>>>8));
        break;
      case 0xffd8:
        return checkJpeg(v);
    }
  }
  async function getBitmap(f) {
    const ext = getExt(f.name); let blob = f;
    if (ext === 'heic' || ext === 'heif') {
      await loadConverterScript('./vendor/heic2any.min.js');
      blob = [].concat(await heic2any({ blob: f, toType: 'image/png' }))[0];
    } else if (ext === 'tif' || ext === 'tiff') blob = await tiffToBlob(f);
    await checkHeader(blob);
    const bmp = await createImageBitmap(blob);
    try { checkPixels(bmp.width,bmp.height); }
    catch (error) { bmp.close(); throw error; }
    return bmp;
  }
  async function tiffToBlob(f) {
    await loadConverterScript('./vendor/pako.min.js');
    await loadConverterScript('./vendor/UTIF.js');
    const buf = new Uint8Array(await f.arrayBuffer()), ifds = UTIF.decode(buf);
    checkPixels(ifds[0].t256?.[0], ifds[0].t257?.[0]);
    UTIF.decodeImage(buf, ifds[0]);
    const rgba = UTIF.toRGBA8(ifds[0]);
    const c = document.createElement('canvas'); c.width = ifds[0].width; c.height = ifds[0].height;
    const ctx = c.getContext('2d'), img = ctx.createImageData(c.width, c.height);
    img.data.set(rgba); ctx.putImageData(img, 0, 0);
    try { return await new Promise(r => c.toBlob(r, 'image/png')); } finally { c.width = 0; }
  }
  async function rasterTo(fmt, bmp) {
    const c = document.createElement('canvas');
    c.width = bmp.width; c.height = bmp.height;
    const ctx = c.getContext('2d');
    if (fmt === 'jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.drawImage(bmp, 0, 0);
    let blob;
    try { blob = await new Promise(r => c.toBlob(r, 'image/' + fmt, 0.92)); } finally { c.width = 0; }
    if (blob?.type !== 'image/' + fmt) throw new Error('This browser cannot encode ' + fmt.toUpperCase());
    return blob;
  }

  /* --- text / markup --- */
  async function pdfPages(f, state) {
    await loadConverterScript(PDF_JS_URL);
    configurePdfWorker();
    const data = new Uint8Array(await f.arrayBuffer());
    state.signal.throwIfAborted();
    const task = pdfjsLib.getDocument({data, isEvalSupported:false});
    const close = () => task.destroy().catch(()=>{});
    state.signal.addEventListener('abort',close,{once:true});
    try {
      let timeout;
      const doc = await Promise.race([
        task.promise,
        new Promise((_,reject) => {
          timeout=setTimeout(()=>reject(new Error('Opening PDF timed out. Try again.')),20000);
        })
      ]).finally(()=>clearTimeout(timeout));
      const pages = [];
      for (let i=1; i<=doc.numPages; i++) {
        state.signal.throwIfAborted();
        const page = await doc.getPage(i);
        const {items} = await page.getTextContent();
        pages.push(items.map(it=>it.str+(it.hasEOL?'\n':' ')).join('').trim());
        page.cleanup();
      }
      return pages;
    } finally {
      state.signal.removeEventListener('abort',close);
      if (!state.signal.aborted) close();
    }
  }
  async function docxHtml(f) {
    await loadConverterScript('./vendor/mammoth.browser.min.js');
    return (await mammoth.convertToHtml({ arrayBuffer: await f.arrayBuffer() })).value;
  }
  async function htmlOf(f, ext) {
    if (ext === 'html' || ext === 'htm') return await f.text();
    if (ext === 'docx') return await docxHtml(f);
    throw new Error('Not an HTML source');
  }
  function stripHtml(html) {
    const template = document.createElement('template'); template.innerHTML = html;
    const d = template.content;
    d.querySelectorAll('br').forEach(e => e.replaceWith('\n'));
    d.querySelectorAll('p,div,li,tr,h1,h2,h3,h4,h5,h6,section,article').forEach(e => { e.appendChild(document.createTextNode('\n')); });
    return (d.textContent || '').replace(/\n{3,}/g, '\n\n').replace(/[ \t]+\n/g, '\n').trim();
  }
  let _td;
  async function toMd(html) {
    if (!_td) { await loadConverterScript('./vendor/turndown.js'); _td = new TurndownService({ headingStyle: 'atx', codeBlockStyle: 'fenced', bulletListMarker: '-' }); }
    const template = document.createElement('template'); template.innerHTML = html;
    return _td.turndown(template.content);
  }
  async function pptxText(f) {
    await loadConverterScript(JSZIP_URL);
    const zip = await JSZip.loadAsync(await f.arrayBuffer());
    const slides = Object.keys(zip.files).filter(n => /ppt\/slides\/slide\d+\.xml$/.test(n))
      .sort((a, b) => +a.match(/slide(\d+)/)[1] - +b.match(/slide(\d+)/)[1]);
    const out = [];
    for (const s of slides) {
      const xml = await zip.files[s].async('string');
      const slide = new DOMParser().parseFromString(xml, 'application/xml');
      const runs = slide.getElementsByTagNameNS('*','t');
      out.push(Array.from(runs,node => node.textContent).join(' ').trim());
    }
    return out.map((t, i) => `## Slide ${i + 1}\n\n${t}`).join('\n\n');
  }
  async function spreadsheet(wb, fmt, sheet) {
    const csv = name => XLSX.utils.sheet_to_csv(wb.Sheets[name]);
    if (fmt === 'txt') return new Blob([wb.SheetNames.map(name =>
      '# '+name+'\n'+XLSX.utils.sheet_to_csv(wb.Sheets[name],{FS:'\t'})).join('\n')],{type:'text/plain'});
    if (sheet >= 0 || wb.SheetNames.length === 1)
      return new Blob([csv(wb.SheetNames[Math.max(0,sheet)])],{type:'text/csv'});
    await loadConverterScript(JSZIP_URL);
    const zip = new JSZip();
    wb.SheetNames.forEach((name,i)=>zip.file((i+1)+'-'+name.replace(/[\\/:*?"<>|]/g,'_')+'.csv',csv(name)));
    return zip.generateAsync({type:'blob'});
  }

  async function textToPdf(text) {
    await Promise.all([PDF_LIB_URL,'./vendor/fontkit.umd.min.js','./vendor/noto.js'].map(loadConverterScript));
    const doc = await PDFLib.PDFDocument.create();
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(window.notoData,{subset:true});
    const supported = new Set(font.getCharacterSet()), widths = new Map();
    let page, y=0;
    function draw(line) {
      if (y<40) { page=doc.addPage([595,842]); y=802; }
      if (line) page.drawText(line,{x:40,y,size:12,font});
      y-=16;
    }
    for (const paragraph of text.replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n')) {
      let line='', width=0;
      for (const ch of paragraph) {
        if (!supported.has(ch.codePointAt(0))) throw new Error('PDF font does not support '+ch+' (U+'+ch.codePointAt(0).toString(16)+').');
        if (!widths.has(ch)) widths.set(ch,font.widthOfTextAtSize(ch,12));
        if (width+widths.get(ch)>515) {
          const split=line.lastIndexOf(' ')+1 || line.length;
          draw(line.slice(0,split));
          line=line.slice(split);
          width=font.widthOfTextAtSize(line,12);
        }
        line+=ch; width+=widths.get(ch);
      }
      draw(line);
    }
    return new Blob([await doc.save()],{type:'application/pdf'});
  }

  function showSheetOptions(state, wb) {
    const select=state.select=document.createElement('select');
    select.setAttribute('aria-label','CSV sheets');
    select.add(new Option('All sheets (ZIP)','-1'));
    wb.SheetNames.forEach((name,i)=>select.add(new Option(name,i)));
    select.onchange=()=>{
      state.results.delete('csv');
      acts.querySelector('[data-fmt=csv] span').textContent='';
    };
    select.disabled = state.pending.has('csv');
    acts.prepend(select);
  }

  async function parse(state) {
    const {file,ext,signal} = state;
    if (RASTER.includes(ext)) {
      const bitmap=await getBitmap(file);
      if (signal.aborted) bitmap.close();
      signal.throwIfAborted();
      return state.bitmap=bitmap;
    }
    if (ext==='pdf') return pdfPages(file,state);
    if (ext==='pptx') return pptxText(file);
    if (ext==='xlsx') {
      await loadConverterScript('./vendor/xlsx.full.min.js');
      const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});
      signal.throwIfAborted();
      if (wb.SheetNames.length>1 && !state.select) {
        showSheetOptions(state, wb);
      }
      return wb;
    }
    if (['html','htm','docx'].includes(ext)) return htmlOf(file,ext);
    return file.text();
  }

  async function produce(state,fmt) {
    const {ext,signal}=state;
    // Parallel output requests share one parse. A rejected promise must be retryable.
    state.parsed ??= parse(state).catch(error=>{state.parsed=null; throw error;});
    const data=await state.parsed;
    signal.throwIfAborted();
    if (RASTER.includes(ext)) return rasterTo(fmt,data);
    if (ext==='xlsx') return spreadsheet(data,fmt,Number(state.select?.value ?? -1));
    const text = await convertText(ext, data, fmt);
    if (fmt === 'pdf') return textToPdf(text);
    return new Blob([text], {type: fmt === 'md' ? 'text/markdown' : 'text/plain'});
  }

  async function convertText(ext, data, fmt) {
    if (ext === 'pdf') {
      return data.map((page, i) => {
        const title = 'Page ' + (i + 1);
        const header = fmt === 'md' ? '## ' + title + '\n\n' : title + '\n--------------------\n';
        return header + page;
      }).join('\n\n');
    }
    if (['html', 'htm', 'docx'].includes(ext)) return fmt === 'md' ? toMd(data) : stripHtml(data);
    return data;
  }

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

  function clearSelection(f) {
    videoJob?.abort();
    videoJob = null;
    videoRetry = null;
    session?.controller.abort();
    session?.bitmap?.close();
    session = null;
    curr = f;
    clearError();
    acts.replaceChildren();
    setToolStatus('cv');
  }

  async function detectType(file) {
    const ext = getExt(file.name);
    if (VIDEO.includes(ext) || file.type.startsWith('video/')) return null;
    if (targetsFor(ext).length) return ext;
    const head = (await file.slice(0, 512).text()).trim().toLowerCase();
    return /^<!doctype html|<html|<\?xml/.test(head) ? 'html' : ext;
  }

  function showTargets(file, ext) {
    if (ext === null) {
      acts.innerHTML = videoTargets.map(({fmt,label}) =>
        `<button type="button" class="format-btn" data-video-format="${fmt}">${label}</button>`).join('');
      return;
    }
    const targets = targetsFor(ext);
    if (!targets.length) {
      showError('Unsupported file type' + (ext ? ` (.${ext})` : '') + '.');
      return;
    }
    const controller = new AbortController();
    session = {file, ext, controller, signal: controller.signal, results: new Map(), pending: new Set(), errors: new Map()};
    acts.innerHTML = targets.map(({fmt,label}) =>
      `<button class="format-btn" data-fmt="${fmt}">${ext==='docx'&&fmt==='pdf'?'PDF (text only)':label}<span class="fmt-size"></span></button>`).join('');
    if (targets.length > 1) acts.insertAdjacentHTML('beforeend','<button class="format-btn" data-all>Calculate all sizes</button>');
  }

  async function setFile(f) {
    const version = ++fileVersion;
    clearSelection(f);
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
      const ext = await detectType(f);
      if (version !== fileVersion) return;
      showTargets(f, ext);
      setToolStatus('cv');
    } catch (error) {
      if (version===fileVersion) { setToolStatus('cv'); showError(error.message); }
    } finally {
      if (version===fileVersion) setFileToolBusy('cv',false);
    }
  }

  function update(state) {
    if (state!==session) return;
    const error=state.errors.values().next().value;
    const count=state.pending.size;
    const all=acts.querySelector('[data-all]');
    if (all) all.disabled=!!count;
    if (state.select) state.select.disabled=state.pending.has('csv');
    if (error) setToolStatus('cv',error.message,{state:'error',retry:true});
    else if (count) setToolStatus('cv','Converting…');
    else setToolStatus('cv','Ready to download',{state:'success'});
  }

  function downloadResult(state, blob, fmt) {
    const suffix=blob.type==='application/zip'?'zip':fmt==='jpeg'?'jpg':fmt;
    triggerDownload(blob,state.file.name.replace(/\.[^.]+$/,'')+'.'+suffix);
  }

  function outputFor(state, fmt) {
    if (state.results.has(fmt)) return state.results.get(fmt);
    if (!RASTER.includes(state.ext)) return produce(state, fmt);
    // A failed encode must not block the next format or keep another canvas alive.
    const previous = state.queue || Promise.resolve();
    state.queue = previous.catch(() => {}).then(() => {
      state.signal.throwIfAborted();
      return produce(state, fmt);
    });
    return state.queue;
  }

  async function request(state,fmt,download) {
    if (state!==session) return;
    const button=acts.querySelector('[data-fmt="'+fmt+'"]');
    if (state.pending.has(fmt)) return;
    state.errors.delete(fmt);
    button.disabled=true;
    state.pending.add(fmt);
    update(state);
    try {
      const blob = await outputFor(state, fmt);
      if (state!==session) return;
      state.results.set(fmt,blob);
      button.querySelector('span').textContent=' · '+formatBytes(blob.size);
      if (download) {
        downloadResult(state, blob, fmt);
      }
    } catch (error) {
      state.errors.set(fmt,{message:error.message || 'Conversion failed.',download});
    } finally {
      state.pending.delete(fmt);
      button.disabled=false;
      update(state);
    }
  }

  wireDropzone(document.getElementById('cvDropzone'), document.getElementById('cvFileInput'), document.getElementById('cvBrowseBtn'), files => setFile(files[0]));
  const cvMaxEl = document.querySelector('#cvMaxSize .upload-size');
  if (cvMaxEl) cvMaxEl.textContent = `${MAX_CONVERT_MB} MB`;
  document.getElementById('cvClearBtn').addEventListener('click', () => setFile(null));
  retry.addEventListener('click', () => {
    if (videoRetry) downloadVideo(videoRetry);
    else if (session) for (const [fmt,error] of [...session.errors]) request(session,fmt,error.download);
  });

  acts.addEventListener('click', function chooseFormat(event) {
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    const {videoFormat, fmt} = button.dataset;
    if (videoFormat) return downloadVideo(videoFormat);
    if (!session) return;
    if (fmt) return request(session, fmt, true);
    if (button.hasAttribute('data-all')) {
      for (const target of targetsFor(session.ext)) request(session, target.fmt, false);
    }
  });
})(); } catch (e) { console.error('Convert files failed to init', e); throw e; }
