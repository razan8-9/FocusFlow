'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Energy = require('../src/energy.js');

test('suggest maps each level to size, duration and timer', () => {
  const low = Energy.suggest('low');
  assert.equal(low.taskSize, 'tiny');
  assert.equal(low.timerMinutes, 10);
  assert.ok(low.maxMinutes < Energy.suggest('medium').maxMinutes);
  assert.ok(Energy.suggest('medium').maxMinutes < Energy.suggest('high').maxMinutes);
  assert.equal(Energy.suggest('high').timerMinutes, 25);
});

test('unknown levels are rejected, case is forgiven', () => {
  assert.equal(Energy.suggest('exhausted'), null);
  assert.equal(Energy.suggest(''), null);
  assert.equal(Energy.suggest(' LOW ').level, 'low');
});

test('createCheckIn keeps the note and timestamp', () => {
  const c = Energy.createCheckIn('medium', '  foggy  ', 1234);
  assert.deepEqual(c, { level: 'medium', note: 'foggy', at: 1234 });
  assert.equal(Energy.createCheckIn('nope'), null);
});

test('taskMinutes prefers estimate, then remaining steps, then a default', () => {
  assert.equal(Energy.taskMinutes({ estimate: 7, steps: [{ minutes: 30, done: false }] }), 7);
  assert.equal(Energy.taskMinutes({ steps: [
    { minutes: 5, done: true }, { minutes: 10, done: false }
  ] }), 10);
  assert.equal(Energy.taskMinutes({}), 15);
});

test('filterSuggestions fits low energy to tiny tasks, parks the rest', () => {
  const tasks = [
    { id: 'a', title: 'Big report', estimate: 45 },
    { id: 'b', title: 'Water plants', estimate: 5 },
    { id: 'c', title: 'Short email', estimate: 10 }
  ];
  const result = Energy.filterSuggestions(tasks, 'low');
  assert.deepEqual(result.fitting.map(t => t.id).sort(), ['b', 'c']);
  assert.deepEqual(result.tooBigForNow.map(t => t.id), ['a']);
  // Nothing is silently dropped.
  assert.equal(result.fitting.length + result.tooBigForNow.length, tasks.length);
});

test('fitting tasks are ranked closest to the suggested size first', () => {
  const tasks = [
    { id: 'far', title: 'x', estimate: 25 },
    { id: 'near', title: 'y', estimate: 15 }
  ];
  const result = Energy.filterSuggestions(tasks, 'medium');
  assert.equal(result.fitting[0].id, 'near');
});

test('no check-in yet means everything fits', () => {
  const tasks = [{ id: 'a', title: 'Big', estimate: 90 }];
  const result = Energy.filterSuggestions(tasks, null);
  assert.equal(result.fitting.length, 1);
  assert.equal(result.profile, null);
});
