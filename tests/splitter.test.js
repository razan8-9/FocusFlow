'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Splitter = require('../src/splitter.js');

test('detectType recognises task types by verb/keyword', () => {
  assert.equal(Splitter.detectType('Email Dana about Thursday'), 'email');
  assert.equal(Splitter.detectType('Clean the kitchen'), 'clean');
  assert.equal(Splitter.detectType('Write the cover letter'), 'write');
  assert.equal(Splitter.detectType('Buy cat food'), 'errand');
  assert.equal(Splitter.detectType('Call the dentist'), 'call');
  assert.equal(Splitter.detectType('Fix the login bug'), 'code');
  assert.equal(Splitter.detectType('Study chapter 4'), 'study');
  assert.equal(Splitter.detectType('Something vague'), 'generic');
});

test('splitTask gives tiny steps with estimates for a single task', () => {
  const result = Splitter.splitTask('Email Dana about Thursday');
  assert.equal(result.type, 'email');
  assert.ok(result.steps.length >= 4);
  assert.ok(result.steps.every(s => s.minutes > 0 && s.minutes <= 10));
  assert.ok(result.steps.every(s => s.done === false));
  assert.equal(result.totalMinutes,
    result.steps.reduce((sum, s) => sum + s.minutes, 0));
});

test('first step is a small physical action, not the whole task', () => {
  const result = Splitter.splitTask('Clean the whole apartment');
  assert.match(result.steps[0].text, /music|bag/i);
  assert.ok(result.steps[0].minutes <= 3);
});

test('conjunctions split multiple actions, each with its own steps', () => {
  const parts = Splitter.splitConjunctions('email Dana and book the dentist, then buy milk');
  assert.equal(parts.length, 3);
  const result = Splitter.splitTask('email Dana and buy milk');
  assert.equal(result.parts.length, 2);
  // Both parts are named in their steps so context is not lost.
  assert.ok(result.steps.some(s => /email Dana/i.test(s.text)));
  assert.ok(result.steps.some(s => /buy milk/i.test(s.text)));
});

test('"and" inside a noun phrase does not split the task', () => {
  assert.deepEqual(Splitter.splitConjunctions('buy fish and chips'), ['buy fish and chips']);
});

test('empty input yields no steps instead of throwing', () => {
  assert.deepEqual(Splitter.splitTask('').steps, []);
  assert.deepEqual(Splitter.splitTask('   ').steps, []);
  assert.deepEqual(Splitter.splitTask(null).steps, []);
});

test('every template step is small (<= 15 minutes)', () => {
  for (const [type, steps] of Object.entries(Splitter.TEMPLATES)) {
    for (const step of steps) {
      assert.ok(step.minutes <= 15, `${type}: "${step.text}" is ${step.minutes}m`);
    }
  }
});
