const engineUrl = 'https://cdn.jsdelivr.net/npm/@cloudflare/speedtest@1.17.0/+esm';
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
let SpeedTest;
let importAttempts = 0;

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
  runButton.disabled = true;
  runButton.textContent = 'Running…';
  status.textContent = '';
  renderStages(null, renderResults());

  try {
    if (!SpeedTest) {
      const attempt = importAttempts++;
      const url = attempt ? engineUrl + '?retry=' + attempt : engineUrl;
      ({ default: SpeedTest } = await import(url));
    }

    const test = new SpeedTest({
      autoStart: false,
      measurements: measurementSteps,
      measureDownloadLoadedLatency: false,
      measureUploadLoadedLatency: false,
      abortRequestDuration: 12000,
      abortTestDuration: 60000,
      logMeasurementApiUrl: null,
      logAimApiUrl: null,
    });
    let activeType;
    test.onPhaseChange = ({ measurement }) => {
      if (measurement.type === activeType) return;
      activeType = measurement.type;
      renderStages(activeType, renderResults(test.results));
    };
    test.onResultsChange = () => renderResults(test.results);
    test.onFinish = results => {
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
    console.error('Speed test failed to start', error);
    renderStages(null, {});
    status.textContent = 'Could not start the speed test. Try again.';
    runButton.textContent = 'Try Again';
    runButton.disabled = false;
  }
});
