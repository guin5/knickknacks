import { loadScript } from './util.js';
const measurementSteps = [
  { type: 'latency', numPackets: 20 },
  { type: 'download', bytes: 1e5, count: 9 },
  { type: 'download', bytes: 1e6, count: 8 },
  { type: 'download', bytes: 1e7, count: 6 },
  { type: 'download', bytes: 2.5e7, count: 4 },
  { type: 'download', bytes: 1e8, count: 3 },
  { type: 'download', bytes: 2.5e8, count: 2 },
  { type: 'upload', bytes: 1e5, count: 8 },
  { type: 'upload', bytes: 1e6, count: 6 },
  { type: 'upload', bytes: 1e7, count: 4 },
  { type: 'upload', bytes: 2.5e7, count: 4 },
  { type: 'upload', bytes: 5e7, count: 3 },
];

const stages = [...document.querySelectorAll('[data-speed-stage]')];
const status = document.getElementById('speedPhase');
const runButton = document.getElementById('speedRunBtn');
const mode = document.getElementById('speedMode');
let current;

function renderResults(results) {
  const summary = results?.getSummary() ?? {};
  for (const stage of stages) {
    const type = stage.dataset.speedStage;
    const value = summary[type];
    stage.querySelector('.speed-stat-value').textContent = Number.isFinite(value)
      ? type === 'latency' ? Math.round(value) + ' ms' : (value / 1e6).toFixed(1) + ' Mbps'
      : '—';
  }
  return summary;
}

function renderStages(activeType, summary) {
  const activeIndex = stages.findIndex(stage => stage.dataset.speedStage === activeType);
  for (const [index, stage] of stages.entries()) {
    if (index === activeIndex) stage.setAttribute('aria-current', 'step');
    else stage.removeAttribute('aria-current');
    const passed = activeType === null || index < activeIndex;
    stage.toggleAttribute('data-done', passed && Number.isFinite(summary[stage.dataset.speedStage]));
  }
}

runButton.addEventListener('click', async () => {
  if (current) {
    current.stop('Stopped');
    return;
  }
  runButton.textContent = 'Stop';
  mode.disabled = true;
  status.textContent = 'Loading…';
  renderStages(null, renderResults());
  let test;
  const job = current = { stop(message) {
    if (current !== job) return;
    // Invalidate the job before pausing so late engine callbacks cannot overwrite the stopped state.
    current = null;
    test?.pause();
    renderStages(null,renderResults(test?.results));
    status.textContent = message;
    mode.disabled = false;
    runButton.textContent = 'Try Again';
  }};
  try {
    await loadScript('./vendor/speed.js');
    if (current !== job) return;
    status.textContent = '';
    test = new CloudflareTest.default({
      autoStart: false,
      measurements: mode.value === 'full' ? measurementSteps : measurementSteps.filter(step => !step.bytes || step.bytes <= 1e6),
      measureDownloadLoadedLatency: false,
      measureUploadLoadedLatency: false,
      abortRequestDuration: 12000,
      abortTestDuration: 60000,
      logMeasurementApiUrl: null,
      logAimApiUrl: null,
    });
    let activeType;
    test.onPhaseChange = ({ measurement }) => {
      if (current !== job || measurement.type === activeType) return;
      activeType = measurement.type;
      renderStages(activeType, renderResults(test.results));
    };
    test.onResultsChange = () => current === job && renderResults(test.results);
    test.onError = () => job.stop('Connection interrupted. Try again.');
    test.onFinish = results => {
      if (current !== job) return;
      current = null; mode.disabled = false;
      const summary = renderResults(results);
      renderStages(null, summary);
      const count = stages.filter(stage => Number.isFinite(summary[stage.dataset.speedStage])).length;
      status.textContent = count === stages.length ? 'Test complete'
        : count ? 'Partial results. Try again for all three measurements.'
        : 'Could not measure your connection. Try again.';
      runButton.textContent = count === stages.length ? 'Run Again' : 'Try Again';
      runButton.disabled = false;
    };
    test.play();
  } catch (error) {
    job.stop('Could not start the speed test. Try again.');
  }
});
