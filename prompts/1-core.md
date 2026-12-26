Read AGENTS.md first and follow it.

# Task 1: the core

Build the smallest app that lets someone say why they want to learn something, see how much of its theory they've read, open one subject, finish one study session and have it come back. Do the steps in order.

The data is already here, so read it first and leave it as it is: src/data/kinds.json, src/packs/nlsat-llb-2027.json, src/packs/cuet-pg-2027.json, and tests/packs/lighthouse.json, a made-up exam that only the tests use. A paper's "syllabus" is map text, explained below. Some keys, such as "dayNumbers" and "writing", are for later tasks.

## Step 1. The project

- Vite, React and TypeScript with strict on. No router package: the screen comes from the part of the address after #.
- `npm run check` runs the type check, the tests and the build.
- Two GitHub workflows. One runs `npm run check` on every pull request. The other runs it on main, then publishes the build to GitHub Pages. Take the base path from the repository's name, so the app works at https://OWNER.github.io/REPOSITORY/. On a computer the base is /. If you aren't allowed to add workflow files, put their text in the report and say in plain steps how to add them by hand.

## Step 2. The rules

Plain functions in src/rules, tested before any screen exists.

### Subjects and connections

- A subject has a name of up to 80 characters, other names, and perhaps a WHY, an ASK and a TRY. Two names match if they differ only in capitals, extra spaces or the style of apostrophe.
- Subjects are connected by part of, needed before and related to. "Same as" gives a subject another name, which opens the same subject.
- A connection remembers who added it: an exam's paper (pack id and paper code) or the person. Parts keep the order they were added in.
- An exam's objective follows only the connections added by its own paper or by the person. Any other objective follows them all. This keeps one exam's topics out of another exam that uses the same subject.

### Map text

One reader for packs, for people and, later, for an AI's answer.

- One line is one subject. Every two spaces or one tab at its start is one step in. A line is part of the nearest line above it that's one step less in. A line with no indent is part of whatever the text is for: the exam, the objective, or the subject being broken down. If it has its own PART OF, it goes there instead.
- A line that starts with a key and a colon describes the subject line above it. Its own indent doesn't matter. The keys, in capitals or not:
  - PART OF, NEEDED BEFORE THIS, RELATED TO, SAME AS: names, separated by semicolons
  - WHY: one line on how it helps
  - ASK: a question to answer from memory
  - TRY: one small real task
  - FROM, PARTS FROM: in packs only, a key from the pack's sources. FROM covers the subject and everything inside it. PARTS FROM covers only what's inside it. A line further in can change it. A source belongs to a subject's place in that paper, not to the subject itself.
- In an ASK, {subject} stands for the subject being studied.
- The same name twice is one subject in two places. A WHY, ASK or TRY it already has stays. Blank lines mean nothing.
- The reader returns subjects, connections and problems. It never throws, never drops anything silently and saves nothing. A problem has a line number and one plain sentence that says what's wrong and what the reader did:
  - an indent that isn't a whole step: rounded down
  - an indent that goes in more than one step: treated as one step
  - a name over 80 characters: that line and everything inside it left out
  - a key with no subject above it: left out
  - PART OF, NEEDED BEFORE THIS or RELATED TO with a name that's neither in the text nor on the map: that connection left out
  - SAME AS with the name of a different subject: left out
  - FROM or PARTS FROM in text that isn't a pack's, or naming a source the pack doesn't have: left out
  - a line that would put a subject inside itself, directly or further down: that place left out, and lines inside it still go under the subject

### How a subject serves an objective

Go up by "part of" and "needed before" until you reach the objective, by the shortest way. If two are equal, take the one added first. The first step up gives the line:

- Part of {objective}.
- Part of {subject}, for {objective}.
- Needed before {subject}, for {objective}.
- No way up: Side trip from {subject}. That's the first related subject that does serve the objective. If there isn't one: Side trip.

{objective} is the exam's name, or the person's own words in quotation marks.

### Marks and returns

Keep every mark with its day, and work out the next return from the list each time. The gaps are 1, 5 and 14 days, counted from the day of the mark.

1. The first mark, whatever it is: back the next day.
2. On or after the day it's due: Yes moves to the next gap, Partly repeats the same gap, Not yet goes back to 1 day.
3. Before it's due: Yes and Partly don't move the day. Not yet brings it back the next day, at the 1-day gap.
4. Yes at the 14-day gap finishes it. Subjects in a pack's keepReturning, and everything under them, come back every 14 days instead.
5. A finished subject marked Partly or Not yet is back the next day, at the 1-day gap. Yes leaves it finished.

A subject is Can recall when the last mark given on or after a day it was due is Yes and nothing since was Partly or Not yet. The first mark never makes it Can recall. With any other mark it's Practised. With no mark, only its theory shows.

### Theory

The app's first job is to show how much of a syllabus the person has taken in. That's theory. It's kept apart from marks, because reading isn't recalling.

- A subject's theory is Done if it has a done day, Reading if it has only a start day, otherwise Not started. It belongs to the subject, so it counts in every objective and paper that uses it.
- It gets a start day by itself when the person adds to its notes, opens a link shown on its screen, or is at Read in a session on it. The person can also set it to Reading, for a book or a class.
- Only the person can say it's Done, wherever they read, watched or heard it. Taking that back removes the done day and nothing else.
- With parts, it's also Done when every part is, and also Reading when any part is Reading or Done, by the connections the objective follows. On the Subject screen, that's the objective that gives the subject its question.
- A subject in a pack's keepReturning, or that the pack puts under it, can't be Done, because news never finishes. It stays in the total all the same.
- Theory never changes a mark, a return or what Today offers. A mark never changes theory.

### Counts

- An exam counts the smallest subjects in its paper: "12 of 41 tried". Every subject the person added under it is counted apart: "12 of 41 tried, and 2 of 5 you added". Any other objective counts every subject under it: "1 of 3 tried so far".
- A subject counts once, however many places it's in. Breaking one down never lowers a tried or a done count.
- Theory has its own count, of the same subjects: "Theory: 12 of 41 done, 3 being read". What the person added comes after it, the done ones only: ", and 2 of 5 you added". Any other objective: "Theory: 1 of 3 done so far, 1 being read". Leave out "being read" when it's none.
- On the screen the theory line comes first, and the tried line starts with "Recall: ", as in "Recall: 12 of 41 tried".

### What Today offers

One subject and one reason. Take the first that applies.

1. The session left open most recently: "You started this and didn't finish."
2. A subject that's due, for any open objective or a side trip, unless three due subjects were marked today. Earliest day first, then the one added first: "Back today. Last time you said Partly." or "Due on Sun 3 Jan. Last time you said Yes."
3. A new subject (one with no mark), unless a subject got its first mark today.
4. Any other subject that's due.
5. Another new subject, under the line "Today's work is done. This one is extra." Take it from the next open objective, after the one in front, that still has a new subject. If there isn't one, take it from the one in front.
6. "Nothing new on your map." with "Add subjects" and "Another objective".

Leave out subjects that serve only closed objectives. "Offer another" puts one off until tomorrow, an open session included.

Open objectives have an order: the one chosen on Today for that day, then those whose day is today or later, soonest first, then the rest, newest first. The first of them is in front. Rule 3 takes its new subject from the one in front. When that one has none left, it comes from the next. With one objective open, rules 3 and 5 both use that one.

To choose a new subject, start at that objective:

1. Look at the parts of where you are that still have something in them that hasn't been tried.
2. Take the one with the smallest share tried, counting the smallest subjects inside it by the connections this objective follows. If equal, the one that itself leads up to more open objectives. Leave that test out when rule 5 takes its extra from another objective, so that objective's own subjects come up too. If still equal, the first in the list. Compare shares exactly, not as rounded decimals.
3. Go into it and repeat until you reach a subject with no parts.
4. If something needed before it hasn't been tried, offer that instead.

Its reason is the first that fits:

- New. Needed before {subject}.
- New. It counts for {objective} and {objective}. The one in front comes first, then the others by day. Three are "A, B and C".
- New. Part of {the subject it was found in, or the objective}: {tried} of {all} tried.

### The question

Each kind's "uses" says where its question comes from:

- ASK: the subject's own ASK. If it has none, the ASK of the nearest subject above it that contains {subject}.
- TRY: the subject's own TRY.
- OWN QUESTION: on a return, "Last time you asked: {their question} What can you say about it now?"

If that gives nothing, use the kind's "try". Fill in {subject}. The kind is that of the objective in front if the subject serves it, otherwise the first open objective it serves. A side trip uses the objective in front.

### The kind

Read the person's words from left to right. The first whole word that's in a kind's list decides, and if none is, use "fallback". If their words contain one of a pack's otherNames, offer that pack. An objective made from a pack takes the kind marked "forPacks".

## Step 3. Storage and backup

- Store objectives, subjects, connections, notes, links, theory days, sessions, marks and a few settings. With each mark, keep the "uses" of the kind it was made under (ASK, TRY or OWN QUESTION). Nothing shows this yet. It's there so that practical work can be joined to the theory later.
- Name the database study-studio-fresh, start any other stored key with the same words, and keep the service worker to this app's own path. Other apps on the same github.io address share its storage.
- "Back up": one tap downloads a JSON file with everything and a format number, named like study-studio-backup-2026-12-28-1930.json.
- "Restore": after a file is chosen, show the number of subjects, of theory done and of marks, and the last change, for this device and for the file. Buttons: "Replace what's here" and "Keep what's here". Replacing happens in one step, all or nothing, and first keeps a copy. "Undo the restore" stays on Today until the next backup.
- A damaged file, another kind of file or one from a newer version changes nothing and says why.
- When the app starts, bring each picked exam up to date with its pack file: subjects, connections, facts, day, and the pack's own WHY, ASK and TRY. Keep every mark, every note, all theory, and anything the person added or changed, their own exam day included. If the pack drops a subject, only its connection to that exam goes. The subject stays, with its marks and notes.
- After the first mark or theory day, ask the browser to keep the data (navigator.storage.persist).
- Show "Last backup: never", or its day. If there are marks or theory days that aren't in a backup and the oldest of them is seven days old: "Back up today."

## Step 4. The screens

A bar at the bottom holds Today and Map. Practice and Mistakes come later, so don't show them.

### Today, with no objective

1. "Why do you want to learn this?" One box. "By when? (optional)" with a date. Main button "Next". Below it: "Or pick an exam", with one button for each pack (name and day, nearest first), "Restore a backup", and "Everything stays on this device."
2. If the words name a pack: "Use {pack}? Its date, marking and syllabus are ready." with "Use it" and "Keep my own words". Otherwise "This looks like: {kind}." with "Change". Then "How will you know you've got there?", a box filled with the kind's "done", and "Next".
3. "Where do you want to start?" Their own words are buttons. Tapping one chooses it and offers "+ {the next word}". "Or type it" gives a box. Main button "Start". The subject's name begins with a capital and loses any punctuation at its ends. It becomes part of the objective, and its session opens.

Picking an exam needs one tap. Its own facts say how you'll know: minutes, on paper or computer, marks and day. Today then offers its first subject. An exam that's already an objective isn't offered again, by button or by name.

### Today, with an objective

The objective in front with the days left, and a way to put another in front for today. Then one card: the subject, its reason, the main button "Start" ("Carry on" for an open session), and "Offer another". Then both counts, which open the Map when tapped, "Another objective", and backup. At the bottom: "This device only. Your phone and computer don't share anything yet."

### Map

- The objective: its words, day, how you'll know, and both counts. "Edit" changes any of them, an exam's day included. "Close this objective" stops its subjects being offered and keeps everything. "Reopen" undoes it. If several objectives are open, show this for each, the one in front first. Tapping one opens its list.
- For an exam, "About this exam": every fact with its label, source and day checked. If its pack has more than one paper, show the one in use with its label, and "Change". Changing reads in the other paper's syllabus, and the exam follows that paper's connections from then on. No mark or note is lost, and changing back brings the first one back as it was.
- Its subjects as an indented list with large rows, open to the second level at first. A row shows the name. Under it comes "Theory not started", "Reading theory" or "Theory done", then its state if it has a mark, as in "Theory done, Can recall". With parts it shows both counts instead, as in "Theory 3 of 10 done, 2 being read. Recall 2 of 10 tried." In a pack, show the label of any subject whose source isn't official. Tapping a name opens the subject.
- Above the list: "Tick the theory you've read, here or anywhere else." A row with no parts has a tick box, unless it can't be Done. So does one that was ticked before it had parts, until that tick is taken back, and its row says "Theory done" before the counts. One tap makes it Done, and the next takes that back, with nothing asked first. A row with parts has "Tick all" while something inside it can still be ticked. It asks in the page first, "Mark the theory of 3 subjects as done?", then does it for the smallest subjects inside that can be Done and aren't yet.
- "Add subjects": a box for one name on each line or an indented outline. "Check" shows what's new, what's already on the map and will be connected, and any problems. "Add" saves exactly what's shown. "Go back" saves nothing.

### Subject

Its name, other names and WHY. One line on how it serves each open objective. Its theory, as three buttons: "Not started" (which removes both days), "Reading" (which takes back a done day, and adds a start day if there's none) and "Done". Leave out "Done" where it can't be. With parts, show its theory count and "Tick all" instead, and keep the buttons too while it has a tick from before it had parts. Its state. The main button "Start", or "Carry on". "Back to my objective", always at the top. Notes and links. Its connections in large rows: Part of, Parts, Needed before this, Needed for, Related to. "Break this down": the same box as "Add subjects", for its parts. Its question, with "Change". Show a pack's webLinks on their subject and on everything under it.

### A session

One step at a time, on the Subject screen.

- It opens at Read if the subject has no mark and either the kind has readFirst or the person has added notes or a link. Otherwise it opens at Try, with a small button "Read first".
- Read: the notes in a box to type or paste into, the links, a small button "Copy a question for any AI", and the button in "afterRead".
- Try: the question, a box ("Write here, on paper, or say it aloud."), and the button in "afterTry". The notes are hidden. On a return, show "Last time: {the line they kept}".
- Look: what they wrote, then the notes and links. With no notes: "No notes yet. Check it in your book or on a page you trust, and keep the main points here.", and the same small button. Then a box with the kind's "line", if it has one. Then its "mark" question, with three equal buttons: Yes, Partly, Not yet.
- After the mark: "Comes back tomorrow, Tue 29 Dec.", "Comes back on Sun 3 Jan." or "Finished. It won't come back by itself." The main button is "Back to Today". "Break this down" and "Change my mark" are there too.
- For OWN QUESTION, what they write in Try the first time is kept as their question. On a return, Look adds a box, "Your next question", and what they write there takes its place.
- Read and Look also have a tick, "Theory done", for a subject with no parts that can be Done. The session never waits for it.
- An open session waits as long as it needs to, at the same step, with every word kept.

### A question for any AI

The small button is in Read, whether or not there are notes, and in Look only when there are none. It gives a new subject something to learn from.

- It copies the text below and says "Copied. Paste it into any AI chat, then paste its answer here.", with a box and "Add to my notes". If the device won't let the app copy, show the text to copy by hand.
- What's added goes into the notes under the line "From an AI. Not checked." Beside it: "I've checked this", which changes the line to "From an AI. Checked by me."
- Don't show the button on a subject in a pack's keepReturning or under it, because an AI's news may be old or wrong. Show the web links there instead.
- The text holds the subject, how it serves the objective, and the objective. It never holds notes, answers or marks. Use the objective that gives this session its question, and fill in the words in brackets as in Step 2.

----- EXPLANATION TEXT -----
I'm learning {subject}. {how it serves the objective} Why I'm learning: {objective}. Explain it in plain words, in under 300 words. Start with what it is and why it matters, give one everyday example, and end with the three things to remember. Name the book, law or official page where I can check it. If you aren't sure of something, say so. Don't quiz me.
----- END OF EXPLANATION TEXT -----

## Step 5. Home screen and no internet

Use vite-plugin-pwa. Name "Study Studio", standalone, icons at 192 and 512 pixels and a maskable one, all made from one simple SVG each time the app is built, so the project holds no picture files. Keep all the app's files for use with no internet. When a new version is ready, show "A new version is ready." and "Update" on Today only. Never reload by itself.

## Tests

- Reader: every problem above, with its line number. The three packs read with no problems.
- Smallest subjects: NLSAT-LLB 2027 has 32, CUET PG 2027 has 41, and 23 are in both. The made-up exam has 5.
- First subjects offered, each marked Yes in turn, all on Mon 28 Dec 2026:
  - NLSAT-LLB 2027 alone: Skimming a passage; News: national; Main point; Applying a rule to facts; Taking a stance. First reason: "New. Part of Reading and comprehension: 0 of 5 tried."
  - CUET PG 2027 alone: News: national; Applying a rule to facts; Indian history; General mental ability; Numerical ability.
  - Both: News: national; Skimming a passage; Main point; Applying a rule to facts; Taking a stance. First reason: "New. It counts for CUET PG 2027 and NLSAT-LLB 2027."
  - The made-up exam: Wicks; Fog; Statistics; Lenses; Tides. First reason: "New. Needed before Lenses."
- Both exams open, two new subjects a day from 28 Dec 2026 (the day's subject, then one extra once everything due is done), each marked Yes: all 50 subjects have a first mark by the end of 21 Jan 2027.
- With both exams, Fundamental Rights says "Part of Constitution of India, for CUET PG 2027." and "Part of General awareness, for NLSAT-LLB 2027." One mark on it makes "1 of 41 tried" and "1 of 32 tried". Broken into three: "1 of 41 tried, and 0 of 3 you added".
- With both exams, "Formal, shorter writing" isn't under CUET PG 2027. When every subject of CUET PG 2027 is marked, the next new one comes from NLSAT-LLB 2027: Taking a stance, "New. Part of Essay: 0 of 6 tried."
- On its other paper, CUET PG 2027 counts 18 subjects. Changed back, it counts 41 again, with every mark kept.
- Theory, with both exams open and nothing read: "Theory: 0 of 41 done" above "Recall: 0 of 41 tried". Then, one after another:
  - Ticking Fundamental Rights gives "Theory: 1 of 41 done" and "Theory: 1 of 32 done". Recall stays at 0, and Today still offers News: national.
  - "Tick all" on Constitution of India asks about 2 subjects, then gives "Theory: 3 of 41 done" and "Theory: 1 of 32 done".
  - A note added to News: legal gives "Theory: 3 of 41 done, 1 being read". It has no tick box, Current affairs has no "Tick all", and "Tick all" on General studies and aptitude asks about 23 subjects.
  - Fundamental Rights, broken into three, still counts: "Theory: 3 of 41 done, 1 being read, and 0 of 3 you added". Its row says "Theory done" and keeps its tick box. Taking the tick back gives "Theory: 2 of 41 done, 1 being read, and 0 of 3 you added".
  - These counts are the same after a backup and restore, and after changing the paper and back.
- With everything ticked that can be, and a note on each of the ten news subjects: "Theory: 31 of 41 done, 10 being read" and "Theory: 22 of 32 done, 10 being read".
- A tick taken back leaves Not started on a subject never opened, and Reading on one with notes.
- Theory alone, with no marks, brings up "Back up today." after seven days.
- With Cash book and Bank statement under Accounts, Cash book Done gives "Theory: 1 of 3 done so far, 1 being read".
- Returns, after each mark in turn:
  - 28 Dec Partly, 29 Dec Yes, 3 Jan Yes, 17 Jan Yes: 29 Dec, 3 Jan, 17 Jan, finished.
  - 28 Dec Yes, 29 Dec Yes, 5 Jan Partly, 10 Jan Not yet, 11 Jan Yes, 16 Jan Yes, 30 Jan Yes: 29 Dec, 3 Jan, 10 Jan, 11 Jan, 16 Jan, 30 Jan, finished.
  - 28 Dec Yes, 29 Dec Yes, 30 Dec Yes, 31 Dec Not yet: 29 Dec, 3 Jan, 3 Jan, 1 Jan.
  - The first list again on News: national: 29 Dec, 3 Jan, 17 Jan, 31 Jan.
- Kinds: "run a school's accounts myself" is do. "understand how to read lab test reports" is understand. "I'm just curious about black holes" is explore. "pass my driving test" is exam. "make a chair from scrap wood" is make. "clear NLSAT on 25 April" and "clear CUET PG for the three-year LL.B." offer the right pack.
- 1:30 in the morning on 2 January 2027 in India is 2027-01-02.
- Three people on the real screens, on Mon 28 Dec 2026, counting taps:
  - One picks NLSAT-LLB 2027, then Start. After 2 taps the question about skimming an editorial shows.
  - One types "run a school's accounts myself": Next, Next, "accounts", Start. After 4 taps: "Try one small real thing with Accounts. What will you do?" They type, close the app and open it again. The words are there, and Today says "You started this and didn't finish." They mark it Not yet and add Cash book and Bank statement under it: "1 of 3 tried so far". Today offers Cash book, under "Today's work is done. This one is extra.": "New. Part of Accounts: 0 of 2 tried."
  - One types "I'm just curious about black holes": Next, Next, "black", "+ holes", Start. After 5 taps the Read step shows. The next day their own question comes back.
- With an objective already set, the question is at most two taps from opening the app.
- The text for any AI on Fundamental Rights, with both exams open, begins "I'm learning Fundamental Rights. Part of Constitution of India, for CUET PG 2027. Why I'm learning: CUET PG 2027." It holds no notes, answers or marks. The button isn't on News: legal. An added answer keeps its "Not checked" line through a backup and restore. The three people above keep the same number of taps.
- Backup from a phone to a computer and back again, with everything equal both times. A damaged file changes nothing. "Undo the restore" works.
- Every record has its own id, the time it was made and the time it last changed. A mark still has its question and what was written in Try after the subject has come back. A session closed halfway and opened again adds its time to what it had. A backup and restore changes none of this.
- The made-up exam runs a whole session with no change to src. In a temporary copy of the project, adding lighthouse.json to src/packs and building is enough for the first screen to offer it.
- The two standing tests in AGENTS.md: no exam's facts in src outside src/packs, and no kind of record missing from the backup.
- The build keeps every app file for use with no internet.

## Not in this task

Practice and Mistakes, questions with options, timers, tapping words, asking an AI to break a subject down, suggestions, joining, renaming or removing subjects, books and files, short lines, joining theory with practical work, sync.
