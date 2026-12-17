// timer.js — gentle focus timer state machine. Pure logic, no DOM, no sound.
// Design choices, on purpose:
//  - Short presets (10/15/25). Starting small is the whole point; a 50-minute
//    block is a wall, not an invitation.
//  - No alarm. When time is up the state becomes "done" and the UI softens —
//    a harsh buzzer punishes exactly the deep focus you were hoping for.
//  - Pause is free and unlimited. Pausing is not failing the session.
//  - Optional mid-session check-in prompts ("still on the one thing?") act
//    like a body-double glancing over, not a supervisor.
// All functions take an explicit `now` (ms) so tests never wait on real time.
(function (root) {
  'use strict';

  var PRESETS = [10, 15, 25];

  var CHECK_IN_PROMPTS = [
    'Still on the one thing? If not, gently come back — no scolding.',
    'Shoulders down, jaw unclenched, sip of water.',
    'You are doing the thing. That is the whole job right now.',
    'If you drifted, that is normal. The next minute is a fresh start.'
  ];

  function createTimer(durationMinutes) {
    var minutes = typeof durationMinutes === 'number' && durationMinutes > 0
      ? durationMinutes : 15;
    return {
      status: 'idle', // idle | running | paused | done
      durationMs: minutes * 60 * 1000,
      remainingMs: minutes * 60 * 1000,
      startedAt: null,   // ms timestamp of last start/resume
      taskTitle: ''
    };
  }

  function clone(timer) {
    return {
      status: timer.status,
      durationMs: timer.durationMs,
      remainingMs: timer.remainingMs,
      startedAt: timer.startedAt,
      taskTitle: timer.taskTitle || ''
    };
  }

  function setDuration(timer, durationMinutes) {
    if (timer.status === 'running') return timer; // don't yank time mid-session
    return createTimer(durationMinutes);
  }

  function start(timer, now, taskTitle) {
    if (timer.status === 'running') return timer;
    var next = clone(timer);
    if (next.status === 'done' || next.remainingMs <= 0) {
      next.remainingMs = next.durationMs; // starting again after done = fresh
    }
    next.status = 'running';
    next.startedAt = now;
    if (typeof taskTitle === 'string') next.taskTitle = taskTitle;
    return next;
  }

  function remainingAt(timer, now) {
    if (timer.status !== 'running') return Math.max(0, timer.remainingMs);
    return Math.max(0, timer.remainingMs - (now - timer.startedAt));
  }

  function pause(timer, now) {
    if (timer.status !== 'running') return timer;
    var next = clone(timer);
    next.remainingMs = remainingAt(timer, now);
    next.status = next.remainingMs <= 0 ? 'done' : 'paused';
    next.startedAt = null;
    return next;
  }

  function resume(timer, now) {
    if (timer.status !== 'paused') return timer;
    return start(timer, now);
  }

  // Advance time. Returns a new timer; transitions running -> done at zero.
  function tick(timer, now) {
    if (timer.status !== 'running') return timer;
    var remaining = remainingAt(timer, now);
    if (remaining > 0) return timer; // still running; UI reads remainingAt()
    var next = clone(timer);
    next.remainingMs = 0;
    next.status = 'done';
    next.startedAt = null;
    return next;
  }

  function reset(timer) {
    var fresh = createTimer(timer.durationMs / 60000);
    fresh.taskTitle = timer.taskTitle || '';
    return fresh;
  }

  function progress(timer, now) {
    if (!timer.durationMs) return 0;
    var done = timer.durationMs - remainingAt(timer, now);
    return Math.max(0, Math.min(1, done / timer.durationMs));
  }

  function formatRemaining(ms) {
    var totalSeconds = Math.ceil(Math.max(0, ms) / 1000);
    var m = Math.floor(totalSeconds / 60);
    var s = totalSeconds % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  // Which check-in prompt (if any) fits this point in the session.
  // Prompts appear at roughly 1/3 and 2/3 through, rotating by session count
  // so the same words don't go stale.
  function promptFor(timer, now, sessionCount) {
    if (timer.status !== 'running') return null;
    var p = progress(timer, now);
    var slot = p >= 2 / 3 ? 1 : p >= 1 / 3 ? 0 : -1;
    if (slot === -1) return null;
    var offset = typeof sessionCount === 'number' ? sessionCount : 0;
    return CHECK_IN_PROMPTS[(slot + offset) % CHECK_IN_PROMPTS.length];
  }

  // Session log: a plain record of sessions sat through (finished or ended
  // early — both count as showing up).
  function logSession(log, timer, endedAt, finished) {
    var entry = {
      taskTitle: timer.taskTitle || 'Focus session',
      plannedMinutes: Math.round(timer.durationMs / 60000),
      finished: !!finished,
      endedAt: typeof endedAt === 'number' ? endedAt : Date.now()
    };
    return [entry].concat(Array.isArray(log) ? log : []);
  }

  var api = {
    PRESETS: PRESETS,
    CHECK_IN_PROMPTS: CHECK_IN_PROMPTS,
    createTimer: createTimer,
    setDuration: setDuration,
    start: start,
    pause: pause,
    resume: resume,
    tick: tick,
    reset: reset,
    remainingAt: remainingAt,
    progress: progress,
    formatRemaining: formatRemaining,
    promptFor: promptFor,
    logSession: logSession
  };

  root.FocusFlowTimer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
