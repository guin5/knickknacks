import { formatBytes, escapeHtml, triggerDownload, wireDropzone, MAX_MERGE_MB, setToolStatus, setFileToolBusy, yieldToBrowser, loadScript, PDF_JS_URL, configurePdfWorker, SORTABLE_URL } from './util.js';
import { mergePdfPages } from './pdf-copy.js';

try { (function() {
  const MAX_PAGES = 2000;
  const MAX_PREVIEWS = 2;
  let documents = [];
  // Retain original File handles only. The copy worker and preview documents open
  // files as needed, and each preview document is released with its last page.
  let sources = {};
  let undoState = null;
  let busy = false;
  let exportJob = null;
  let outputBytes = null;

  const docList = document.getElementById('docList');
  const btn = document.getElementById('mrExportBtn');
  const moveStatus = document.getElementById('mrMoveStatus');
  let moveAnnouncement;
  const mrErr = document.getElementById('mrError');
  function showMrError(msg) { if (mrErr) { mrErr.textContent = msg; mrErr.hidden = false; } }

  function totalPages() { return documents.reduce((n, d) => n + d.pages.length, 0); }

  function syncControls() {
    btn.disabled = busy || totalPages() === 0;
    btn.classList.toggle('is-empty', totalPages() === 0);
    undoButton.disabled = busy;
  }

  function setBusy(value) {
    busy = value;
    setFileToolBusy('mr', value);
    docList.inert = value;
    docList.setAttribute('aria-busy', String(value));
    syncControls();
  }

  function moveButtons(label) {
    return `<span class="pdf-move-controls">
      <button type="button" class="pdf-move" data-action="move-earlier" aria-label="Move ${label} earlier" title="Move earlier">↑</button>
      <button type="button" class="pdf-move" data-action="move-later" aria-label="Move ${label} later" title="Move later">↓</button>
    </span>`;
  }

  function makePageCard(page) {
    const card = document.createElement('div');
    card.className = 'page-card page-placeholder';
    card.dataset.homeDoc = page.homeDocId;
    card.dataset.pageIdx = page.pageIdx;
    card.dataset.origNum = page.origNum;
    const preview = document.createElement('div');
    preview.className = 'pdf-page-preview';
    preview.style.minHeight = '132px';
    preview.innerHTML = `
      <span class="page-ellipsis" aria-hidden="true">&hellip;</span>
      <span class="thumb-badge">p.${page.origNum}</span>
      <button type="button" class="thumb-remove" data-action="remove-page" aria-label="Remove page">&times;</button>`;
    card.appendChild(preview);
    card.insertAdjacentHTML('beforeend', moveButtons(`page ${page.origNum}`));
    observer.observe(card);
    return card;
  }

  function enablePageDrag(body) {
    if (typeof Sortable === 'undefined' || body._sortable) return;
    body._sortable = new Sortable(body, {
      group: 'mr-pages', draggable: '.page-card', filter: 'button', preventOnFilter: false,
      animation: 150, onEnd: onReorder
    });
  }

  function renderDoc(doc) {
    const card = document.createElement('div');
    card.className = 'doc-card' + (doc.expanded ? ' expanded' : '');
    card.dataset.docId = doc.id;

    const head = document.createElement('div');
    head.className = 'doc-header';
    head.innerHTML = `
      <button type="button" class="doc-toggle" aria-label="Pages" aria-expanded="${doc.expanded}" aria-controls="${doc.id}-pages" title="Expand or collapse pages">${doc.expanded ? '▾' : '▸'}</button>
      <span class="doc-handle" title="Drag to reorder PDF">&#8942;&#8942;</span>
      <span class="doc-info">
        <p class="doc-name">${escapeHtml(doc.name)}</p>
        <p class="doc-meta">${doc.pages.length} page${doc.pages.length !== 1 ? 's' : ''} &middot; ${formatBytes(doc.size)}</p>
      </span>
      ${moveButtons('PDF')}
      <button type="button" class="icon-btn doc-remove" data-action="remove-doc" aria-label="Remove PDF" title="Remove PDF">&times;</button>`;

    const body = document.createElement('div');
    body.className = 'pages';
    body.id = `${doc.id}-pages`;
    body.hidden = !doc.expanded;
    doc.pages.forEach(page => body.appendChild(makePageCard(page)));

    card.appendChild(head);
    card.appendChild(body);
    head.querySelector('.doc-toggle').addEventListener('click', () => toggleDoc(card));
    docList.appendChild(card);

    if (doc.expanded) enablePageDrag(body);
    return card;
  }

  const previewStatus = document.createElement('p');
  previewStatus.className = 'note';
  previewStatus.hidden = true;
  previewStatus.setAttribute('role', 'status');
  const previewMessage = document.createElement('span');
  const retryPreviews = document.createElement('button');
  retryPreviews.className = 'tool-retry';
  retryPreviews.type = 'button';
  retryPreviews.textContent = 'Retry';
  previewStatus.append(previewMessage, ' ', retryPreviews);
  docList.before(previewStatus);

  const visibleCards = new Set();
  const rendering = new Set();
  let previewBlocked = false;
  let dragFailed = false;
  let dragLoading = false;
  let previewLoading = 0;
  let dragReady = false;

  function updateDependencyStatus() {
    const messages = [];
    if (previewBlocked) messages.push('Page previews unavailable.');
    else if (previewLoading) messages.push('Loading page previews…');
    if (dragFailed) messages.push('Drag reorder unavailable. Use the arrow buttons.');
    else if (dragLoading) messages.push('Loading drag reorder…');
    previewStatus.hidden = !messages.length || !totalPages();
    previewMessage.textContent = messages.join(' ');
    retryPreviews.hidden = !previewBlocked && !dragFailed;
  }

  function releasePreview(card) {
    const img = card.querySelector('img');
    if (img) {
      URL.revokeObjectURL(img.src);
      img.remove();
      const ellipsis = card.querySelector('.page-ellipsis');
      ellipsis.hidden = false;
      card.classList.add('page-placeholder');
      card.classList.remove('has-thumb');
    }
  }

  function stopObserving(card) {
    observer.unobserve(card);
    visibleCards.delete(card);
    releasePreview(card);
  }

  function releaseSource(source) {
    const task = source.previewTask;
    source.previewToken = null;
    source.previewTask = null;
    source.previewPromise = null;
    if (task) task.destroy().catch(() => {});
  }

  function getPreviewDocument(source) {
    if (!source.previewPromise) {
      const token = {};
      source.previewToken = token;
      source.previewPromise = (async () => {
        previewLoading++;
        updateDependencyStatus();
        try {
          await loadScript(PDF_JS_URL);
          configurePdfWorker();
          const data = new Uint8Array(await source.file.arrayBuffer());
          if (source.previewToken !== token) throw new Error('Source removed');
          const task = pdfjsLib.getDocument({ data, isEvalSupported: false });
          source.previewTask = task;
          let timeout;
          try {
            return await Promise.race([
              task.promise,
              new Promise((_, reject) => {
                timeout = setTimeout(() => reject(new Error('PDF preview timed out')), 15000);
              }),
            ]);
          } finally {
            clearTimeout(timeout);
          }
        } finally {
          previewLoading--;
          updateDependencyStatus();
        }
      })().catch(error => {
        if (source.previewToken === token) releaseSource(source);
        throw error;
      });
    }
    return source.previewPromise;
  }

  async function renderThumbnail(card) {
    const source = sources[card.dataset.homeDoc];
    if (!source) return;
    let preview;
    try {
      preview = await getPreviewDocument(source);
    } catch {
      if (card.isConnected && sources[card.dataset.homeDoc] === source) {
        previewBlocked = true;
        updateDependencyStatus();
      }
      return;
    }
    if (!visibleCards.has(card) || !card.isConnected) return;
    await drawThumbnail(card, preview);
  }

  async function drawThumbnail(card, preview) {
    let page;
    let canvas;
    try {
      page = await preview.getPage(Number(card.dataset.pageIdx) + 1);
      const full = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: Math.min(220 / full.width, 300 / full.height, 1) });
      canvas = document.createElement('canvas');
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
      if (!blob || !visibleCards.has(card) || !card.isConnected) return;
      attachThumbnail(card, blob);
    } catch {
      // A page that cannot be rendered can still be moved and exported.
      if (card.isConnected) card.dataset.previewFailed = 'true';
    } finally {
      try { page?.cleanup(); } catch { /* Source may have been destroyed. */ }
      if (canvas) canvas.width = canvas.height = 0;
    }
  }

  function attachThumbnail(card, blob) {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(blob);
    img.alt = `Page ${card.dataset.origNum}`;
    img.style.height = '132px';
    img.style.objectFit = 'contain';
    card.querySelector('.pdf-page-preview').prepend(img);
    card.querySelector('.page-ellipsis').hidden = true;
    card.classList.remove('page-placeholder');
    card.classList.add('has-thumb');
  }

  function needsPreview(card) {
    return card.isConnected && !rendering.has(card) && !card.dataset.previewFailed && !card.querySelector('img');
  }

  // Each render can hold a decoded page and canvas. Recheck visibility as slots free up.
  function pumpPreviews() {
    if (previewBlocked) return;
    for (const card of visibleCards) {
      if (rendering.size >= MAX_PREVIEWS) return;
      if (!needsPreview(card)) continue;
      rendering.add(card);
      renderThumbnail(card).finally(() => {
        rendering.delete(card);
        pumpPreviews();
      });
    }
  }

  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting && target.isConnected) visibleCards.add(target);
      else {
        visibleCards.delete(target);
        releasePreview(target);
      }
    }
    pumpPreviews();
  }, { rootMargin: '350px 0px' });

  async function loadDrag() {
    if (dragReady || dragLoading) return;
    dragFailed = false;
    dragLoading = true;
    updateDependencyStatus();
    try {
      await loadScript(SORTABLE_URL);
      if (typeof Sortable === 'undefined') throw new Error('Drag reorder unavailable');
      new Sortable(docList, { group: 'mr-docs', draggable: '.doc-card', handle: '.doc-handle', animation: 150, onEnd: onReorder });
      dragReady = true;
      dragFailed = false;
      docList.querySelectorAll('.doc-card.expanded .pages').forEach(enablePageDrag);
    } catch {
      dragFailed = true;
    } finally {
      dragLoading = false;
      updateDependencyStatus();
    }
  }

  retryPreviews.addEventListener('click', () => {
    if (dragFailed) loadDrag();
    if (previewBlocked) {
      previewBlocked = false;
      updateDependencyStatus();
      pumpPreviews();
    }
  });

  function clearUndo() {
    undoState = null;
    undoButton.hidden = true;
  }

  function syncFromDOM() {
    const previous = new Map(documents.map(doc => [doc.id, doc]));
    const next = [];
    docList.querySelectorAll(':scope > .doc-card').forEach(card => {
      const id = card.dataset.docId;
      const pages = Array.from(card.querySelectorAll('.pages .page-card'), pc => ({
        homeDocId: pc.dataset.homeDoc,
        pageIdx: Number(pc.dataset.pageIdx),
        origNum: Number(pc.dataset.origNum),
      }));
      if (!pages.length) {
        card.querySelector('.pages')._sortable?.destroy();
        card.remove();
        return;
      }
      next.push({ ...previous.get(id), expanded: card.classList.contains('expanded'), pages });
      const meta = card.querySelector('.doc-meta');
      meta.textContent = `${pages.length} page${pages.length !== 1 ? 's' : ''} · ${formatBytes(previous.get(id).size)}`;
    });
    documents = next;
    const retained = new Set(documents.flatMap(doc => doc.pages.map(page => page.homeDocId)));
    for (const [id, source] of Object.entries(sources)) {
      if (!retained.has(id)) {
        releaseSource(source);
        delete sources[id];
      }
    }
    outputBytes = null;
    syncControls();
    syncMoveButtons();
    updateSizePreview();
    updateDependencyStatus();
  }

  function onReorder() {
    clearUndo();
    syncFromDOM();
  }

  function toggleDoc(card) {
    const id = card.dataset.docId;
    const doc = documents.find(d => d.id === id);
    if (!doc) return;
    doc.expanded = !doc.expanded;
    card.classList.toggle('expanded', doc.expanded);
    const body = card.querySelector('.pages');
    body.hidden = !doc.expanded;
    const toggle = card.querySelector('.doc-toggle');
    toggle.textContent = doc.expanded ? '▾' : '▸';
    toggle.setAttribute('aria-expanded', String(doc.expanded));
    if (doc.expanded) {
      enablePageDrag(body);
    } else if (body._sortable) {
      body._sortable.destroy();
      body._sortable = null;
    }
  }

  function moveTarget(item, earlier) {
    const sibling = earlier ? item.previousElementSibling : item.nextElementSibling;
    if (sibling) return { container: item.parentElement, before: earlier ? sibling : sibling.nextElementSibling };
    if (!item.classList.contains('page-card')) return null;
    const doc = item.closest('.doc-card');
    const destination = earlier ? doc.previousElementSibling : doc.nextElementSibling;
    if (!destination) return null;
    const container = destination.querySelector('.pages');
    return {
      container,
      before: earlier ? container.lastElementChild : container.firstElementChild.nextElementSibling,
      destination
    };
  }

  function syncMoveButtons() {
    docList.querySelectorAll('.pdf-move').forEach(control => {
      const item = control.closest('.page-card, .doc-card');
      const earlier = control.dataset.action === 'move-earlier';
      control.setAttribute('aria-disabled', String(!moveTarget(item, earlier)));
    });
  }

  function moveItem(control) {
    const item = control.closest('.page-card, .doc-card');
    const target = moveTarget(item, control.dataset.action === 'move-earlier');
    if (!target) return;

    const { container, before, destination } = target;
    if (destination && container.hidden) toggleDoc(destination);
    const preservesFocus = typeof container.moveBefore === 'function';
    if (preservesFocus) container.moveBefore(item, before);
    else container.insertBefore(item, before);

    onReorder();
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    control.focus({ preventScroll: true });

    const position = Array.from(container.children).indexOf(item) + 1;
    const label = item.classList.contains('page-card')
      ? `Page ${item.dataset.origNum} of ${sources[item.dataset.homeDoc].file.name}`
      : item.querySelector('.doc-name').textContent;
    const destinationName = destination ? ` in ${destination.querySelector('.doc-name').textContent}` : '';
    const announcement = `${label} moved to position ${position} of ${container.children.length}${destinationName}.`;
    moveStatus.textContent = '';
    clearTimeout(moveAnnouncement);
    moveAnnouncement = setTimeout(() => { moveStatus.textContent = announcement; }, preservesFocus ? 0 : 500);
  }

  const undoButton = document.createElement('button');
  undoButton.className = 'tool-retry';
  undoButton.type = 'button';
  undoButton.textContent = 'Undo removal';
  undoButton.hidden = true;
  const cancelButton = document.createElement('button');
  cancelButton.className = 'btn-primary';
  cancelButton.type = 'button';
  cancelButton.textContent = 'Cancel merge';
  cancelButton.hidden = true;
  btn.before(undoButton);
  btn.after(cancelButton);

  function retainedPageCount() {
    return Object.values(sources).reduce((sum, source) => sum + source.numPages, 0);
  }

  // Moving or deleting individual pages does not shrink the original File retained for export.
  function retainedBytes() {
    return Object.values(sources).reduce((sum, source) => sum + source.file.size, 0);
  }

  function updateSizePreview() {
    const el = document.getElementById('mrSizePreview');
    el.hidden = !totalPages();
    el.textContent = `Original files: ${formatBytes(retainedBytes())}`;
    if (outputBytes !== null) el.textContent += ` · Output: ${formatBytes(outputBytes)} (${outputBytes.toLocaleString()} bytes)`;
  }

  docList.addEventListener('click', function editPages(e) {
    const target = e.target.closest('[data-action]');
    if (!target || busy) return;
    if (target.classList.contains('pdf-move')) {
      moveItem(target);
      return;
    }
    undoState = { documents, sources: { ...sources } };
    undoButton.hidden = false;
    const removed = target.closest(target.dataset.action === 'remove-doc' ? '.doc-card' : '.page-card');
    if (removed.classList.contains('page-card')) stopObserving(removed);
    else {
      removed.querySelectorAll('.page-card').forEach(stopObserving);
      removed.querySelector('.pages')._sortable?.destroy();
    }
    removed.remove();
    syncFromDOM();
  });

  undoButton.addEventListener('click', () => {
    if (!undoState || busy) return;
    docList.querySelectorAll('.page-card').forEach(stopObserving);
    docList.querySelectorAll('.pages').forEach(body => body._sortable?.destroy());
    docList.replaceChildren();
    documents = undoState.documents;
    sources = undoState.sources;
    clearUndo();
    documents.forEach(renderDoc);
    syncControls();
    syncMoveButtons();
    updateSizePreview();
    updateDependencyStatus();
  });

  async function addSource(file) {
    if (retainedBytes() + file.size > MAX_MERGE_MB * 1024 * 1024) {
      throw new Error(`Combined original files must be at most ${MAX_MERGE_MB} MB.`);
    }
    const srcPdf = await PDFLib.PDFDocument.load(await file.arrayBuffer());
    const numPages = srcPdf.getPageCount();
    if (!numPages || retainedPageCount() + numPages > MAX_PAGES) {
      throw new Error(`Choose PDFs with a combined total of 1–${MAX_PAGES.toLocaleString()} pages.`);
    }
    const id = 'd' + Math.random().toString(36).slice(2);
    sources[id] = { file, numPages, previewPromise: null, previewTask: null };
    const pages = Array.from({ length: numPages }, (_, index) => ({ homeDocId: id, pageIdx: index, origNum: index + 1 }));
    const doc = { id, name: file.name, size: file.size, expanded: true, pages };
    documents = [...documents, doc];
    renderDoc(doc);
  }

  function finishImport(added, total) {
    syncMoveButtons();
    if (added) outputBytes = null;
    updateSizePreview();
    if (!added) return setToolStatus('mr');
    const skipped = total > added ? '; ' + (total - added) + ' Skipped' : '';
    const count = added === 1 ? '1 PDF' : added + ' PDFs';
    setToolStatus('mr', count + ' Added' + skipped, {state: 'success'});
    loadDrag();
  }

  wireDropzone(document.getElementById('mrDropzone'), document.getElementById('mrFileInput'), document.getElementById('mrBrowseBtn'), async function importFiles(files) {
    if (busy) return;
    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdfFiles.length) { showMrError('Choose a PDF file to merge or reorder.'); return; }
    if (mrErr) mrErr.hidden = true;
    clearUndo();
    setBusy(true);
    let completed = 0, added = 0;
    try {
      for (const file of pdfFiles) {
        setToolStatus('mr', `Reading ${file.name}… (${completed + 1}/${pdfFiles.length})`, { value: completed, max: pdfFiles.length });
        await yieldToBrowser();
        try {
          await addSource(file);
          added++;
        } catch (e) {
          showMrError(`Could not add ${file.name}: ${e.message || e}`);
        }
        completed++;
      }
      finishImport(added, pdfFiles.length);
    } finally {
      setBusy(false);
    }
  });
  const mrMaxEl = document.getElementById('mrMaxSize');
  if (mrMaxEl) mrMaxEl.textContent = `Max ${MAX_MERGE_MB} MB / ${MAX_PAGES.toLocaleString()} pages combined`;

  function runWorker(job, inputs, ordered, progress) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL('./js/pdf-export-worker.js', document.baseURI), { type: 'module' });
      job.cancel = () => {
        worker.terminate();
        reject(new DOMException('Merge cancelled', 'AbortError'));
      };
      worker.onmessage = ({ data }) => {
        if ('completed' in data) progress(data.completed);
        else {
          worker.terminate();
          if (data.error) reject(new Error(data.error));
          else resolve(data.bytes);
        }
      };
      worker.onerror = event => {
        worker.terminate();
        reject(new Error(event.message || 'PDF merge worker failed'));
      };
      worker.postMessage({ sources: inputs, ordered });
    });
  }

  cancelButton.addEventListener('click', () => {
    if (!exportJob) return;
    exportJob.cancelled = true;
    exportJob.cancel?.();
  });

  async function exportPages(job) {
    const ordered = documents.flatMap(doc => doc.pages);
    const inputs = Object.fromEntries(Object.entries(sources).map(([id, source]) => [id, source.file]));
    const checkCancelled = () => {
      if (job.cancelled) throw new DOMException('Merge cancelled', 'AbortError');
    };
    const progress = completed => setToolStatus('mr', completed === null ? 'Preparing Download…' : `Merging Pages… (${completed}/${ordered.length})`, { value: completed, max: ordered.length });
    progress(0);
    await yieldToBrowser();
    checkCancelled();
    const bytes = location.protocol === 'file:' || typeof Worker === 'undefined'
      ? await mergePdfPages(PDFLib, inputs, ordered, { progress, yieldControl: yieldToBrowser, checkCancelled })
      : await runWorker(job, inputs, ordered, progress);
    checkCancelled();
    return bytes;
  }

  btn.addEventListener('click', async function downloadMergedPdf() {
    if (busy || !totalPages()) return;
    if (mrErr) mrErr.hidden = true;
    const job = { cancelled: false };
    exportJob = job;
    setBusy(true);
    btn.textContent = 'Merging…';
    cancelButton.hidden = false;
    try {
      const bytes = await exportPages(job);
      outputBytes = bytes.length;
      updateSizePreview();
      triggerDownload(new Blob([bytes], { type: 'application/pdf' }), 'merged.pdf');
      setToolStatus('mr', 'Download Started', { state: 'success' });
    } catch (e) {
      if (e.name === 'AbortError') setToolStatus('mr', 'Merge cancelled', { state: 'success' });
      else { setToolStatus('mr'); showMrError('Merge failed: ' + e.message); }
    } finally {
      exportJob = null;
      cancelButton.hidden = true;
      setBusy(false);
      btn.textContent = 'Merge & Download';
    }
  });

  syncControls();
})(); } catch (e) { console.error('Merge/Reorder failed to init', e); throw e; }
