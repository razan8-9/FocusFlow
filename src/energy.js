// energy.js — energy/mood check-in logic. Pure, no DOM.
// The point is matching task size to the energy you actually have, not the
// energy you wish you had. Low energy is information, not a failure.
(function (root) {
  'use strict';

  var LEVELS = ['low', 'medium', 'high'];

  var PROFILES = {
    low: {
      level: 'low',
      label: 'Low',
      maxMinutes: 10,
      suggestedMinutes: 5,
      taskSize: 'tiny',
      timerMinutes: 10,
      message: 'Low-energy mode: pick something tiny and finishable. Five good minutes beat an hour of staring.',
      prompt: 'What is the smallest thing that would make today feel a bit more handled?'
    },
    medium: {
      level: 'medium',
      label: 'Medium',
      maxMinutes: 25,
      suggestedMinutes: 15,
      taskSize: 'small',
      timerMinutes: 15,
      message: 'Steady energy: a small task with a clear end fits well here.',
      prompt: 'Which small task has been quietly nagging you?'
    },
    high: {
      level: 'high',
      label: 'High',
      maxMinutes: 60,
      suggestedMinutes: 25,
      taskSize: 'medium',
      timerMinutes: 25,
      message: 'Good energy: this is the moment for the bigger, harder thing — while it lasts.',
      prompt: 'What is the task future-you will be most glad you started?'
    }
  };

  function normaliseLevel(level) {
    var l = String(level || '').trim().toLowerCase();
    return LEVELS.indexOf(l) !== -1 ? l : null;
  }

  function suggest(level) {
    var l = normaliseLevel(level);
    if (!l) return null;
    // Return a copy so callers cannot mutate the profile table.
    var p = PROFILES[l];
    return {
      level: p.level, label: p.label, maxMinutes: p.maxMinutes,
      suggestedMinutes: p.suggestedMinutes, taskSize: p.taskSize,
      timerMinutes: p.timerMinutes, message: p.message, prompt: p.prompt
    };
  }

  function createCheckIn(level, note, at) {
    var l = normaliseLevel(level);
    if (!l) return null;
    return {
      level: l,
      note: String(note || '').trim(),
      at: typeof at === 'number' ? at : Date.now()
    };
  }

  // Estimate for a task: explicit estimate, else sum of unfinished steps,
  // else a neutral default so unknown tasks are not hidden on low days.
  function taskMinutes(task) {
    if (!task) return 0;
    if (typeof task.estimate === 'number' && task.estimate > 0) return task.estimate;
    if (Array.isArray(task.steps) && task.steps.length) {
      var remaining = task.steps
        .filter(function (s) { return !s.done; })
        .reduce(function (sum, s) { return sum + (s.minutes || 0); }, 0);
      if (remaining > 0) return remaining;
    }
    return 15;
  }

  function fitsEnergy(task, level) {
    var profile = suggest(level);
    if (!profile) return true; // no check-in yet: show everything
    return taskMinutes(task) <= profile.maxMinutes;
  }

  /**
   * Filter + rank candidate tasks for the current energy.
   * Fitting tasks come first, closest to the suggested size first.
   * Non-fitting tasks are returned separately (never silently dropped —
   * hiding tasks makes them scarier, not smaller).
   */
  function filterSuggestions(tasks, level) {
    var profile = suggest(level);
    var list = Array.isArray(tasks) ? tasks.slice() : [];
    if (!profile) return { fitting: list, tooBigForNow: [], profile: null };
    var fitting = [], tooBig = [];
    list.forEach(function (task) {
      (fitsEnergy(task, level) ? fitting : tooBig).push(task);
    });
    fitting.sort(function (a, b) {
      return Math.abs(taskMinutes(a) - profile.suggestedMinutes) -
             Math.abs(taskMinutes(b) - profile.suggestedMinutes);
    });
    return { fitting: fitting, tooBigForNow: tooBig, profile: profile };
  }

  var api = {
    LEVELS: LEVELS,
    PROFILES: PROFILES,
    normaliseLevel: normaliseLevel,
    suggest: suggest,
    createCheckIn: createCheckIn,
    taskMinutes: taskMinutes,
    fitsEnergy: fitsEnergy,
    filterSuggestions: filterSuggestions
  };

  root.FocusFlowEnergy = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
