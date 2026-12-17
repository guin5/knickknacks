# Knickknacks

Open `index.html` in a browser, or serve this directory with a static web server.
The checked-in `js/app.bundle.js` supports both ways of opening the site.
File Convert offers outputs immediately. Choose one to download, or calculate sizes for comparison.
Multi-sheet workbooks default to a ZIP of individual CSVs. After parsing, the sheet menu also allows individual CSV downloads.
The site serves its document libraries locally. The standalone file version uses a bundled PDF.js fallback.
PDF text export uses Noto Sans and reports characters missing from that font.

## Video conversion

In **File Convert**, choose a video up to 50 MB. Common inputs include MP4,
MOV, WebM, MKV, AVI, M4V, and MPEG. Choose MP4 or WebM for video, or **Extract
Audio (MP3)** to download the first audio track. The video engine downloads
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

## Updating JavaScript

Edit the source modules in `js/`, then rebuild the browser bundle:

```sh
npm ci
npm run build
```

Use Node 24. The build creates a minified standalone bundle and a separate dist directory with content-hashed JS chunks and CSS for Pages.
Run **npm run preview** to serve dist at http://127.0.0.1:8176/knickknacks/.
Install Chromium with **npx playwright install chromium**, then run **npm test**.
Set CHANNEL to chrome or msedge to use an installed browser.
The synthetic video fixture is a 0.6 second 96×64 blue frame sequence with a 440 Hz tone.
Run **node tests/bench.mjs**, **node tests/pdf-benchmark.mjs** and **node tests/tools-benchmark.mjs** for local measurements.
For the legacy comparison, set BASELINE to an extracted f834937 site and OLD_PDF to the separate pdfjs-dist 3.11.174 build directory. Only use synthetic fixtures for that test.

Pull requests run the clean build and browser tests. The Pages job is restricted to manual runs on main with publish explicitly selected. It requires GitHub Actions as the Pages source. No settings change is performed by the build.

## Runtime dependencies

SheetJS Community Edition 0.20.3 is vendored from https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js.
The other generated libraries are copied or bundled by vendor.mjs from package-lock.json.
FFmpeg core 0.12.10 is the single-threaded WebAssembly build from @ffmpeg/core. See https://github.com/ffmpegwasm/ffmpeg.wasm/tree/v0.12.10 and vendor/licenses for notices.
Speed uses Cloudflare network traffic only after Start Test. Sizes describe configured payloads, excluding protocol overhead. Alert state uses local storage when available.

## Browser coverage and Fallow

After installing dependencies and Chromium, run these commands from the checkout.

```sh
npm run build
npm test
npm run coverage
npx fallow --coverage coverage/coverage-final.json --format json --quiet
```

The normal tests exercise the production site. Coverage runs the same four suites on a separate unminified build in `coverage/site`. Playwright records Chromium V8 counters before each reload and page close. Source maps associate the counters with application modules, and the runner merges the records into Istanbul JSON. No counters or source maps go into the production bundle. Regenerate coverage after changing the source.

The percentages cover mapped page scripts. They exclude vendor libraries, test code, the separately running worker contexts and direct file-URL scripts. The PDF tests also force the main-thread fallback and verify the downloaded result. Fallow uses estimates for functions without an exact mapping. The full health report can still flag functions even when all tests pass.

Fallow tracks the PDF export worker and scripts launched by the test runner as entry points. It excludes third-party and generated files. Its dependency exceptions match packages loaded through the asset paths in `vendor.mjs` plus the virtual `ffmpeg-worker-source` module defined by the build. Keep this list in sync when adding or removing copied libraries.
