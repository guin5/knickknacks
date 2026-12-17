import { performance } from 'node:perf_hooks';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const source = readFileSync('js/wordcount.js','utf8');
const summarize = Function(source.slice(source.indexOf('function summarize('), source.indexOf('function render(')) + ';return summarize')();
function original(text) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/).length : 0;
  const charsNoSpace = text.replace(/\s/g, '').length;
  const sentences = trimmed ? trimmed.split(/[.!?]+/).filter(s => s.trim().length > 0).length : 0;
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).filter(p => p.trim().length > 0).length : 0;
  return { words, chars: text.length, charsNoSpace, sentences, paragraphs };
}
function measure(fn) {
  const times = [];
  for (let i = 0; i < 12; i++) {
    const start = performance.now();
    fn();
    if (i > 2) times.push(performance.now() - start);
  }
  return times.sort((a,b) => a-b)[Math.floor(times.length / 2)].toFixed(2);
}
const text = 'Mechanical engineering: one two.\n\nThree\u00a0four!\n'.repeat(100000);
const {splitIndex, ...actual} = summarize(text, 0, 0);
assert.deepEqual(actual, original(text));
console.log('Words, character count', text.length, 'old median ms:', measure(() => original(text)), 'new median ms:', measure(() => summarize(text, 0, 0)));
const zones = ['America/New_York', 'Europe/London','Asia/Kolkata','Asia/Tokyo'];
const opts = {hour:'2-digit',minute:'2-digit',hour12:true};
const dates = Array.from({length:60},(_,i) => new Date(1_700_000_000_000 + i * 1000));
const formats = zones.map(timeZone => new Intl.DateTimeFormat('en-US', {...opts,timeZone}));
console.log('Clock, 60 city refresh ticks old median ms:', measure(() => dates.map(date => zones.map(timeZone => date.toLocaleTimeString('en-US',{...opts,timeZone})))), 'new once-per-minute formatter median ms:', measure(() => formats.map(format => format.format(dates[0]))));
