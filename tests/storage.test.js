'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Storage = require('../src/storage.js');
const Board = require('../src/board.js');

test('serialize -> deserialize round-trips a real board', () => {
  const state = Storage.emptyState();
  let { board } = Board.addToInbox(state.board, 'Email Dana');
  ({ board } = Board.addTask(board, 'now', 'Tidy desk', {
    steps: [{ text: 'One surface', minutes: 5, done: true }]
  }));
  state.board = Board.completeTask(board, board.now[0].id, 4242);
  state.checkIns = [{ level: 'low', note: 'foggy', at: 100 }];
  state.sessions = [{ taskTitle: 'Email Dana', plannedMinutes: 10, finished: true, endedAt: 200 }];

  const restored = Storage.deserialize(Storage.serialize(state));
  assert.deepEqual(restored, Storage.normalise(state));
  assert.equal(restored.board.inbox[0].title, 'Email Dana');
  assert.equal(restored.board.wins[0].completedAt, 4242);
});

test('deserialize throws on invalid JSON instead of wiping data', () => {
  assert.throws(() => Storage.deserialize('not json {'));
  assert.throws(() => Storage.deserialize('"just a string"'));
});

test('normalise drops junk and fills in missing pieces', () => {
  const state = Storage.normalise({
    board: {
      now: [
        { id: 'ok', title: 'Real task' },
        { title: 'missing id' },
        'nonsense',
        null
      ]
    },
    checkIns: [{ level: 'low', note: 'x', at: 1 }, { level: 'hyper', at: 2 }]
  });
  assert.equal(state.board.now.length, 1);
  assert.deepEqual(state.board.inbox, []);
  assert.equal(state.checkIns.length, 1);
  assert.equal(Storage.normalise(null), null);
  assert.equal(Storage.normalise(42), null);
});

test('sample day is clearly labelled and fully removable', () => {
  const sample = Storage.sampleState(1000);
  assert.ok(Storage.hasSampleData(sample));
  const all = ['inbox', 'now', 'next', 'later', 'wins']
    .flatMap(col => sample.board[col]);
  assert.ok(all.length >= 6);
  assert.ok(all.every(t => t.sample && /\(sample\)/.test(t.title)));

  // Removing samples must not touch the user's own tasks.
  const mixed = Storage.normalise(sample);
  mixed.board.now.push(Board.createTask('My real task', { id: 'mine' }));
  const cleaned = Storage.removeSampleData(mixed);
  assert.equal(Storage.hasSampleData(cleaned), false);
  assert.deepEqual(cleaned.board.now.map(t => t.title), ['My real task']);
});

test('empty state has the full shape the UI expects', () => {
  const state = Storage.emptyState();
  assert.deepEqual(Object.keys(state.board).sort(),
    ['inbox', 'later', 'next', 'now', 'wins']);
  assert.deepEqual(state.checkIns, []);
  assert.deepEqual(state.sessions, []);
});
