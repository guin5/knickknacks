import { formatBytes, escapeHtml, triggerDownload, wireDropzone, checkFileSize, MAX_MERGE_MB, setToolStatus, setFileToolBusy, yieldToBrowser } from './util.js';

/* --- MERGE / REORDER (combined) --- */
try { (function() {
  // Real thumbnail images are only generated for a window at each end of a large
  // PDF. The middle pages still render as draggable placeholder cards (an
  // ellipsis run) so the full order stays intact and editable with no data loss.
  const THUMB_WINDOW = 15;

  // `documents` is the ordered model: each entry is one source PDF ("folder")
  // and holds its (possibly reordered / cross-moved) pages. `docMap` keeps the
  // loaded PDFDocument + pdfjs doc + metadata keyed by id, used for export.
  let documents = [];
  let docMap = {};
  let busy = false;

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
  }

  function setBusy(value) {
    busy = value;
    setFileToolBusy('mr', value);
    docList.inert = value;
    docList.setAttribute('aria-busy', String(value));
    syncControls();
  }

  function isWindowIndex(i, n) {
    return n <= THUMB_WINDOW * 2 || i < THUMB_WINDOW || i >= n - THUMB_WINDOW;
  }

  function moveButtons(label) {
    return `<span class="pdf-move-controls">
      <button type="button" class="pdf-move" data-action="move-earlier" aria-label="Move ${label} earlier" title="Move earlier">↑</button>
      <button type="button" class="pdf-move" data-action="move-later" aria-label="Move ${label} later" title="Move later">↓</button>
    </span>`;
  }

  function makePageCard(page, windowed, loaded) {
    const card = document.createElement('div');
    card.className = 'page-card';
    card.dataset.homeDoc = page.homeDocId;
    card.dataset.pageIdx = page.pageIdx;
    card.dataset.origNum = page.origNum;
    const preview = document.createElement('div');
    preview.className = 'pdf-page-preview';
    if (windowed) {
      if (loaded) card.dataset.imgSrc = page.imgSrc;
      card.classList.add(loaded ? 'has-thumb' : 'page-loading');
      preview.innerHTML = `
        ${loaded ? `<img src="${page.imgSrc}" alt="Page ${page.origNum}">` : '<img alt="Page ' + page.origNum + '">'}
        <span class="thumb-badge">p.${page.origNum}</span>
        <button type="button" class="thumb-remove" data-action="remove-page" aria-label="Remove page">&times;</button>`;
    } else {
      card.classList.add('page-placeholder');
      preview.innerHTML = `
        <span class="page-ellipsis">&hellip;</span>
        <span class="thumb-badge">p.${page.origNum}</span>
        <button type="button" class="thumb-remove" data-action="remove-page" aria-label="Remove page">&times;</button>`;
    }
    card.appendChild(preview);
    card.insertAdjacentHTML('beforeend', moveButtons(`page ${page.origNum}`));
    return card;
  }

  function enablePageDrag(body) {
    if (typeof Sortable === 'undefined' || body._sortable) return;
    body._sortable = new Sortable(body, {
      group: 'mr-pages', draggable: '.page-card', filter: 'button', preventOnFilter: false,
      animation: 150, onEnd: syncFromDOM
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
    const n = doc.pages.length;
    doc.pages.forEach((p, i) => {
      const windowed = isWindowIndex(i, n);
      body.appendChild(makePageCard(p, windowed, !!p.imgSrc));
    });

    card.appendChild(head);
    card.appendChild(body);
    head.querySelector('.doc-toggle').addEventListener('click', () => toggleDoc(card));
    docList.appendChild(card);

    if (doc.expanded) enablePageDrag(body);
    return card;
  }

  async function generateThumbs(card, doc) {
    const body = card.querySelector('.pages');
    const id = doc.id;
    const n = doc.pages.length;
    for (let i = 0; i < n; i++) {
      if (!isWindowIndex(i, n)) continue;
      const pc = body.children[i];
      if (!pc || !pc.classList.contains('page-loading')) continue;
      const p = doc.pages[i];
      try {
        const pg = await docMap[id].pdfjsDoc.getPage(p.pageIdx + 1);
        const vp = pg.getViewport({ scale: 0.5 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width; canvas.height = vp.height;
        await pg.render({ canvasContext: canvas.getContext('2d'), viewport: vp }).promise;
        const url = canvas.toDataURL('image/jpeg', 0.8);
        p.imgSrc = url;
        pc.dataset.imgSrc = url;
        pc.classList.remove('page-loading');
        pc.classList.add('has-thumb');
        const img = pc.querySelector('img');
        if (img) img.src = url;
      } catch (e) { /* leave placeholder if a page fails to render */ }
    }
  }

  function setEmptyState() {
    if (!documents.length) {
      docList.replaceChildren();
    }
  }

  // Rebuild `documents` from the current DOM after a move or removal, then refresh
  // derived UI (counts, export button, empty docs removed).
  function syncFromDOM() {
    const next = [];
    docList.querySelectorAll(':scope > .doc-card').forEach(card => {
      const id = card.dataset.docId;
      const pages = [];
      card.querySelectorAll('.pages .page-card').forEach(pc => {
        pages.push({
          homeDocId: pc.dataset.homeDoc,
          pageIdx: parseInt(pc.dataset.pageIdx, 10),
          origNum: parseInt(pc.dataset.origNum, 10),
          imgSrc: pc.dataset.imgSrc || null,
        });
      });
      if (!pages.length) { card.remove(); return; }
      next.push({ id, name: docMap[id].name, size: docMap[id].size, origCount: docMap[id].numPages, expanded: card.classList.contains('expanded'), pages });
    });
    documents = next;
    const retainedDocs = new Set(documents.flatMap(doc => [doc.id, ...doc.pages.map(page => page.homeDocId)]));
    for (const id of Object.keys(docMap)) {
      if (!retainedDocs.has(id)) delete docMap[id];
    }
    documents.forEach(d => {
      const card = docList.querySelector(`.doc-card[data-doc-id="${d.id}"]`);
      if (card) {
        const meta = card.querySelector('.doc-meta');
        if (meta) meta.textContent = `${d.pages.length} page${d.pages.length !== 1 ? 's' : ''} · ${formatBytes(d.size)}`;
      }
    });
    syncControls();
    setEmptyState();
    syncMoveButtons();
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

    syncFromDOM();
    updateSizePreview();
    item.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    control.focus({ preventScroll: true });

    const position = Array.from(container.children).indexOf(item) + 1;
    const label = item.classList.contains('page-card')
      ? `Page ${item.dataset.origNum} of ${docMap[item.dataset.homeDoc].name}`
      : docMap[item.dataset.docId].name;
    const destinationName = destination ? ` in ${docMap[destination.dataset.docId].name}` : '';
    const announcement = `${label} moved to position ${position} of ${container.children.length}${destinationName}.`;
    moveStatus.textContent = '';
    clearTimeout(moveAnnouncement);
    moveAnnouncement = setTimeout(() => { moveStatus.textContent = announcement; }, preservesFocus ? 0 : 500);
  }

  function updateSizePreview() {
    const el = document.getElementById('mrSizePreview');
    const originalTotal = documents.reduce((n, d) => n + d.origCount, 0);
    const multi = documents.length > 1;
    const deleted = totalPages() < originalTotal;
    if (!multi && !deleted) { el.hidden = true; return; }
    el.hidden = false;
    const bytes = documents.reduce((n, d) => n + d.size, 0);
    el.textContent = `Combined size: ≈ ${formatBytes(bytes)}`;
  }

  docList.addEventListener('click', e => {
    const t = e.target.closest('[data-action]');
    if (!t || busy) return;
    if (t.classList.contains('pdf-move')) {
      moveItem(t);
      return;
    }
    t.closest(t.dataset.action === 'remove-doc' ? '.doc-card' : '.page-card').remove();
    syncFromDOM();
    updateSizePreview();
  });

  wireDropzone(document.getElementById('mrDropzone'), document.getElementById('mrFileInput'), document.getElementById('mrBrowseBtn'), async files => {
    if (busy) return;
    const pdfFiles = Array.from(files).filter(f => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
    if (!pdfFiles.length) { showMrError('Choose a PDF file to merge or reorder.'); return; }
    if (mrErr) mrErr.hidden = true;
    setBusy(true);
    let completed = 0, added = 0;
    try {
      for (const file of pdfFiles) {
        setToolStatus('mr', `Reading ${file.name}… (${completed + 1}/${pdfFiles.length})`, { value: completed, max: pdfFiles.length });
        await yieldToBrowser();
        try {
          const sizeErr = checkFileSize(file, MAX_MERGE_MB);
          if (sizeErr) throw new Error(sizeErr);
          const buf = await file.arrayBuffer();
          const srcPdf = await PDFLib.PDFDocument.load(buf, { ignoreEncryption: true });
          const pdfjsDoc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
          const id = 'd' + Math.random().toString(36).slice(2);
          docMap[id] = { srcPdf, pdfjsDoc, numPages: pdfjsDoc.numPages, name: file.name, size: file.size };
          const pages = [];
          for (let i = 1; i <= pdfjsDoc.numPages; i++) pages.push({ homeDocId: id, pageIdx: i - 1, origNum: i, imgSrc: null });
          const docObj = { id, name: file.name, size: file.size, expanded: true, origCount: pdfjsDoc.numPages, pages };
          documents.push(docObj);
          const card = renderDoc(docObj);
          await generateThumbs(card, docObj);
          added++;
        } catch (e) {
          showMrError(`Could not add ${file.name}: ${e.message || e}`);
        }
        completed++;
        setToolStatus('mr', `Reading PDFs… (${completed}/${pdfFiles.length})`, { value: completed, max: pdfFiles.length });
      }
      syncMoveButtons();
      updateSizePreview();
      if (added) setToolStatus('mr', `${added} PDF${added === 1 ? '' : 's'} Added${added < pdfFiles.length ? `; ${pdfFiles.length - added} Skipped` : ''}`, { state: 'success' });
      else setToolStatus('mr');
    } finally {
      setBusy(false);
    }
  });
  const mrMaxEl = document.querySelector('#mrMaxSize .upload-size');
  if (mrMaxEl) mrMaxEl.textContent = `${MAX_MERGE_MB} MB`;

  if (typeof Sortable !== 'undefined') {
    new Sortable(docList, { group: 'mr-docs', draggable: '.doc-card', handle: '.doc-handle', animation: 150, onEnd: syncFromDOM });
  }

  btn.addEventListener('click', async () => {
    if (busy || !totalPages()) return;
    if (mrErr) mrErr.hidden = true;
    const total = totalPages();
    let completed = 0;
    setBusy(true);
    btn.textContent = 'Merging…';
    setToolStatus('mr', `Merging Pages… (0/${total})`, { value: 0, max: total });
    try {
      await yieldToBrowser();
      const out = await PDFLib.PDFDocument.create();
      for (const d of documents) {
        for (const p of d.pages) {
          const src = docMap[p.homeDocId].srcPdf;
          const [copied] = await out.copyPages(src, [p.pageIdx]);
          out.addPage(copied);
          completed++;
          setToolStatus('mr', `Merging Pages… (${completed}/${total})`, { value: completed, max: total });
          if (completed % 5 === 0) await yieldToBrowser();
        }
      }
      setToolStatus('mr', 'Preparing Download…');
      await yieldToBrowser();
      triggerDownload(new Blob([await out.save()], { type: 'application/pdf' }), 'merged.pdf');
      setToolStatus('mr', 'Download Started', { state: 'success' });
    } catch (e) { setToolStatus('mr'); showMrError('Merge failed: ' + e.message); }
    finally { setBusy(false); btn.textContent = 'Merge & Download'; }
  });

  setEmptyState();
  syncControls();
})(); } catch (e) { console.error('Merge/Reorder failed to init', e); throw e; }
