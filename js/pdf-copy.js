/**
 * Copy once per source so pdf-lib can reuse shared resources across pages.
 * A moved page keeps its original file and zero-based index. Its array slot sets output order.
 * @param {typeof import("pdf-lib")} library
 * @param {Record<string, File>} sources
 * @param {Array<{homeDocId: string, pageIdx: number}>} ordered
 * @param {object} hooks
 * @param {(count: number|null) => void} hooks.progress Receives null before serialization.
 * @param {() => Promise<void>} hooks.yieldControl
 * @param {() => void} hooks.checkCancelled Throws on cancellation.
 * @returns {Promise<Uint8Array>}
 */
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
