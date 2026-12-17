# Working on Knickknacks

## Source and runtime

- This is a static browser app. Edit `index.html`, `style.css` and ES modules in `js/`. Keep DOM IDs, hash routes and selectors in sync. Use relative URLs so assets work under `/knickknacks/` and from a local file.
- `js/app.js` initializes tools through imports and dispatches `toolchange` on window with the active tab ID in `detail`. Clock and Stopwatch use it to gate rendering. Timer and Alarm must restore deadlines even when another tool opens first. Both use `audio.js` and `util.js`.
- PDF Tools, Reader and Speed load on demand. Load JSZip before epub.js. Reader storage lives in `epub-library.js`. PDF export and its main-thread fallback share `pdf-copy.js`. Keep worker imports relative to the worker.
- File Convert loads codecs as needed. Keep asynchronous work tied to its selection and discard stale results. Never upload file contents or names. Direct-file video conversion fetches engine code from a pinned CDN. Speed sends synthetic network traffic only on request.
- Preserve keyboard navigation, reduced motion and focus. In Units, `index.html`, `units.js` and the palette CSS share a sizing and autocomplete contract. Compare narrow and wide layouts before and after changes. Check incomplete exponents, ghost text, arrows, Tab in both directions, empty Backspace, default destination, mismatch feedback and Enter history. Compare caret placement, widths, easing and timing.

## Build and verify

1. Use Node 24. Run `npm ci` and `npx playwright install chromium` once per clean setup. An installed Chrome or Edge also works with `CHANNEL=chrome` or `CHANNEL=msedge`.
2. Run `npm run build` before `npm test`. Tests serve the built Pages site. For a focused run use `node tests/run.mjs tools` (or `integration`, `pdf`, `reader`). Add a regression case for each fix. Use synthetic files.
3. For loader or asset changes check both root `index.html` and `npm run preview`. For performance work compare the same fixtures and browser before and after. See README for benchmarks and coverage.
4. Regenerate coverage before using it with Fallow. Keep entry points and asset exceptions aligned with the build. Keep commits and deployment under explicit user control.

## Generated files

Never hand-edit `js/app.bundle.js` (tracked), `dist/`, `coverage/`, `.fallow/` or `node_modules/`. Regenerate the bundle with the build and include any resulting tracked changes. Use npm for the lockfile. `vendor.mjs` generates dependency copies and notices in `vendor/`. Keep third-party files intact, including separately supplied SheetJS and epub.js. Update their distributions and licenses together.
