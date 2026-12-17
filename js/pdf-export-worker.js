import '../vendor/pdf-lib.min.js';
import { mergePdfPages } from './pdf-copy.js';

// The caller cancels by terminating this worker. Only the main-thread path needs cooperative checks.
self.onmessage = async ({ data: { sources, ordered } }) => {
  try {
    const bytes = await mergePdfPages(self.PDFLib, sources, ordered, {
      progress: completed => self.postMessage({ completed }),
      yieldControl: () => Promise.resolve(),
      checkCancelled: () => {},
    });
    self.postMessage({ bytes }, [bytes.buffer]);
  } catch (error) {
    self.postMessage({ error: error.message || String(error) });
  }
};
