const input = document.getElementById('wcInput');
const highlight = document.getElementById('wcHighlight');
const wcWords = document.getElementById('wcWords');
const wcChars = document.getElementById('wcChars');
const wcCharsNoSpace = document.getElementById('wcCharsNoSpace');
const wcSentences = document.getElementById('wcSentences');
const wcParagraphs = document.getElementById('wcParagraphs');
const wcReadTime = document.getElementById('wcReadTime');
const wcWordLimit = document.getElementById('wcWordLimit');
const wcCharLimit = document.getElementById('wcCharLimit');
const stats = document.querySelector('.wc-stats');

function syncScroll() {
  highlight.scrollTop = input.scrollTop;
  highlight.scrollLeft = input.scrollLeft;
}

// This function is self-contained so it can also run in a Blob worker in the standalone app.
function summarize(text, wordLimit, charLimit) {
  let words = 0, sentences = 0, paragraphs = 0, charsNoSpace = 0;
  let inWord = false, inSentence = false, inParagraph = false, newlines = 0;
  let wordBoundary = text.length;

  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isSpace = code === 32 || (code >= 9 && code <= 13) || (code > 127 && /\s/.test(text[i]));
    if (isSpace) {
      if (inWord && words === wordLimit) wordBoundary = i + 1;
      inWord = false;
      if (code === 10) newlines++;
      continue;
    }

    charsNoSpace++;
    if (!inWord) { words++; inWord = true; }
    if (!inParagraph || newlines >= 2) { paragraphs++; inParagraph = true; }
    newlines = 0;
    if (code === 46 || code === 33 || code === 63) inSentence = false;
    else if (!inSentence) { sentences++; inSentence = true; }
  }

  const splitIndex = Math.min(
    charLimit > 0 ? charLimit : text.length,
    wordLimit > 0 && words > wordLimit ? wordBoundary : text.length
  );
  return { words, chars: text.length, charsNoSpace, sentences, paragraphs, splitIndex };
}

function render({text}, {words, chars, charsNoSpace, sentences, paragraphs, splitIndex}) {
  if (splitIndex > 0 && splitIndex < text.length) {
    const mark = document.createElement('mark');
    mark.textContent = text.slice(0, splitIndex);
    highlight.replaceChildren(mark, text.slice(splitIndex));
  } else {
    highlight.replaceChildren();
  }
  syncScroll();

  const readSec = Math.round(words / 200 * 60);
  wcWords.textContent = words;
  wcChars.textContent = chars;
  wcCharsNoSpace.textContent = charsNoSpace;
  wcSentences.textContent = sentences;
  wcParagraphs.textContent = paragraphs;
  wcReadTime.textContent = readSec < 60 ? readSec + 's'
    : readSec < 600 ? Math.floor(readSec / 60) + 'm ' + (readSec % 60) + 's'
    : Math.round(readSec / 60) + 'm';
  stats.removeAttribute('aria-busy');
}

// Bound the queue to one active count and the newest edit. Ignore stale replies even during debounce.
let worker, workerFailed = false, activeJob, pendingJob, version = 0;
let debounce;

function calculate(job) {
  if (!job || job.version !== version) return;
  render(job, summarize(job.text, job.wordLimit, job.charLimit));
}

function processPending() {
  if (activeJob || !pendingJob) return;
  const job = pendingJob;
  pendingJob = null;
  if (job.version !== version) return;
  if (workerFailed) { calculate(job); return; }

  if (!worker) {
    let url;
    try {
      const code = `onmessage = ({data}) => postMessage((${summarize.toString()})(data.text, data.wordLimit, data.charLimit));`;
      url = URL.createObjectURL(new Blob([code], {type: 'text/javascript'}));
      worker = new Worker(url);
      worker.onmessage = event => {
        if (activeJob?.version === version) render(activeJob, event.data);
        activeJob = null;
        processPending();
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        workerFailed = true;
        const current = pendingJob || activeJob;
        activeJob = pendingJob = null;
        calculate(current);
      };
    } catch {
      workerFailed = true;
      calculate(job);
      return;
    } finally {
      if (url) URL.revokeObjectURL(url);
    }
  }
  activeJob = job;
  worker.postMessage(job);
}

function count() {
  clearTimeout(debounce);
  pendingJob = null;
  const job = {
    version: ++version,
    text: input.value,
    wordLimit: parseInt(wcWordLimit.value, 10) || 0,
    charLimit: parseInt(wcCharLimit.value, 10) || 0
  };
  if (job.text.length < 100000) {
    calculate(job);
    return;
  }

  stats.setAttribute('aria-busy', 'true');
  highlight.replaceChildren();
  debounce = setTimeout(() => {
    pendingJob = job;
    processPending();
  }, 80);
}

input.addEventListener('input', count);
input.addEventListener('scroll', syncScroll);
wcWordLimit.addEventListener('input', count);
wcCharLimit.addEventListener('input', count);
