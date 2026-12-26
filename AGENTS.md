# Study Studio: rules for every task

## What this is

A study app for anyone learning anything, used mostly on a phone. Its first job is to show how much of a set syllabus the person has taken in. It has four parts: an objective (why someone wants to learn), a map of subjects, a session (read, try, look, mark) and a return after 1, 5 and 14 days. An exam is only one kind of objective. If a feature would need a different app for a different learner, stop and say so.

## Never

- No server, account, AI service, key, tracking or paid service.
- No network calls from the app's own code: no fetch, XMLHttpRequest, WebSocket, EventSource or sendBeacon anywhere in src. The service worker that vite-plugin-pwa makes may keep the app's own files, and pdfjs-dist may load its own helper files from the app's own address. Links open in the browser.
- No fonts, scripts or images from other sites.
- No predicted rank, score or readiness. No streaks, badges or praise.
- This project's code is public. Put no real person's name, notes or answers in it. Copy no questions, passages or explanations from books, papers, coaching material or websites.
- Work only in this project. Leave every other project, repository and website alone.
- It's a plain web app. Don't turn it into a Copilot Managed Runtime app or add any platform's own packages, and don't publish or share it. The person puts it on the web, so that it can be installed and work with no internet.

## Packages

react and react-dom, and pdfjs-dist once Task 2 needs it. For building and testing: typescript, vite, @vitejs/plugin-react, vite-plugin-pwa, @vite-pwa/assets-generator, vitest, happy-dom, fake-indexeddb and type packages, at the versions in package.json. GitHub writes package-lock.json, so never write that one. Ask before adding any other.

## Where to work

- Write the app in this workspace. It has no internet, so reach the repository, study-studio-fresh, with the GitHub plugin.
- TypeScript, Vite, React and happy-dom are already here, in /opt/appbuilder/templates/v1/node_modules, and bun is in /usr/local/lib/node_modules. Use them only as tools, linked from outside the project. Take none of that template's own files, settings or packages.
- Before each push, run the type check, a build and the tests here, with vitest pointed at bun:test by a file outside the project. Keep files under about 250 lines, because a fix sends the whole file again.
- Push each finished step to the task's own branch, made from main, and open a pull request. GitHub installs the real packages, runs `npm run check` and puts the result in a comment there after about 90 seconds. Read it, fix the cause and push again. Never remove, skip or weaken a test to make it pass.
- Write to no other branch, and never merge.

## Words

Use these words in the code and on the screen.

- Objective: why the person is learning, in their own words, with an optional day and a line saying how they'll know they've got there.
- Kind: exam, do, understand, make or explore. Everything that differs between kinds comes from src/data/kinds.json, so the code never names a kind.
- Subject: the only kind of thing on the map. A chapter, a topic and a single word are all subjects.
- Connection: part of, needed before, related to or same as. "Same as" is another name for one subject, never a second subject.
- Pack: one data file for one exam.
- Exam: an objective made from a pack. A typed one with no pack, such as "pass my driving test", follows the rules for any other objective.
- Mark: Yes, Partly or Not yet. It's the person's own judgement. Never turn it into a score.
- Theory: how much of a subject the person has taken in, by their own word: Not started, Reading or Done. It has its own count.
- Tried: marked at least once, or every part of it is tried. This is the count for recall, and reading never counts in it.
- File: a PDF or a picture the person already has. It stays whole on the device and never changes. A photo of a written answer isn't one.
- Piece: a run of pages in a file, about one subject. Don't call it a part, because subjects and exams have parts.
- Screens: Today, Map, Subject, Practice, Mistakes. No others.

## Exams are data

- Packs live in src/packs, and the app finds every file there by itself. Adding an exam means adding a file.
- Outside src/packs, nothing in src may hold an exam's name, date, number of questions or marking. A test reads every other file in src and fails if it finds NLSAT, CUET, COQP, 0.25 or 2027.
- Every fact shows its label (official, to confirm, not confirmed, advice, our choice), its source and the day it was checked. Never change a label or add a fact that isn't in the task.

## Days

- A day is the person's local calendar day, kept as YYYY-MM-DD. Never take it from toISOString: in India that gives yesterday until 5:30 in the morning.
- Rules never read the clock. They're given the day. Tests run with TZ=Asia/Kolkata.
- Show a day as "Sun 3 Jan". Add the year for an objective's day.

## Storage

- IndexedDB, through src/storage only. Save as the person types. Closing the app loses nothing.
- Every change to the stored shape is a numbered upgrade that keeps old data. A test opens data saved by the version before.
- Everything stored goes in the backup unless the task says otherwise. A test fails if a kind of record is left out.
- Files stay on the device and out of the backup. What the person does with them goes in it.
- Never delete anything without asking on the screen first. Changing one subject's theory isn't deleting, so ask nothing there.
- Every record except a setting has an id that no other device could make (crypto.randomUUID), the time it was made and the time it last changed. src/storage sets them, so the rules still never read the clock. What can change by itself is a record by itself, such as a subject's name, its notes, the day its theory started, the day it was done, and a place in a piece.
- When a record is removed, keep its id, its kind, its times and the time it went. For a subject, keep its names too and, if it was joined to another, that one's id. Keep nothing else of it.
- With every mark, keep the question that was asked and what was written in Try, for as long as the mark is there. Nothing shows the old ones yet.
- Keep how long each session, and each practice question the app shows, was on the screen, added up over every visit. It's for the person only: it stays on the device and in the backup, and nothing shows it yet.
- The backup holds all of this, and a restore changes none of it. A test checks that every id and time is kept.

## Folders

src/packs, src/data (wording and samples), src/rules (plain functions with no React, storage or clock), src/storage, src/screens, src/parts (shared pieces of screen), tests. If there's a folder called prompts, it holds the tasks. Leave it as it is.

## Look

- Works at 360 pixels wide with no sideways scrolling. Text is at least 17 pixels, touch targets at least 48, contrast at least 4.5 to 1.
- Calm and readable, with system fonts. Light or dark follows the device. One main button on each view. No pop-up windows: questions and panels open in the page.
- Everything works with a keyboard and has a name for screen readers.
- Use the task's screen wording exactly. Write anything else in short, plain sentences.

## Finishing

- Do the steps in order. Finish a step and its tests before you start the next.
- `npm run check` runs the type check, every test and the build. It must pass on GitHub before you finish.
- If you can't finish, stop at the end of a step with everything passing, and say which step comes next. Leave no half-built step, skipped test or placeholder.
- If the code disagrees with an example in the task, the code is wrong. If you think the example is wrong, leave it as it is and say so.
- Build nothing listed under "Not in this task".
- Leave the finished work on its branch, in an open pull request.
- Under the heading "Report", say in plain words what works now, what you tested, what isn't done, and anything the person has to do.
