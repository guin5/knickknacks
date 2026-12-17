export async function mergePdfPages(library, sources, ordered, { progress, yieldControl, checkCancelled }) {
  const groups = new Map();
  ordered.forEach(({ homeDocId, pageIdx }, position) => {
    if (!groups.has(homeDocId)) groups.set(homeDocId, []);
    groups.get(homeDocId).push({ pageIdx, position });
  });

  const out = await library.PDFDocument.create();
  const copied = new Array(ordered.length);
  let completed = 0;
  for (const [id, requests] of groups) {
    checkCancelled();
    const source = await library.PDFDocument.load(await sources[id].arrayBuffer());
    checkCancelled();
    const pages = await out.copyPages(source, requests.map(request => request.pageIdx));
    requests.forEach(({ position }, index) => { copied[position] = pages[index]; });
    completed += pages.length;
    progress(completed);
    await yieldControl();
  }
  checkCancelled();
  for (const page of copied) out.addPage(page);
  progress(null);
  await yieldControl();
  checkCancelled();
  return out.save();
}
