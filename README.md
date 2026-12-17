# Knickknacks

Knickknacks is a static collection of ten browser tools. Open the checkout’s `index.html` directly or serve the production build. File contents stay in your browser.

## File Convert and PDF Tools

**File Convert** accepts files up to 50 MB. Choose an output to download it or calculate sizes first. A workbook with several sheets defaults to a ZIP of CSV files. Once parsed, the sheet menu also offers individual downloads. Text-based PDF export uses Noto Sans and reports unsupported characters. Document conversions can lose layout.

**PDF Tools** merges and reorders pages. The combined limit is 2,000 source pages and 50–200 MB depending on the browser’s memory estimate. Thumbnails render near the viewport. A missing preview does not by itself prevent export. The hosted site can export in a worker. Direct-file use has a main-thread fallback.

## Video conversion

In **File Convert**, choose a video up to 50 MB. Common inputs include MP4,
MOV, WebM, MKV, AVI, M4V, and MPEG. Choose MP4 or WebM for video, or **Extract
Audio (MP3)** to download the first audio track. The video engine loads
when you choose an output and processes the file locally in your browser.
The Pages build loads its own FFmpeg core. Opening index.html directly uses the pinned CDN core because browsers restrict local module workers.
Clear cancels a running conversion. Large or high-resolution inputs can still exceed browser memory limits.

## EPUB reader

Open **Reader** from the home screen or tool bar, then choose or drop an
unencrypted `.epub` file (up to 50 MB). Books are read locally in the browser.
An open book fills the browser content area. Use the layout button to cycle
between continuous scrolling, one page, and two pages. Two pages display as one
on narrow screens. Click or tap either side, or use the left and right arrow keys,
to turn pages. Click or tap the center to toggle the toolbar. The toolbar includes book search and a table of
contents. Click or tap the upper-right corner to save a place, and open or remove saved
bookmarks from the table of contents. Bookmarks are stored locally for each book.
The **A** menu controls text size, font, reading colors, alignment, and scroll-mode
text width. **Library** returns to recent books.
Left-aligned mode removes publisher first-line indents so paragraphs sit flush left.

Close a book to see **Recent books**. Click a title to reopen it, or use its small
× button to remove the saved copy and reading position. Up to ten recent EPUBs
are kept locally in this browser using IndexedDB, with a session-only fallback
when browser storage is unavailable. Font, text size, reading colors, text width,
alignment, and your place are remembered when local storage is available.

## Units, Words and time tools

**Units** accepts grouped amounts like `1,000.5` and scientific notation like `-2e-3`. Press Space to advance from amount to source, then again to accept the source. Use ↑ and ↓ to cycle suggestions. In the destination field, Space accepts and Enter saves a valid result to history and returns focus to the amount. Currency rates are fixed estimates.

**Words** updates as you type. **Clock** shows local and world times. **Stopwatch** keeps elapsed time when you switch tools. **Timer** and **Alarm** use saved deadlines when browser storage is available. Keep the page open for alerts. Browser suspension, sound settings and notification permissions can delay or suppress them.

## Speed

**Speed** contacts Cloudflare after you start a test. Full uses substantially more data than Quick. Displayed transfer sizes exclude protocol overhead.

## Building and testing

Use Node 24. See [AGENTS.md](AGENTS.md) for the module map and change checklist.

```sh
npm ci
npm run build
```

The build regenerates the tracked standalone `js/app.bundle.js` and creates `dist/` with content-hashed JS chunks and CSS for Pages. Never edit either output directly.
Run `npm run preview` to serve `dist/` at <http://127.0.0.1:8176/knickknacks/>.
Install Chromium with `npx playwright install chromium`, then run `npm test`.
Set `CHANNEL` to `chrome` or `msedge` to use an installed browser.
The synthetic video fixture is a 0.6 second 96×64 blue frame sequence with a 440 Hz tone.
Run `node tests/bench.mjs`, `node tests/pdf-benchmark.mjs` and `node tests/tools-benchmark.mjs` for local measurements.
For the legacy comparison, set `BASELINE` to an extracted `f834937` site and `OLD_PDF` to the separate pdfjs-dist 3.11.174 build directory. Only use synthetic fixtures for that test.

Pull requests run the clean build and browser tests. The Pages job is restricted to manual runs on main with publish explicitly selected. It requires GitHub Actions as the Pages source. No settings change is performed by the build.

## Runtime dependencies

SheetJS Community Edition 0.20.3 is vendored from https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js.
The Reader uses the checked-in epub.js 0.3.93 distribution with the top-level `vendor/jszip.min.js`. The build runs `vendor.mjs` to copy or bundle npm dependencies and their notices.
FFmpeg core 0.12.10 is the single-threaded WebAssembly build from @ffmpeg/core. See https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.12.10 and vendor/licenses for notices.

## Browser coverage and Fallow

After the production build and tests, run the following from the checkout.

```sh
npm run coverage
npx fallow --coverage coverage/coverage-final.json --format json --quiet
```

The normal tests exercise the production site. Coverage runs the same four suites on a separate unminified build in `coverage/site`. Playwright records Chromium V8 counters before each reload and page close. Source maps associate the counters with application modules, and the runner merges the records into Istanbul JSON. No counters or source maps go into the production bundle. Regenerate coverage after changing the source.

The percentages cover mapped page scripts. They exclude vendor libraries, test code, the separately running worker contexts and direct file-URL scripts. The PDF tests also force the main-thread fallback and verify the downloaded result. Fallow uses estimates for functions without an exact mapping. The full health report can still flag functions even when all tests pass.

Fallow tracks the PDF export worker and scripts launched by the test runner as entry points. It excludes third-party and generated files. Its dependency exceptions match packages loaded through the asset paths in `vendor.mjs` plus the virtual `ffmpeg-worker-source` module defined by the build. Keep this list in sync when adding or removing copied libraries.
