// storage.js — persistence shape, export/import, sample day. Pure logic.
// The UI owns localStorage; this module owns what goes in and out of it,
// so serialization is testable without a browser.
(function (root) {
  'use strict';

  var STORAGE_KEY = 'focusflow.v1';
  var VERSION = 1;

  function emptyState() {
    return {
      version: VERSION,
      board: { inbox: [], now: [], next: [], later: [], wins: [] },
      checkIns: [],
      sessions: []
    };
  }

  function isTask(t) {
    return !!t && typeof t === 'object' &&
      typeof t.id === 'string' && typeof t.title === 'string';
  }

  function cleanTask(t) {
    return {
      id: t.id,
      title: t.title,
      steps: Array.isArray(t.steps) ? t.steps.filter(function (s) {
        return s && typeof s.text === 'string';
      }).map(function (s) {
        return { text: s.text, minutes: typeof s.minutes === 'number' ? s.minutes : 5, done: !!s.done };
      }) : [],
      estimate: typeof t.estimate === 'number' ? t.estimate : null,
      sample: !!t.sample,
      createdAt: typeof t.createdAt === 'number' ? t.createdAt : 0,
      completedAt: typeof t.completedAt === 'number' ? t.completedAt : null
    };
  }

  function cleanList(list) {
    return Array.isArray(list) ? list.filter(isTask).map(cleanTask) : [];
  }

  // Validate + normalise anything claiming to be a FocusFlow state.
  // Unknown fields are dropped; missing pieces fall back to empty.
  // Returns null only when the input is not an object at all.
  function normalise(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var board = raw.board && typeof raw.board === 'object' ? raw.board : {};
    return {
      version: VERSION,
      board: {
        inbox: cleanList(board.inbox),
        now: cleanList(board.now),
        next: cleanList(board.next),
        later: cleanList(board.later),
        wins: cleanList(board.wins)
      },
      checkIns: Array.isArray(raw.checkIns) ? raw.checkIns.filter(function (c) {
        return c && ['low', 'medium', 'high'].indexOf(c.level) !== -1;
      }).map(function (c) {
        return { level: c.level, note: String(c.note || ''), at: typeof c.at === 'number' ? c.at : 0 };
      }) : [],
      sessions: Array.isArray(raw.sessions) ? raw.sessions.filter(function (s) {
        return s && typeof s === 'object';
      }).map(function (s) {
        return {
          taskTitle: String(s.taskTitle || 'Focus session'),
          plannedMinutes: typeof s.plannedMinutes === 'number' ? s.plannedMinutes : 15,
          finished: !!s.finished,
          endedAt: typeof s.endedAt === 'number' ? s.endedAt : 0
        };
      }) : []
    };
  }

  function serialize(state) {
    return JSON.stringify(normalise(state) || emptyState(), null, 2);
  }

  // Parse an exported JSON string. Throws on invalid JSON / wrong shape so
  // the UI can show a plain error instead of silently wiping the board.
  function deserialize(json) {
    var parsed = JSON.parse(json); // may throw SyntaxError — intentional
    var state = normalise(parsed);
    if (!state) throw new Error('That file does not look like a FocusFlow export.');
    return state;
  }

  // A clearly-labelled sample day so first-time visitors see how it feels
  // before trusting it with their real list. Every task has sample: true,
  // titles say "(sample)", and one button clears the lot.
  function sampleState(now) {
    var t = typeof now === 'number' ? now : Date.now();
    function task(id, title, estimate, steps) {
      return {
        id: id, title: title + ' (sample)', steps: steps || [],
        estimate: estimate, sample: true, createdAt: t, completedAt: null
      };
    }
    var state = emptyState();
    state.board.inbox = [
      task('sample-1', 'Reply to the landlord about the sink', 13),
      task('sample-2', 'Buy cat food and litter', 25),
      task('sample-3', 'That form I keep avoiding', 17)
    ];
    state.board.now = [
      task('sample-4', 'Email Dana about Thursday', 13, [
        { text: 'Open your mail and find the thread', minutes: 2, done: true },
        { text: 'Write just the first line', minutes: 3, done: false },
        { text: 'Add the details in short lines', minutes: 5, done: false },
        { text: 'Read it once, then send', minutes: 3, done: false }
      ])
    ];
    state.board.next = [
      task('sample-5', 'Tidy the desk — one surface only', 16),
      task('sample-6', 'Read one section of the article', 20)
    ];
    state.board.later = [
      task('sample-7', 'Plan the weekend trip', 45)
    ];
    var win = task('sample-8', 'Water the plants', 5);
    win.completedAt = t;
    state.board.wins = [win];
    state.checkIns = [{ level: 'medium', note: 'Sample check-in — delete me', at: t }];
    return state;
  }

  function hasSampleData(state) {
    if (!state || !state.board) return false;
    return ['inbox', 'now', 'next', 'later', 'wins'].some(function (col) {
      return (state.board[col] || []).some(function (t) { return t.sample; });
    });
  }

  function removeSampleData(state) {
    var clean = normalise(state) || emptyState();
    ['inbox', 'now', 'next', 'later', 'wins'].forEach(function (col) {
      clean.board[col] = clean.board[col].filter(function (t) { return !t.sample; });
    });
    return clean;
  }

  var api = {
    STORAGE_KEY: STORAGE_KEY,
    VERSION: VERSION,
    emptyState: emptyState,
    normalise: normalise,
    serialize: serialize,
    deserialize: deserialize,
    sampleState: sampleState,
    hasSampleData: hasSampleData,
    removeSampleData: removeSampleData
  };

  root.FocusFlowStorage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
