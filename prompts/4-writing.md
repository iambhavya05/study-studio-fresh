Read AGENTS.md first and follow it. Read the code and tests that are already here before you change anything. This task needs Tasks 1 to 3.

# Task 4: writing and short lines

Add answers written by hand, short notes for things that change every day, and arguments for and against. Then go over the whole app once. Do the steps in order.

The packs already hold what this task needs, so leave them as they are. A pack without a key below simply doesn't show that tool. Show the label of whatever comes from a pack.

## Step 1. Written answers

- If a pack has "writing", Practice offers "Write an answer" for each type in it, with its minutes and word target.
- Choose a question of that type from the device, or "My own question", with a short title. Say: "For a question from a paper, write only the paper's name and number."
- "Start the clock". Show the question, the word target and the time left. Store the time it reaches zero. After zero it goes on: "1 min 20 s over". "I've finished" stops it.
- Then "On paper" or "Typed here".
  - On paper: "Add photos" from the camera or the phone, as many as needed. Shrink each so its longest side is 1600 pixels, and keep it as JPEG. For the words, ask how many are on three ordinary lines, and how many lines there are. Words = the average of the three x the lines, rounded.
  - Typed here: count the words.
- Words a minute = words / minutes used, with one decimal, extra time included.
- Compare: their answer beside the question's POINTS, if it has any, which nobody sees before this. Then the type's checklist to tick, and the kind's "line" and "mark" from kinds.json. The mark counts as a mark on the question's own subject. For "My own question", ask which one, from the type's subjects and what's inside them.
- In Compare, a typed answer also has "Copy for feedback". Say first, beside it: "This copies the question and your answer. Paste it only where you're happy to share them." It copies the feedback text below, and nothing is copied until it's pressed. If the device won't let the app copy, show the text to copy by hand.
- An answer on paper says "Type it to use this." there, with a box. What's typed is kept with the answer and used only for feedback, and the words counted on paper stay as they are.
- Beside it, for both: a box, "What I'll change next time", kept with the answer.
- The feedback text holds the question, or the title for "My own question", the answer and the type's checklist. It never holds other answers, notes or marks.
- If the type has "marks", show it with its label: "Carries 12 marks (not confirmed)". Never give a mark out of it.
- Today's number can now also be "written answers", from the pack's dayNumbers: "1 of 2 written answers".
- "Past answers": a plain list with day, type, words, minutes and words a minute.
- Photos stay on this device and out of the backup, which lists their names. Say so beside "Add photos": "Stays on this device. Not in the backup, so keep the paper."

----- FEEDBACK TEXT -----
I'd like feedback on something I wrote.

The question: {the question, or the title}

My answer:
{the answer}

What it should have:
{the type's checklist, one line each}

Tell me the three changes that would help most to make it more formal, better structured and more concise. With each one, rewrite one of my own sentences to show me. Don't rewrite the whole answer, and don't give it a mark.
----- END OF FEEDBACK TEXT -----

## Step 2. A plan for an essay

If a pack has "essayPlan", its essay type offers "Plan first". The clock is already running. One short box for each line of the plan, and the pack's lenses as things to tick, with "Only the ones that fit." The plan is kept with the answer and shown in Compare.

## Step 3. Practice in rewriting

If a pack has "rewrite", then in a session on its subject, Try shows two boxes: "Paste about five lines you wrote" and "Now write them again". Look shows both, with the words in each, and the pack's checks to tick. Lines can also be taken from a typed answer.

## Step 4. Short lines

- On any subject, notes can be kept as short lines instead: up to 140 characters each, with the day added, newest first. Pasting several lines makes several. Adding one is adding to its notes, so it starts the subject's theory. Subjects under a pack's shortLines "under" start this way. An AI's answer added to the notes stays as ordinary text, under the lines.
- In a session, the lines are the notes: hidden in Try, shown in Look.
- The subject named in shortLines gets three views:
  - "Today's news": a box for each of its parts, for lines dated today.
  - "Backlog": a list of months, from backlogFrom to last month. Choose a month and a part, add lines, and tick "Month done".
  - "Revision": starts the session of the part that's due first, or if none is due, the one studied longest ago.

## Step 5. For, against and facts

- A short line can be tagged For, Against or Fact, and can name its source.
- A subject with a For or an Against line shows both lists, one under the other, and "3 days, 4 for, 2 against". Days are the different days on which lines were added. If a side is empty: "Only one side so far." Up to the fifth day: "Follow it for 3 to 5 days."
- The Map gets two lists: "Arguments", every subject with For or Against lines, and "Facts to reuse", every line tagged Fact, with a search box.

## Step 6. Go over the whole app

- Every screen at 360 pixels wide, in light and in dark, with text at 200%, and with a keyboard only. Fix what breaks.
- With no internet: open the app, study, read a page of a PDF, practise, write, back up and restore.
- A README in plain words: what the app is, how to run and check it, how data is kept, and how to add an exam, with every key of a pack explained and tests/packs/lighthouse.json as the example.

## Tests

- 8, 9 and 10 words on three lines, and 18 lines, make 162 words. In 12 minutes that's 13.5 words a minute. 150 words in 10 min 30 s is 14.3.
- A clock that passes zero shows how far over it is, and is still right after the app is closed and opened.
- A photo of 4000 by 3000 becomes 1600 by 1200. One of 1200 by 900 stays as it is.
- POINTS aren't on the screen before Compare. No written answer ever gets a number of marks.
- Nothing is copied before "Copy for feedback" is pressed. What's copied holds no other answers, notes or marks.
- NLSAT-LLB 2027 offers a short legal answer (12 minutes, 150 words, four things to tick) and an essay (30 minutes, 400 words, four things to tick). CUET PG 2027 and the made-up exam offer no writing.
- A line of 140 characters is kept and one of 141 is refused. Three pasted lines make three.
- On 17 Jan 2027 the backlog lists nine months, April to December 2026.
- Lines For on two days and Against on a third: "3 days, 2 for, 1 against".
- A backup made after using every part of the app restores with everything equal, except files and photos, which are listed by name.
- Data saved by the version before opens with nothing lost. The three people from Task 1 still pass.

## Not in this task

Reading handwriting, marking by AI, calling an AI from the app, news brought in from anywhere, reminders, charts, sync.
