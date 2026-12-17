'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Timer = require('../src/timer.js');

const MIN = 60 * 1000;

test('presets are the gentle 10/15/25', () => {
  assert.deepEqual(Timer.PRESETS, [10, 15, 25]);
  assert.equal(Timer.createTimer(10).durationMs, 10 * MIN);
  assert.equal(Timer.createTimer().durationMs, 15 * MIN); // sensible default
});

test('start -> tick -> done at zero, never below', () => {
  let timer = Timer.start(Timer.createTimer(10), 0, 'Email Dana');
  assert.equal(timer.status, 'running');
  assert.equal(Timer.remainingAt(timer, 5 * MIN), 5 * MIN);
  timer = Timer.tick(timer, 5 * MIN);
  assert.equal(timer.status, 'running');
  timer = Timer.tick(timer, 10 * MIN);
  assert.equal(timer.status, 'done');
  assert.equal(Timer.remainingAt(timer, 99 * MIN), 0);
  assert.equal(Timer.progress(timer, 99 * MIN), 1);
});

test('pause freezes remaining time; resume continues from there', () => {
  let timer = Timer.start(Timer.createTimer(15), 0);
  timer = Timer.pause(timer, 5 * MIN);
  assert.equal(timer.status, 'paused');
  assert.equal(Timer.remainingAt(timer, 60 * MIN), 10 * MIN); // time stands still
  timer = Timer.resume(timer, 60 * MIN);
  assert.equal(timer.status, 'running');
  assert.equal(Timer.remainingAt(timer, 65 * MIN), 5 * MIN);
  timer = Timer.tick(timer, 70 * MIN);
  assert.equal(timer.status, 'done');
});

test('invalid transitions are no-ops, not errors', () => {
  const idle = Timer.createTimer(10);
  assert.equal(Timer.pause(idle, 0), idle);
  assert.equal(Timer.resume(idle, 0), idle);
  const running = Timer.start(idle, 0);
  assert.equal(Timer.start(running, 1000), running);
  assert.equal(Timer.setDuration(running, 25), running); // no mid-session changes
});

test('starting again after done begins a fresh session', () => {
  let timer = Timer.tick(Timer.start(Timer.createTimer(10), 0), 10 * MIN);
  assert.equal(timer.status, 'done');
  timer = Timer.start(timer, 20 * MIN);
  assert.equal(timer.status, 'running');
  assert.equal(Timer.remainingAt(timer, 20 * MIN), 10 * MIN);
});

test('reset returns to idle at full duration, keeping the task title', () => {
  let timer = Timer.start(Timer.createTimer(10), 0, 'Tidy desk');
  timer = Timer.reset(timer);
  assert.equal(timer.status, 'idle');
  assert.equal(timer.remainingMs, 10 * MIN);
  assert.equal(timer.taskTitle, 'Tidy desk');
});

test('formatRemaining reads like a clock', () => {
  assert.equal(Timer.formatRemaining(15 * MIN), '15:00');
  assert.equal(Timer.formatRemaining(9 * MIN + 5000), '9:05');
  assert.equal(Timer.formatRemaining(0), '0:00');
  assert.equal(Timer.formatRemaining(-5000), '0:00');
});

test('check-in prompts appear mid-session, not at the start', () => {
  const timer = Timer.start(Timer.createTimer(15), 0);
  assert.equal(Timer.promptFor(timer, 1 * MIN, 0), null);
  assert.ok(Timer.promptFor(timer, 6 * MIN, 0));
  assert.ok(Timer.promptFor(timer, 12 * MIN, 0));
  assert.equal(Timer.promptFor(Timer.createTimer(15), 6 * MIN, 0), null); // idle
});

test('session log records finished and ended-early alike', () => {
  const timer = Timer.createTimer(10);
  timer.taskTitle = 'Email Dana';
  let log = Timer.logSession([], timer, 1000, true);
  log = Timer.logSession(log, timer, 2000, false);
  assert.equal(log.length, 2);
  assert.equal(log[0].finished, false); // newest first
  assert.equal(log[1].plannedMinutes, 10);
  assert.equal(log[1].taskTitle, 'Email Dana');
});
