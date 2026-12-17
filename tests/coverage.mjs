import {readFile, writeFile} from 'node:fs/promises';
import {resolve, basename, sep} from 'node:path';
import v8ToIstanbul from 'v8-to-istanbul';
import istanbul from 'istanbul-lib-coverage';

const map = istanbul.createCoverageMap({});
const enabled = process.env.COLLECT_COVERAGE === '1';

export async function startCoverage(page) {
  if (enabled) await page.coverage.startJSCoverage({resetOnNavigation:true});
}

// Chromium discards execution counters on reload. Flush before replacing the document.
export async function reloadPage(page) {
  await saveCoverage(page);
  await startCoverage(page);
  await page.reload();
}

async function mapScript(script) {
  const file = resolve('coverage/site/js', basename(script.url));
  const sourceMap = JSON.parse(await readFile(file+'.map','utf8'));
  const converter = v8ToIstanbul(file, 0, {source:script.source, sourceMap:{sourcemap:sourceMap}});
  await converter.load();
  converter.applyCoverage(script.functions);
  for (const [path, data] of Object.entries(converter.toIstanbul())) {
    if (path.startsWith(resolve('js') + sep)) map.addFileCoverage(data);
  }
  converter.destroy();
}

export async function saveCoverage(page) {
  if (!enabled) return;
  const scripts = await page.coverage.stopJSCoverage();
  const application = scripts.filter(script => script.url.startsWith(process.env.BASE_URL + 'js/'));
  for (const script of application) await mapScript(script);
  if (!map.files().length) throw new Error('No application coverage for '+process.argv[1]);
  await writeFile('coverage/'+basename(process.argv[1])+'.json', JSON.stringify(map));
}

export async function mergeCoverage(suites) {
  for (const suite of suites) {
    map.merge(JSON.parse(await readFile('coverage/'+suite+'.mjs.json','utf8')));
  }
  if (!map.files().length) throw new Error('No application source files mapped');
  for (const file of map.files()) console.log(basename(file),map.fileCoverageFor(file).toSummary().lines.pct+'% lines');
  console.log('Browser coverage', map.getCoverageSummary().toJSON());
  await writeFile('coverage/coverage-final.json',JSON.stringify(map));
}
