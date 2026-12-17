'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Board = require('../src/board.js');

function boardWithInbox() {
  let { board } = Board.addToInbox(Board.createBoard(), 'Email Dana');
  ({ board } = Board.addToInbox(board, 'Buy milk'));
  return board;
}

test('brain dump lands in the inbox, newest first, blank titles ignored', () => {
  const board = boardWithInbox();
  assert.deepEqual(board.inbox.map(t => t.title), ['Buy milk', 'Email Dana']);
  const { task } = Board.addToInbox(board, '   ');
  assert.equal(task, null);
});

test('triage moves a task from inbox to Now', () => {
  const board = boardWithInbox();
  const id = board.inbox[1].id;
  const moved = Board.moveTask(board, id, 'now');
  assert.equal(moved.now.length, 1);
  assert.equal(moved.now[0].title, 'Email Dana');
  assert.equal(moved.inbox.length, 1);
  // Input board is not mutated.
  assert.equal(board.now.length, 0);
});

test('moveTask honours index and clamps out-of-range indexes', () => {
  let board = Board.createBoard();
  ({ board } = Board.addTask(board, 'next', 'First'));
  ({ board } = Board.addTask(board, 'next', 'Second'));
  ({ board } = Board.addToInbox(board, 'Jump the queue'));
  const id = board.inbox[0].id;
  const moved = Board.moveTask(board, id, 'next', 0);
  assert.deepEqual(moved.next.map(t => t.title), ['Jump the queue', 'First', 'Second']);
  const clamped = Board.moveTask(board, id, 'next', 99);
  assert.equal(clamped.next[2].title, 'Jump the queue');
});

test('keyboard move shifts one column and stops at the edges', () => {
  const board = boardWithInbox();
  const id = board.inbox[0].id;
  const inNow = Board.moveTaskBy(board, id, 1);
  assert.equal(Board.findTask(inNow, id).column, 'now');
  const inNext = Board.moveTaskBy(inNow, id, 1);
  assert.equal(Board.findTask(inNext, id).column, 'next');
  const back = Board.moveTaskBy(inNext, id, -1);
  assert.equal(Board.findTask(back, id).column, 'now');
  // Left edge: inbox task moving left is a no-op, not an error.
  assert.equal(Board.moveTaskBy(board, id, -1), board);
  // Right edge: later task moving right is a no-op.
  const inLater = Board.moveTask(board, id, 'later');
  assert.equal(Board.moveTaskBy(inLater, id, 1), inLater);
});

test('invalid column or unknown id leaves the board unchanged', () => {
  const board = boardWithInbox();
  assert.equal(Board.moveTask(board, board.inbox[0].id, 'someday'), board);
  assert.equal(Board.moveTask(board, 'no-such-id', 'now'), board);
});

test('steps can be set and toggled; estimate follows the steps', () => {
  const board = boardWithInbox();
  const id = board.inbox[0].id;
  const withSteps = Board.setSteps(board, id, [
    { text: 'Open it', minutes: 2, done: false },
    { text: 'Do it', minutes: 5, done: false }
  ]);
  assert.equal(Board.findTask(withSteps, id).task.estimate, 7);
  const toggled = Board.toggleStep(withSteps, id, 0);
  assert.equal(Board.findTask(toggled, id).task.steps[0].done, true);
  assert.equal(Board.allStepsDone(Board.findTask(toggled, id).task), false);
  const both = Board.toggleStep(toggled, id, 1);
  assert.equal(Board.allStepsDone(Board.findTask(both, id).task), true);
});

test('completing a task moves it to wins with a timestamp', () => {
  const board = boardWithInbox();
  const id = board.inbox[0].id;
  const done = Board.completeTask(board, id, 5000);
  assert.equal(done.wins.length, 1);
  assert.equal(done.wins[0].completedAt, 5000);
  assert.equal(Board.findTask(done, id), null);
  assert.deepEqual(Board.winsOnDay(done, 0, 10000).length, 1);
  assert.deepEqual(Board.winsOnDay(done, 10000, 20000).length, 0);
});

test('removeTask and counts', () => {
  const board = boardWithInbox();
  const removed = Board.removeTask(board, board.inbox[0].id);
  assert.equal(Board.counts(removed).inbox, 1);
  assert.equal(Board.counts(board).wins, 0);
});
