# FocusFlow

A daily planner for brains that do not work like a calendar.

I built this because most to-do apps assume the hard part is remembering
tasks. For a lot of people — especially people with ADHD — remembering is
only the first problem. The harder ones are: everything feels equally urgent
so nothing starts, a task like "clean the apartment" is too big to begin,
and a plan made on a high-energy morning becomes a guilt list by a
low-energy afternoon. FocusFlow is my attempt at a planner shaped around
those problems instead.

It is a productivity aid designed with ADHD needs in mind. It is not a
medical tool, and it does not diagnose or treat anything.

![App preview: the Now / Next / Later board and focus timer, filled with the built-in sample day](preview/app-preview.svg)

## How to run it

There is no build step and nothing to install. Either:

- Open `index.html` directly in a browser (double-click it — it works from
  `file://`), or
- Serve the folder with any static server, e.g. `python3 -m http.server`,
  and open the page it prints.

Your data stays in your browser's localStorage. Nothing is sent anywhere.
There is an Export button if you want a JSON copy of your board, and an
Import button to bring one back.

First visit loads a sample day so you can see how it feels. Every sample
task is labelled "(sample)" and one button removes all of them.

## What it does

- **Brain dump.** One input, straight into an inbox. No dates, no priority
  pickers, no decisions at capture time — deciding is a separate, later act.
  From the inbox you triage each item into **Now**, **Next**, or **Later**.
- **Break it into tiny steps.** "Break into steps" splits a task using
  rules: it detects the kind of task (email, cleaning, writing, errand,
  call, code, study, admin) from its verbs, splits multi-action titles on
  conjunctions ("email Dana and book the dentist" becomes two sets of
  steps), and applies a template of small steps, each with a time estimate.
  The first step is always a physical, unambiguous action — "open your mail
  and find the thread", not "handle email" — because starting is the part
  that usually fails.
- **Energy check-in.** Low / medium / high, plus an optional note. The app
  then suggests a task size and timer length that fit that energy, and
  points at board tasks that fit. Bigger tasks are not hidden — hiding
  tasks makes them scarier — they are described as parked for a
  different-energy moment.
- **A gentle focus timer.** 10, 15, or 25 minutes, a soft progress bar, and
  occasional check-in prompts ("still on the one thing?") as a kind of
  body-doubling. There is no alarm at the end; the timer softens and asks
  what you want next. Pausing is free and unlimited, and ending early still
  goes in the session log, because showing up is the part that counts.
- **Now / Next / Later board.** Drag cards, use the move buttons, or focus a
  card and press `Alt` + arrow keys. Steps tick off inside the card.
- **Done today.** Completed tasks land in a wins list with the time they
  happened. There is deliberately no streak counter: a quiet day should
  break nothing.

## Decisions and tradeoffs

- **No build step, no framework, no dependencies.** The app is plain
  HTML/CSS/JS. That keeps it openable from `file://`, hostable anywhere,
  and readable end to end — which matters to me more than framework
  ergonomics for an app this size.
- **Classic scripts instead of ES modules.** Modules are blocked by CORS
  when a page is opened from `file://` in some browsers, and "double-click
  and it works" was a requirement. So each logic file in `src/` attaches to
  a global for the browser and also exports via CommonJS, which is how the
  node tests `require()` the exact same files the browser runs. The UI
  (`src/app.js`) is the only file that touches the DOM.
- **Rule-based step splitting instead of AI.** Rules are predictable, work
  offline, cost nothing, and I can explain every step the app suggests. The
  tradeoff is real: templates are generic ("write just the first line") and
  sometimes miss the actual shape of your task. I would rather have a
  splitter whose limits I understand than a clever one I cannot debug. You
  can ignore its steps entirely — they are a suggestion, not a contract.
- **Calm by default.** Muted palette, generous spacing, no red badges, no
  notifications, no sound. Animation is minimal and fully disabled under
  `prefers-reduced-motion`. Keyboard access is a first-class path, not an
  afterthought: visible focus states, `/` jumps to the brain dump,
  `Alt` + arrows move cards.
- **localStorage, not an account.** Your list is personal and the app has no
  business holding it. The tradeoff: no sync between devices, and clearing
  browser data clears the board — which is why export/import exists.

## Project layout

```
index.html        the page
styles.css        calm, low-stimulation styling
src/splitter.js   rule-based task breaker (pure logic)
src/energy.js     energy check-in suggestions (pure logic)
src/board.js      inbox / Now / Next / Later / wins (pure logic)
src/timer.js      focus timer state machine (pure logic)
src/storage.js    persistence shape, export/import, sample day
src/app.js        DOM wiring only
tests/            node tests for all of the logic above
preview/          app preview image
```

## Tests

Zero dependencies; you just need Node:

```
npm test
```

That runs `node --test`, which discovers the suite in `tests/` — splitter, energy suggestions, board
moves, the timer state machine, and persistence round-trips.

## Where it stands, honestly

This is a working first version that I use as a shape to iterate on, not a
finished product. Known limits:

- The step templates cover eight task types; anything else gets a generic
  breakdown that may not fit.
- Estimates are guesses. They exist to make tasks feel sized, not to be
  accurate.
- No sync, no reminders, no recurring tasks, no calendar. Some of that is
  deliberate (reminders easily become nagging); sync is the one I would add
  first if other people start using it.
- Drag and drop is mouse-oriented; the keyboard path covers the same moves
  but reordering within a column is button-free and append-only.
- I have tested the logic with the test suite above. The visual design has
  been checked by rendering the sample day, not by a panel of users — if
  something about it feels off for your brain, that feedback is the most
  useful kind I could get.

## License

MIT — see [LICENSE](LICENSE).
