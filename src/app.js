// app.js — UI wiring only. All decisions live in the pure modules
// (splitter / energy / board / timer / storage), which are tested in node.
(function () {
  'use strict';

  var Splitter = window.FocusFlowSplitter;
  var Energy = window.FocusFlowEnergy;
  var Board = window.FocusFlowBoard;
  var Timer = window.FocusFlowTimer;
  var Storage = window.FocusFlowStorage;

  // --- state -------------------------------------------------------------
  function load() {
    try {
      var raw = window.localStorage.getItem(Storage.STORAGE_KEY);
      if (raw) return Storage.deserialize(raw);
    } catch (e) { /* corrupted or unavailable storage: start fresh below */ }
    // First visit: a clearly-labelled sample day, so the shape of the app
    // is visible before anyone trusts it with their real list.
    return Storage.sampleState(Date.now());
  }

  var state = load();
  var timer = Timer.createTimer(15);
  var timerInterval = null;
  var loggedThisSession = false;

  function save() {
    try {
      window.localStorage.setItem(Storage.STORAGE_KEY, Storage.serialize(state));
    } catch (e) { /* storage full/blocked: app still works for this session */ }
  }

  // --- tiny DOM helpers ----------------------------------------------------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function button(label, onClick, className) {
    var b = el('button', className || '', label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function $(id) { return document.getElementById(id); }

  // --- rendering -----------------------------------------------------------
  function render() {
    renderInbox();
    renderBoard();
    renderWins();
    renderSessions();
    renderEnergySuggestion();
  }

  function renderInbox() {
    var wrap = $('inbox');
    wrap.innerHTML = '';
    if (!state.board.inbox.length) {
      wrap.appendChild(el('p', 'empty', 'Inbox is empty. Enjoy the quiet.'));
      return;
    }
    state.board.inbox.forEach(function (task) {
      var row = el('div', 'inbox-item');
      row.appendChild(el('span', 'title', task.title));
      ['now', 'next', 'later'].forEach(function (col) {
        row.appendChild(button('→ ' + capitalise(col), function () {
          state.board = Board.moveTask(state.board, task.id, col);
          save(); render();
        }));
      });
      row.appendChild(button('Break into steps', function () { breakDown(task.id); }));
      row.appendChild(button('Delete', function () {
        state.board = Board.removeTask(state.board, task.id);
        save(); render();
      }));
      wrap.appendChild(row);
    });
  }

  function breakDown(id) {
    var found = Board.findTask(state.board, id);
    if (!found) return;
    var result = Splitter.splitTask(found.task.title);
    state.board = Board.setSteps(state.board, id, result.steps);
    save(); render();
  }

  function renderBoard() {
    ['now', 'next', 'later'].forEach(function (col) {
      var wrap = document.querySelector('[data-drop="' + col + '"]');
      wrap.innerHTML = '';
      var tasks = state.board[col];
      if (!tasks.length) {
        wrap.appendChild(el('p', 'empty',
          col === 'now' ? 'Nothing here. Pick one small thing from Next or the inbox.'
          : col === 'next' ? 'Nothing queued. That is allowed.'
          : 'Nothing parked here.'));
      }
      tasks.forEach(function (task) { wrap.appendChild(card(task, col)); });
    });
  }

  function card(task, col) {
    var node = el('article', 'card');
    node.draggable = true;
    node.tabIndex = 0;
    node.dataset.id = task.id;
    node.setAttribute('aria-label', task.title + ' in ' + col +
      '. Press Alt plus arrow keys to move it.');

    node.appendChild(el('p', 'card-title', task.title));
    var meta = [];
    if (task.estimate) meta.push('about ' + task.estimate + ' min');
    if (task.steps.length) {
      var done = task.steps.filter(function (s) { return s.done; }).length;
      meta.push(done + ' of ' + task.steps.length + ' steps done');
    }
    if (meta.length) node.appendChild(el('p', 'card-meta', meta.join(' · ')));

    if (task.steps.length) {
      var list = el('ul', 'steps');
      task.steps.forEach(function (step, i) {
        var li = el('li');
        var box = document.createElement('input');
        box.type = 'checkbox';
        box.checked = step.done;
        box.id = 'step-' + task.id + '-' + i;
        box.addEventListener('change', function () {
          state.board = Board.toggleStep(state.board, task.id, i);
          save(); render();
          refocusCard(task.id);
        });
        var label = el('label', step.done ? 'done' : '', step.text);
        label.htmlFor = box.id;
        li.appendChild(box);
        li.appendChild(label);
        li.appendChild(el('span', 'step-minutes', step.minutes + 'm'));
        list.appendChild(li);
      });
      node.appendChild(list);
    }

    var actions = el('div', 'card-actions');
    if (!task.steps.length) {
      actions.appendChild(button('Break into steps', function () { breakDown(task.id); }));
    }
    actions.appendChild(button('← Move', function () {
      state.board = Board.moveTaskBy(state.board, task.id, -1);
      save(); render(); refocusCard(task.id);
    }));
    actions.appendChild(button('Move →', function () {
      state.board = Board.moveTaskBy(state.board, task.id, 1);
      save(); render(); refocusCard(task.id);
    }));
    actions.appendChild(button('Done ✓', function () {
      state.board = Board.completeTask(state.board, task.id, Date.now());
      save(); render();
    }, 'primary'));
    actions.appendChild(button('Delete', function () {
      state.board = Board.removeTask(state.board, task.id);
      save(); render();
    }));
    node.appendChild(actions);

    node.addEventListener('dragstart', function (e) {
      node.classList.add('dragging');
      e.dataTransfer.setData('text/plain', task.id);
      e.dataTransfer.effectAllowed = 'move';
    });
    node.addEventListener('dragend', function () { node.classList.remove('dragging'); });
    node.addEventListener('keydown', function (e) {
      if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        e.preventDefault();
        state.board = Board.moveTaskBy(state.board, task.id, e.key === 'ArrowLeft' ? -1 : 1);
        save(); render(); refocusCard(task.id);
      }
    });
    return node;
  }

  function refocusCard(id) {
    var node = document.querySelector('.card[data-id="' + id + '"]');
    if (node) node.focus();
  }

  function renderWins() {
    var wrap = $('wins');
    wrap.innerHTML = '';
    var start = new Date(); start.setHours(0, 0, 0, 0);
    var todays = Board.winsOnDay(state.board, start.getTime(), start.getTime() + 86400000);
    if (!todays.length) {
      wrap.appendChild(el('p', 'empty',
        'Nothing here yet today — and that is information, not a verdict. One tiny thing counts.'));
      return;
    }
    wrap.appendChild(el('p', 'hint',
      todays.length === 1 ? 'One thing done. That counts, fully.'
        : todays.length + ' things done today. Look at that.'));
    var list = el('ul', 'wins-list');
    todays.forEach(function (task) {
      var li = el('li', '', '✓ ' + task.title + ' ');
      li.appendChild(el('span', 'when', new Date(task.completedAt).toLocaleTimeString([], {
        hour: 'numeric', minute: '2-digit'
      })));
      list.appendChild(li);
    });
    wrap.appendChild(list);
  }

  function renderSessions() {
    var wrap = $('session-log');
    wrap.innerHTML = '';
    if (!state.sessions.length) return;
    wrap.appendChild(el('h3', '', 'Sessions you sat with'));
    var list = el('ul', 'session-log');
    state.sessions.slice(0, 8).forEach(function (s) {
      var li = el('li', '',
        s.taskTitle + ' — ' + s.plannedMinutes + ' min' +
        (s.finished ? ', finished' : ', ended early (still counts)') + ' ');
      li.appendChild(el('span', 'when', new Date(s.endedAt).toLocaleString([], {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
      })));
      list.appendChild(li);
    });
    wrap.appendChild(list);
  }

  // --- energy --------------------------------------------------------------
  function latestCheckIn() {
    return state.checkIns.length ? state.checkIns[0] : null;
  }

  function renderEnergySuggestion() {
    var wrap = $('energy-suggestion');
    wrap.innerHTML = '';
    document.querySelectorAll('[data-energy]').forEach(function (b) {
      var current = latestCheckIn();
      b.setAttribute('aria-pressed', current && b.dataset.energy === current.level ? 'true' : 'false');
    });
    var checkIn = latestCheckIn();
    if (!checkIn) return;
    var candidates = state.board.now.concat(state.board.next, state.board.later, state.board.inbox);
    var result = Energy.filterSuggestions(candidates, checkIn.level);
    var box = el('div', 'suggestion');
    box.appendChild(el('p', '', result.profile.message));
    box.appendChild(el('p', '', result.profile.prompt));
    if (result.fitting.length) {
      box.appendChild(el('p', '', 'Fits your energy right now (about ' +
        result.profile.suggestedMinutes + ' min is the sweet spot):'));
      var list = el('ul');
      result.fitting.slice(0, 3).forEach(function (t) {
        list.appendChild(el('li', '', t.title + ' — about ' + Energy.taskMinutes(t) + ' min'));
      });
      box.appendChild(list);
    } else if (candidates.length) {
      box.appendChild(el('p', '',
        'Nothing on the board fits this energy yet. Break a bigger task into steps, ' +
        'or add one tiny thing to the inbox — tiny is a strategy, not a compromise.'));
    }
    if (result.tooBigForNow.length) {
      box.appendChild(el('p', 'hint',
        result.tooBigForNow.length + ' bigger task(s) are parked below for a different-energy moment. ' +
        'They are not going anywhere.'));
    }
    var useTimer = button('Set timer to ' + result.profile.timerMinutes + ' min', function () {
      setTimerMinutes(result.profile.timerMinutes);
    });
    box.appendChild(useTimer);
    wrap.appendChild(box);
  }

  document.querySelectorAll('[data-energy]').forEach(function (b) {
    b.addEventListener('click', function () {
      var checkIn = Energy.createCheckIn(b.dataset.energy, $('energy-note').value, Date.now());
      if (!checkIn) return;
      state.checkIns = [checkIn].concat(state.checkIns).slice(0, 50);
      $('energy-note').value = '';
      save(); render();
    });
  });

  // --- capture ---------------------------------------------------------------
  $('capture-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var input = $('capture-input');
    var result = Board.addToInbox(state.board, input.value);
    if (!result.task) return;
    state.board = result.board;
    input.value = '';
    input.focus();
    save(); render();
  });

  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (e.key === '/' && tag !== 'input' && tag !== 'textarea') {
      e.preventDefault();
      $('capture-input').focus();
    }
  });

  // --- drag and drop ---------------------------------------------------------
  document.querySelectorAll('[data-drop]').forEach(function (zone) {
    zone.addEventListener('dragover', function (e) {
      e.preventDefault();
      zone.classList.add('drag-over');
    });
    zone.addEventListener('dragleave', function () { zone.classList.remove('drag-over'); });
    zone.addEventListener('drop', function (e) {
      e.preventDefault();
      zone.classList.remove('drag-over');
      var id = e.dataTransfer.getData('text/plain');
      if (id) {
        state.board = Board.moveTask(state.board, id, zone.dataset.drop);
        save(); render();
      }
    });
  });

  // --- timer -----------------------------------------------------------------
  function setTimerMinutes(minutes) {
    timer = Timer.setDuration(timer, minutes);
    loggedThisSession = false;
    document.querySelectorAll('[data-minutes]').forEach(function (b) {
      b.setAttribute('aria-pressed', Number(b.dataset.minutes) === minutes ? 'true' : 'false');
    });
    paintTimer();
  }

  function paintTimer() {
    var now = Date.now();
    $('timer-time').textContent = Timer.formatRemaining(Timer.remainingAt(timer, now));
    $('timer-fill').style.width = Math.round(Timer.progress(timer, now) * 100) + '%';
    $('timer-face').classList.toggle('done', timer.status === 'done');
    var prompt = $('timer-prompt');
    if (timer.status === 'done') {
      prompt.textContent = 'Time is up — gently. Finish the sentence you are on, stretch, ' +
        'and choose: another round, or something else entirely?';
    } else if (timer.status === 'paused') {
      prompt.textContent = 'Paused. The timer is waiting with you, not for you.';
    } else {
      prompt.textContent = Timer.promptFor(timer, now, state.sessions.length) || '';
    }
    $('timer-start').textContent =
      timer.status === 'paused' ? 'Resume' : timer.status === 'running' ? 'Running…' : 'Start';
    $('timer-start').disabled = timer.status === 'running';
    $('timer-pause').disabled = timer.status !== 'running';
  }

  function stopInterval() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
  }

  function finishSession(finished) {
    if (loggedThisSession) return;
    loggedThisSession = true;
    state.sessions = Timer.logSession(state.sessions, timer, Date.now(), finished).slice(0, 100);
    save(); renderSessions();
  }

  document.querySelectorAll('[data-minutes]').forEach(function (b) {
    b.addEventListener('click', function () { setTimerMinutes(Number(b.dataset.minutes)); });
  });

  $('timer-start').addEventListener('click', function () {
    var title = $('timer-task').value.trim();
    if (timer.status === 'done') loggedThisSession = false;
    timer = Timer.start(timer, Date.now(), title || timer.taskTitle);
    stopInterval();
    timerInterval = setInterval(function () {
      var before = timer.status;
      timer = Timer.tick(timer, Date.now());
      if (before === 'running' && timer.status === 'done') {
        stopInterval();
        finishSession(true);
      }
      paintTimer();
    }, 500);
    paintTimer();
  });

  $('timer-pause').addEventListener('click', function () {
    timer = Timer.pause(timer, Date.now());
    stopInterval();
    paintTimer();
  });

  $('timer-end').addEventListener('click', function () {
    if (timer.status === 'running' || timer.status === 'paused') {
      timer = Timer.pause(timer, Date.now());
      finishSession(timer.status === 'done');
    }
    stopInterval();
    timer = Timer.reset(timer);
    loggedThisSession = false;
    paintTimer();
  });

  $('timer-reset').addEventListener('click', function () {
    stopInterval();
    timer = Timer.reset(timer);
    loggedThisSession = false;
    paintTimer();
  });

  // --- data ------------------------------------------------------------------
  function dataStatus(msg) { $('data-status').textContent = msg; }

  $('export-btn').addEventListener('click', function () {
    var blob = new Blob([Storage.serialize(state)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'focusflow-export.json';
    a.click();
    URL.revokeObjectURL(url);
    dataStatus('Exported. Keep it somewhere safe — it is your whole board.');
  });

  $('import-file').addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      try {
        state = Storage.deserialize(text);
        save(); render();
        dataStatus('Imported. Welcome back.');
      } catch (err) {
        dataStatus('That file could not be imported (' + err.message + '). Your board is untouched.');
      }
      e.target.value = '';
    });
  });

  $('sample-btn').addEventListener('click', function () {
    var sample = Storage.sampleState(Date.now());
    ['inbox', 'now', 'next', 'later', 'wins'].forEach(function (col) {
      state.board[col] = state.board[col].concat(sample.board[col]);
    });
    save(); render();
    dataStatus('Sample day added — every sample task is labelled "(sample)".');
  });

  $('clear-sample-btn').addEventListener('click', function () {
    state = Storage.removeSampleData(state);
    save(); render();
    dataStatus('Sample data removed. Your own tasks are untouched.');
  });

  $('reset-btn').addEventListener('click', function () {
    if (!window.confirm('Clear everything — board, wins, check-ins, sessions? Export first if you might want it back.')) return;
    state = Storage.emptyState();
    save(); render();
    dataStatus('Cleared. A blank page, no judgement attached.');
  });

  function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  save(); // persist sample day on first visit so reloads are stable
  render();
  setTimerMinutes(15);
})();
