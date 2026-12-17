// board.js — Now / Next / Later board + inbox + wins. Pure logic, no DOM.
// Functions return a new board (the input is not mutated) so the UI can
// re-render from one source of truth and tests can assert on values.
(function (root) {
  'use strict';

  var COLUMNS = ['inbox', 'now', 'next', 'later'];

  var counter = 0;
  function makeId(prefix) {
    counter += 1;
    return (prefix || 'task') + '-' + Date.now().toString(36) + '-' + counter;
  }

  function clone(board) {
    return JSON.parse(JSON.stringify(board));
  }

  function createBoard() {
    return { inbox: [], now: [], next: [], later: [], wins: [] };
  }

  function createTask(title, options) {
    options = options || {};
    var clean = String(title || '').trim();
    if (!clean) return null;
    return {
      id: options.id || makeId('task'),
      title: clean,
      steps: Array.isArray(options.steps) ? options.steps : [],
      estimate: typeof options.estimate === 'number' ? options.estimate : null,
      sample: !!options.sample,
      createdAt: typeof options.createdAt === 'number' ? options.createdAt : Date.now(),
      completedAt: null
    };
  }

  function findTask(board, id) {
    for (var i = 0; i < COLUMNS.length; i++) {
      var col = COLUMNS[i];
      var idx = board[col].findIndex(function (t) { return t.id === id; });
      if (idx !== -1) return { column: col, index: idx, task: board[col][idx] };
    }
    return null;
  }

  // Brain-dump capture: straight into the inbox, no decisions required.
  function addToInbox(board, title, options) {
    var task = createTask(title, options);
    if (!task) return { board: board, task: null };
    var next = clone(board);
    next.inbox.unshift(task);
    return { board: next, task: task };
  }

  function addTask(board, column, title, options) {
    if (COLUMNS.indexOf(column) === -1) return { board: board, task: null };
    var task = createTask(title, options);
    if (!task) return { board: board, task: null };
    var next = clone(board);
    next[column].push(task);
    return { board: next, task: task };
  }

  /**
   * Move a task to another column (triage and board moves are the same op).
   * index is optional; omitted means append. Out-of-range indexes clamp.
   */
  function moveTask(board, id, toColumn, index) {
    if (COLUMNS.indexOf(toColumn) === -1) return board;
    var found = findTask(board, id);
    if (!found) return board;
    var next = clone(board);
    var removed = next[found.column].splice(found.index, 1)[0];
    var at = typeof index === 'number' ? index : next[toColumn].length;
    at = Math.max(0, Math.min(at, next[toColumn].length));
    next[toColumn].splice(at, 0, removed);
    return next;
  }

  // Keyboard move: shift a task one column left/right. Inbox is leftmost.
  // At an edge this is a no-op (returns the same board), never an error.
  function moveTaskBy(board, id, delta) {
    var found = findTask(board, id);
    if (!found) return board;
    var from = COLUMNS.indexOf(found.column);
    var to = from + (delta < 0 ? -1 : 1);
    if (to < 0 || to >= COLUMNS.length) return board;
    return moveTask(board, id, COLUMNS[to]);
  }

  function setSteps(board, id, steps) {
    var found = findTask(board, id);
    if (!found) return board;
    var next = clone(board);
    var target = findTask(next, id).task;
    target.steps = Array.isArray(steps) ? steps : [];
    var total = target.steps.reduce(function (s, step) { return s + (step.minutes || 0); }, 0);
    target.estimate = total > 0 ? total : target.estimate;
    return next;
  }

  function toggleStep(board, id, stepIndex) {
    var found = findTask(board, id);
    if (!found || !found.task.steps[stepIndex]) return board;
    var next = clone(board);
    var step = findTask(next, id).task.steps[stepIndex];
    step.done = !step.done;
    return next;
  }

  function allStepsDone(task) {
    return Array.isArray(task.steps) && task.steps.length > 0 &&
      task.steps.every(function (s) { return s.done; });
  }

  /**
   * Complete a task: it leaves its column and lands in wins with a timestamp.
   * Wins are a record of what got done, not a streak to protect — there is
   * deliberately no streak counter anywhere in this app.
   */
  function completeTask(board, id, at) {
    var found = findTask(board, id);
    if (!found) return board;
    var next = clone(board);
    var task = next[found.column].splice(found.index, 1)[0];
    task.completedAt = typeof at === 'number' ? at : Date.now();
    next.wins.unshift(task);
    return next;
  }

  function removeTask(board, id) {
    var found = findTask(board, id);
    if (!found) return board;
    var next = clone(board);
    next[found.column].splice(found.index, 1);
    return next;
  }

  function winsOnDay(board, dayStart, dayEnd) {
    return (board.wins || []).filter(function (t) {
      return t.completedAt >= dayStart && t.completedAt < dayEnd;
    });
  }

  function counts(board) {
    return {
      inbox: board.inbox.length, now: board.now.length,
      next: board.next.length, later: board.later.length,
      wins: board.wins.length
    };
  }

  var api = {
    COLUMNS: COLUMNS,
    createBoard: createBoard,
    createTask: createTask,
    findTask: findTask,
    addToInbox: addToInbox,
    addTask: addTask,
    moveTask: moveTask,
    moveTaskBy: moveTaskBy,
    setSteps: setSteps,
    toggleStep: toggleStep,
    allStepsDone: allStepsDone,
    completeTask: completeTask,
    removeTask: removeTask,
    winsOnDay: winsOnDay,
    counts: counts
  };

  root.FocusFlowBoard = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
