// splitter.js — rule-based task breaker. Pure logic, no DOM.
// Written as a classic script (global) + CommonJS export so the app works
// from file:// in a browser AND the same file is require()-able by node tests.
// ES modules would be blocked by CORS on file:// in some browsers; this is
// the deliberate tradeoff, noted in the README.
(function (root) {
  'use strict';

  // Task types are matched by leading / contained verbs and keywords.
  // Order matters: more specific types first.
  var TYPE_RULES = [
    { type: 'email',  pattern: /\b(email|e-mail|reply to|write to|message|text|dm)\b/i },
    { type: 'call',   pattern: /\b(call|phone|ring)\b/i },
    { type: 'clean',  pattern: /\b(clean|tidy|wash|laundry|dishes|vacuum|declutter|organise|organize|sort out)\b/i },
    { type: 'errand', pattern: /\b(buy|pick up|drop off|go to|shop|groceries|pharmacy|post office|return)\b/i },
    { type: 'write',  pattern: /\b(write|draft|essay|report|blog|document|cover letter|cv|resume)\b/i },
    { type: 'code',   pattern: /\b(code|fix|debug|implement|refactor|bug|feature|program)\b/i },
    { type: 'study',  pattern: /\b(study|read|learn|revise|review|practice|homework)\b/i },
    { type: 'admin',  pattern: /\b(book|schedule|pay|fill|form|appointment|register|renew)\b/i }
  ];

  var KNOWN_VERBS = [
    'email', 'call', 'clean', 'wash', 'tidy', 'buy', 'write', 'read', 'fix',
    'book', 'pay', 'send', 'make', 'finish', 'start', 'prepare', 'plan',
    'organize', 'organise', 'study', 'practice', 'cook', 'exercise', 'walk',
    'sort', 'check', 'update', 'review', 'draft', 'reply', 'pick', 'drop',
    'go', 'get', 'do', 'take', 'put', 'find', 'ask', 'fill', 'submit'
  ];

  // Templates: each step is deliberately tiny and starts with a physical,
  // unambiguous action ("open", "put", "write one line") because the hard
  // part is usually starting, not doing. {task} is the original wording.
  var TEMPLATES = {
    email: [
      { text: 'Open your mail and find the thread (or start a new one)', minutes: 2 },
      { text: 'Write just the first line — greeting plus what you need', minutes: 3 },
      { text: 'Add the details in short lines, one point per line', minutes: 5 },
      { text: 'Read it once, fix anything unclear', minutes: 2 },
      { text: 'Press send, then close the tab', minutes: 1 }
    ],
    call: [
      { text: 'Find the number and put it on screen', minutes: 2 },
      { text: 'Write down the one thing you need from the call', minutes: 2 },
      { text: 'Make the call', minutes: 5 },
      { text: 'Note down what was agreed, in one line', minutes: 2 }
    ],
    clean: [
      { text: 'Put on music or a podcast, get a bag for rubbish', minutes: 2 },
      { text: 'Clear one surface only — not the whole room', minutes: 5 },
      { text: 'Put away everything that already has a home', minutes: 5 },
      { text: 'Wipe that surface down', minutes: 3 },
      { text: 'Stop and look at it. That counts, even if the rest waits', minutes: 1 }
    ],
    errand: [
      { text: 'Write the list — only what you need from this trip', minutes: 3 },
      { text: 'Check you have keys, wallet, and a bag', minutes: 2 },
      { text: 'Go and get the things on the list', minutes: 15 },
      { text: 'Put everything away when you get back', minutes: 5 }
    ],
    write: [
      { text: 'Open the document and write a messy title', minutes: 2 },
      { text: 'Brain-dump bullet points — no sentences yet', minutes: 5 },
      { text: 'Turn the easiest bullet into a few sentences', minutes: 10 },
      { text: 'Keep going bullet by bullet; skip the hard one for now', minutes: 10 },
      { text: 'Read through once and fix only what blocks understanding', minutes: 5 }
    ],
    code: [
      { text: 'Reproduce the problem or re-read the task in your own words', minutes: 5 },
      { text: 'Find the smallest piece you can change first', minutes: 5 },
      { text: 'Make that one change', minutes: 10 },
      { text: 'Run it / test it and see what actually happens', minutes: 5 },
      { text: 'Write one line about what you learned or what is next', minutes: 2 }
    ],
    study: [
      { text: 'Open the material to exactly where you left off', minutes: 2 },
      { text: 'Read or watch one small section', minutes: 10 },
      { text: 'Write what it said in your own words, from memory', minutes: 5 },
      { text: 'Mark anything fuzzy to revisit — then stop if you need to', minutes: 3 }
    ],
    admin: [
      { text: 'Open the form / page / bill — just open it', minutes: 2 },
      { text: 'Gather the one document or number it asks for first', minutes: 3 },
      { text: 'Fill in the easy fields', minutes: 5 },
      { text: 'Do the one annoying field you were avoiding', minutes: 5 },
      { text: 'Submit / pay / book, and save the confirmation', minutes: 2 }
    ],
    generic: [
      { text: 'Say what "done" looks like in one sentence', minutes: 2 },
      { text: 'Do the very first physical step (open it, get it out, stand up)', minutes: 3 },
      { text: 'Work on it for one short stretch — timer optional', minutes: 10 },
      { text: 'Check: is it done enough? If not, name the next tiny step', minutes: 2 }
    ]
  };

  function detectType(title) {
    var text = String(title || '');
    for (var i = 0; i < TYPE_RULES.length; i++) {
      if (TYPE_RULES[i].pattern.test(text)) return TYPE_RULES[i].type;
    }
    return 'generic';
  }

  function leadingVerb(title) {
    var words = String(title || '').trim().toLowerCase().split(/\s+/);
    if (!words.length || !words[0]) return null;
    var first = words[0].replace(/[^a-z]/g, '');
    return KNOWN_VERBS.indexOf(first) !== -1 ? first : null;
  }

  // Split "email Dana and book the dentist, then buy milk" into parts.
  // Conjunctions only split when what follows looks like a new action
  // (starts with a known verb), so "fish and chips" stays one task.
  function splitConjunctions(title) {
    var text = String(title || '').trim();
    if (!text) return [];
    var parts = text
      .split(/\s*(?:,?\s+and then\s+|,?\s+then\s+|;\s*|,\s+and\s+|\s+and\s+|,\s+)/i)
      .map(function (p) { return p.trim(); })
      .filter(Boolean);
    if (parts.length <= 1) return [text];
    // Re-join fragments that do not start with a verb into the previous part.
    var merged = [parts[0]];
    for (var i = 1; i < parts.length; i++) {
      if (leadingVerb(parts[i]) || detectType(parts[i]) !== 'generic') {
        merged.push(parts[i]);
      } else {
        merged[merged.length - 1] += ' and ' + parts[i];
      }
    }
    return merged;
  }

  function capitalise(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  /**
   * Break a task title into tiny steps.
   * Returns { type, parts, steps: [{text, minutes, done}], totalMinutes }
   * If the title contains several actions joined by conjunctions, each part
   * gets its own template steps, prefixed with the part so context is kept.
   * A single action gets its type template as-is.
   */
  function splitTask(title) {
    var clean = String(title || '').trim();
    if (!clean) return { type: 'generic', parts: [], steps: [], totalMinutes: 0 };
    var parts = splitConjunctions(clean);
    var steps = [];
    parts.forEach(function (part) {
      var type = detectType(part);
      var template = TEMPLATES[type] || TEMPLATES.generic;
      template.forEach(function (step) {
        steps.push({
          text: parts.length > 1 ? capitalise(part) + ' — ' + step.text.charAt(0).toLowerCase() + step.text.slice(1) : step.text,
          minutes: step.minutes,
          done: false
        });
      });
    });
    var total = steps.reduce(function (sum, s) { return sum + s.minutes; }, 0);
    return { type: detectType(clean), parts: parts, steps: steps, totalMinutes: total };
  }

  var api = {
    detectType: detectType,
    leadingVerb: leadingVerb,
    splitConjunctions: splitConjunctions,
    splitTask: splitTask,
    TEMPLATES: TEMPLATES,
    KNOWN_VERBS: KNOWN_VERBS
  };

  root.FocusFlowSplitter = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
