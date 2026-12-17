try { (function() {
  const unitDB = {
      meter: { cat: 'length', factor: 1, names: ['m', 'meter', 'meters', 'metre', 'metres'], display: 'meters' },
      kilometer: { cat: 'length', factor: 1000, names: ['km', 'kilometer', 'kilometers'], display: 'kilometers' },
      centimeter: { cat: 'length', factor: 0.01, names: ['cm', 'centimeter', 'centimeters'], display: 'centimeters' },
      millimeter: { cat: 'length', factor: 0.001, names: ['mm', 'millimeter', 'millimeters'], display: 'millimeters' },
      mile: { cat: 'length', factor: 1609.344, names: ['mi', 'mile', 'miles'], display: 'miles' },
      yard: { cat: 'length', factor: 0.9144, names: ['yd', 'yard', 'yards'], display: 'yards' },
      foot: { cat: 'length', factor: 0.3048, names: ['ft', 'foot', 'feet'], display: 'feet' },
      inch: { cat: 'length', factor: 0.0254, names: ['in', 'inch', 'inches'], display: 'inches' },
      lightyear: { cat: 'length', factor: 9460730472580800, names: ['ly', 'lightyear', 'lightyears', 'light year', 'light years'], display: 'lightyears' },
      gram: { cat: 'mass', factor: 1, names: ['g', 'gram', 'grams'], display: 'grams' },
      kilogram: { cat: 'mass', factor: 1000, names: ['kg', 'kilogram', 'kilograms', 'kilo', 'kilos'], display: 'kilograms' },
      pound: { cat: 'mass', factor: 453.59237, names: ['lb', 'lbs', 'pound', 'pounds'], display: 'pounds' },
      ounce: { cat: 'mass', factor: 28.34952, names: ['oz', 'ounce', 'ounces'], display: 'ounces' },
      liter: { cat: 'volume', factor: 1, names: ['l', 'liter', 'liters', 'litre', 'litres'], display: 'liters' },
      milliliter: { cat: 'volume', factor: 0.001, names: ['ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'], display: 'milliliters' },
      gallon: { cat: 'volume', factor: 3.78541, names: ['gal', 'gallon', 'gallons'], display: 'gallons' },
      celsius: { cat: 'temp', names: ['c', '°c', 'celsius'], display: '°C' },
      fahrenheit: { cat: 'temp', names: ['f', '°f', 'fahrenheit'], display: '°F' },
      kelvin: { cat: 'temp', names: ['k', 'kelvin'], display: 'K' },
      second: { cat: 'time', factor: 1, names: ['s', 'sec', 'second', 'seconds'], display: 'seconds' },
      minute: { cat: 'time', factor: 60, names: ['min', 'minute', 'minutes'], display: 'minutes' },
      hour: { cat: 'time', factor: 3600, names: ['h', 'hr', 'hour', 'hours'], display: 'hours' },
      day: { cat: 'time', factor: 86400, names: ['d', 'day', 'days'], display: 'days' },
      usd: { cat: 'currency', factor: 1, names: ['usd', '$', 'dollar', 'dollars', 'us', 'american', 'america', 'united states'], display: 'USD' },
      eur: { cat: 'currency', factor: 1.09, names: ['eur', '€', 'euro', 'euros', 'eu', 'european', 'europe'], display: 'EUR' },
      gbp: { cat: 'currency', factor: 1.34, names: ['gbp', '£', 'pound sterling', 'pounds sterling', 'uk', 'british', 'britain', 'england', 'english'], display: 'GBP' }
  };

  const numIn = document.getElementById('num-in');
  const numMeasure = document.getElementById('num-measure');
  const resultDisplay = document.getElementById('result-display');
  const historyContainer = document.getElementById('history-container');

  // Cycling changes the preview only. Keep the typed query and accepted unit separate.
  const srcState = { input: document.getElementById('src-in'), ghost: document.getElementById('src-ghost'), measure: document.getElementById('src-measure'), query: '', matches: [], selectedIdx: 0, acceptedUnit: null };
  const destState = { input: document.getElementById('dest-in'), ghost: document.getElementById('dest-ghost'), measure: document.getElementById('dest-measure'), query: '', matches: [], selectedIdx: 0, acceptedUnit: null };

  updateMeasure(numIn, numMeasure, null); updateUI(srcState); updateUI(destState);
  numIn.setAttribute('aria-describedby', 'unit-input-hint');
  const hint = document.querySelector('#tab-units .hint-text');
  hint.id = 'unit-input-hint';
  hint.textContent = 'Space to jump · Try 1,000.5 or 2e-3';
  resultDisplay.setAttribute('aria-live', 'polite');

  // The first alias drives both ghost text and conversion previews. Prefer short exact symbols.
  function findMatches(query) {
      if (!query) return [];
      let results = [];
      for (const [unitId, data] of Object.entries(unitDB)) {
          for (const name of data.names) if (name.startsWith(query.toLowerCase())) results.push({ unitId, matchStr: name, cat: data.cat });
      }
      return results.sort((a, b) => (a.matchStr.length - b.matchStr.length) || a.matchStr.localeCompare(b.matchStr));
  }

  function updateMeasure(inputEl, measureEl, fullText) { measureEl.textContent = fullText || inputEl.value || (inputEl.id === 'num-in' ? '0' : 'unit'); }

  function updateUI(state) {
      let typed = state.query || '', remainder = '', placeholderText = 'unit'; 
      if (state.matches.length > 0 && typed) { remainder = state.matches[state.selectedIdx].matchStr.substring(typed.length); } 
      else if (!typed && state === destState && srcState.acceptedUnit) { remainder = getDefaultDestAbbrev(srcState.acceptedUnit, unitDB[srcState.acceptedUnit].cat); }
      const typedSpan = document.createElement('span');
      const remainderSpan = document.createElement('span');
      typedSpan.style.color = typed || remainder ? 'var(--text)' : 'var(--border)';
      typedSpan.textContent = typed || (!remainder ? placeholderText : '');
      remainderSpan.style.color = 'var(--ghost)';
      remainderSpan.textContent = remainder;
      state.ghost.replaceChildren(typedSpan, remainderSpan);
      updateMeasure(state.input, state.measure, (typed + remainder) || placeholderText);
  }

  function acceptCompletion(state, autoAdvanceTo) {
      let accepted = null;
      if (state.matches.length > 0) { accepted = state.matches[state.selectedIdx]; state.acceptedUnit = accepted.unitId; state.input.value = accepted.matchStr; state.query = accepted.matchStr; } 
      else if (state === destState && !state.query && srcState.acceptedUnit) {
          const matches = findMatches(getDefaultDestAbbrev(srcState.acceptedUnit, unitDB[srcState.acceptedUnit].cat));
          if (matches.length > 0) { accepted = matches[0]; state.acceptedUnit = accepted.unitId; state.input.value = accepted.matchStr; state.query = accepted.matchStr; }
      } else if (state.acceptedUnit) { accepted = { unitId: state.acceptedUnit, cat: unitDB[state.acceptedUnit].cat }; }
      state.matches = []; updateUI(state); if (autoAdvanceTo) autoAdvanceTo.focus();
      return accepted;
  }

  const defaultDestinations = {
      mass: { srcToDest: { pound: 'kg', ounce: 'kg', stone: 'kg' }, default: 'lb' },
      length: { srcToDest: { foot: 'm', inch: 'm', mile: 'm', yard: 'm' }, default: 'ft' },
      temp: { srcToDest: { celsius: 'f' }, default: 'c' },
      time: { srcToDest: { minute: 'h', millisecond: 'h' }, default: 'min' },
      currency: { srcToDest: { usd: 'eur' }, default: 'usd' },
      volume: { srcToDest: { gallon: 'l', cup: 'l' }, default: 'gal' },
  };
  function getDefaultDestAbbrev(srcUnitId, cat) {
      const cfg = defaultDestinations[cat];
      return cfg ? (cfg.srcToDest[srcUnitId] || cfg.default) : 'm';
  }

  function resetUnit(state) {
      Object.assign(state, { query: '', acceptedUnit: null, matches: [], selectedIdx: 0 });
      state.input.value = '';
      updateUI(state);
  }

  function selectSource() {
      const accepted = acceptCompletion(srcState, destState.input);
      const previous = unitDB[destState.acceptedUnit];
      if (accepted && previous && previous.cat !== accepted.cat) resetUnit(destState);
      updateUI(destState);
  }

  function setQuery(state, query) {
      state.input.value = query;
      Object.assign(state, { query, matches: findMatches(query), acceptedUnit: null, selectedIdx: 0 });
      updateUI(state);
  }

  function handleUnitInputEvent(state) {
      const value = state.input.value;
      const prefix = state === srcState && value.match(/^(.+?)\s*to$/i)?.[1];
      if (prefix && findMatches(prefix).length) {
          setQuery(state, prefix);
          selectSource();
      } else {
          setQuery(state, value);
      }
      calculate();
  }

  function cycleMatch(state, step) {
      const count = state.matches.length;
      if (!count) return;
      state.selectedIdx = (state.selectedIdx + step + count) % count;
      updateUI(state);
      calculate();
  }

  function finishUnit(state, save) {
      if (state === srcState) selectSource();
      else {
          acceptCompletion(srcState, null);
          acceptCompletion(destState, null);
      }
      const formatted = calculate();
      if (save && formatted) commitToHistory(formatted);
  }

  // Let Tab move focus natively in both directions. Only forward Tab accepts a suggestion.
  // Space accepts the destination without saving. Enter also saves and returns to the amount.
  function handleUnitKeydown(e, state, previous) {
      if (e.isComposing) return;
      if (e.key === 'Tab') {
          if (!e.shiftKey) { acceptCompletion(state, null); calculate(); }
          return;
      }
      if (e.key === 'Enter' || e.key === ' ') finishUnit(state, state === destState && e.key === 'Enter');
      else if (e.key === 'ArrowDown') cycleMatch(state, 1);
      else if (e.key === 'ArrowUp') cycleMatch(state, -1);
      else if (e.key === 'Backspace' && !state.input.value) previous.focus();
      else return;
      e.preventDefault();
  }

  // fallow-ignore-next-line complexity
  function doMath(val, srcUnitId, destUnitId) {
      const src = unitDB[srcUnitId], dest = unitDB[destUnitId];
      if (srcUnitId === destUnitId) return val;
      if (src.cat === 'temp') {
          let c = val;
          if (srcUnitId === 'fahrenheit') c = (val - 32) / 1.8; else if (srcUnitId === 'kelvin') c = val - 273.15;
          if (destUnitId === 'celsius') return c; if (destUnitId === 'fahrenheit') return (c * 1.8) + 32; if (destUnitId === 'kelvin') return c + 273.15;
      } 
      return val * (src.factor / dest.factor);
  }

  // Validate grouping before stripping commas. Capture the mantissa alone for the underflow check.
  const amountPattern = /^([+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+))(?:e[+-]?\d+)?$/i;
  function parseAmount(text) {
      const value = text.trim();
      const match = amountPattern.exec(value);
      if (!match) return NaN;
      const number = Number(value.replace(/,/g, ''));
      // A nonzero mantissa that rounds to zero is outside Number's range.
      if (number === 0 && /[1-9]/.test(match[1])) return NaN;
      return number;
  }

  let decimal;
  // Both signs share the same thresholds. Handle ±0 before testing for tiny magnitudes.
  function formatResult(value) {
      if (value === 0) return '0';
      const magnitude = Math.abs(value);
      if (magnitude < 1e-9 || magnitude >= 1e12) {
          const [digits, exponent] = value.toExponential(7).split('e');
          return Number(digits) + 'e' + exponent;
      }
      return formatDecimal(value);
  }

  function formatDecimal(value) {
      if (Number.isInteger(value)) return String(value);
      decimal ??= new Intl.NumberFormat('en-US', { useGrouping: false, maximumSignificantDigits: 8 });
      return decimal.format(value);
  }

  // Keep partial exponents editable (e.g. "2e-"). Expose the error once focus leaves the field.
  function amountError(message) {
      numIn.setCustomValidity(message);
      const show = !!message && document.activeElement !== numIn;
      numIn.setAttribute('aria-invalid', String(show));
      numIn.setAttribute('aria-describedby', show ? 'unit-input-hint result-display' : 'unit-input-hint');
      if (show) {
          resultDisplay.textContent = message;
          resultDisplay.classList.add('error','show');
      }
  }

  // Temperature offsets can legitimately map a nonzero input to zero.
  function lostMagnitude(input, output, from) {
      return output === 0 && input !== 0 && unitDB[from].cat !== 'temp';
  }

  function conversion(value, from, to) {
      const result = doMath(value, from, to);
      if (!Number.isFinite(result) || lostMagnitude(value, result, from)) {
          amountError('Result outside numeric range. Try a different amount or unit.');
          return null;
      }
      return formatResult(result);
  }

  function selectedUnit(state) {
      return state.acceptedUnit || state.matches[state.selectedIdx]?.unitId;
  }

  function destination(from) {
      if (destState.query) return selectedUnit(destState);
      const abbreviation = getDefaultDestAbbrev(from, unitDB[from].cat);
      return findMatches(abbreviation)[0]?.unitId;
  }

  function showMismatch() {
      if (!srcState.acceptedUnit || !destState.acceptedUnit) return;
      resultDisplay.textContent = 'Hmm, mismatched categories.';
      resultDisplay.classList.add('error', 'show', 'bounce');
  }

  /**
   * Refresh the preview. Returns a history value only when both units are accepted.
   * @returns {string|undefined}
   */
  function calculate() {
      resultDisplay.classList.remove('error', 'preview', 'show', 'bounce');
      resultDisplay.textContent = '';
      amountError('');
      if (!numIn.value.trim()) return;
      const val = parseAmount(numIn.value);
      if (!Number.isFinite(val)) {
          amountError('Enter a valid number within range, such as 1,000.5 or 2e-3.');
          return;
      }
      const from = selectedUnit(srcState);
      if (!from) return;
      const to = destination(from);
      if (!to) return;
      if (unitDB[from].cat !== unitDB[to].cat) return showMismatch();
      const formatted = conversion(val, from, to);
      if (formatted === null) return;
      resultDisplay.textContent = formatted + ' ' + unitDB[to].display + (unitDB[to].cat === 'currency' ? ' (estimate)' : '');
      resultDisplay.classList.add('show');
      if (srcState.acceptedUnit && destState.acceptedUnit) return formatted;
      resultDisplay.classList.add('preview');
  }

  function commitToHistory(formatted) {
      const dest = unitDB[destState.acceptedUnit];
      const item = document.createElement('div'); item.className = 'history-item';
      const srcPart = document.createElement('span');
      srcPart.className = 'src-part';
      srcPart.textContent = `${numIn.value} ${srcState.input.value}`;
      const equals = document.createElement('span');
      equals.className = 'equals';
      equals.textContent = '=';
      const destPart = document.createElement('span');
      destPart.className = 'dest-part';
      destPart.textContent = `${formatted} ${destState.input.value}${dest.cat === "currency" ? " (estimate)" : ""}`;
      item.append(srcPart, equals, destPart);
      historyContainer.prepend(item);
      numIn.value = '';
      resetUnit(srcState);
      resetUnit(destState);
      updateMeasure(numIn, numMeasure, null);
      numIn.focus();
      calculate();
  }

  // Move focus only for a complete amount and exact alias. An unfinished exponent can still grow.
  function splitAmountAndUnit(text) {
      const match = text.trim().match(/^([+\-\d.,]+(?:e[+-]?\d+)?)\s*([a-z°$€£¥₹]+)$/i);
      if (!match || !Number.isFinite(parseAmount(match[1]))) return;
      const [,amount,unit] = match;
      if (findMatches(unit).some(candidate => candidate.matchStr === unit.toLowerCase())) return {amount, unit};
  }

  function onAmountInput(event) {
      if (event.isComposing) return;
      const parts = splitAmountAndUnit(numIn.value);
      if (parts) {
          numIn.value = parts.amount;
          setQuery(srcState, parts.unit);
          srcState.input.focus();
      }
      updateMeasure(numIn, numMeasure, null);
      calculate();
  }
  numIn.addEventListener('input', onAmountInput);
  numIn.addEventListener('compositionend', onAmountInput);
  numIn.addEventListener('blur', calculate);
  numIn.addEventListener('keydown', e => {
      if (e.isComposing || !['Enter', ' '].includes(e.key)) return;
      e.preventDefault();
      if (numIn.value) srcState.input.focus();
  });
  srcState.input.addEventListener('input', () => handleUnitInputEvent(srcState));
  srcState.input.addEventListener('keydown', (e) => handleUnitKeydown(e, srcState, numIn));
  destState.input.addEventListener('input', () => handleUnitInputEvent(destState));
  destState.input.addEventListener('keydown', (e) => handleUnitKeydown(e, destState, srcState.input));
})(); } catch (e) { console.error('Units converter failed to init', e); }
