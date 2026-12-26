Read AGENTS.md first and follow it. Read the code and tests that are already here before you change anything. This task works with or without Task 2. If Task 2 is done, keep everything it added.

# Task 3: practice with questions

Add the Practice and Mistakes screens: timed questions with each exam's own marking, one passage with many questions, a reason for every mistake, and a way to use papers the person already has. Every number about an exam comes from its pack. The packs already hold what this task needs, so leave them as they are. Do the steps in order.

## Step 1. Questions from text

"Add questions" on Practice is a box to paste into, then "Check", then "Add". The form is:

----- QUESTION FORM -----
SOURCE: where these come from
CHECKED: no

PASSAGE: a short title
The passage, over as many lines as it needs.
END PASSAGE

Q: The question
A) First option
B) Second option
C) Third option
D) Fourth option
ANSWER: B
WHY: Why B is right
SUBJECT: Inference
----- END OF QUESTION FORM -----

- SOURCE, CHECKED and SAMPLE at the top cover everything below them. Inside a question they cover that question only. SOURCE is needed. CHECKED is yes or no, and no if it's missing. SAMPLE: yes marks a sample.
- Keys are in capitals at the start of a line, exactly as here. Any other line carries on the one above it, so "Rule: ..." inside POINTS is part of POINTS. Everything between PASSAGE and END PASSAGE is the passage, whatever it looks like. Blank lines mean nothing outside a passage.
- A passage belongs to every question after it, until the next PASSAGE or a line saying NO PASSAGE. It can have any number of questions, often 8 to 10.
- Two to six options, A to F.
- TYPE: short or TYPE: essay marks a question to write out. It has POINTS, and no options or ANSWER. Read and keep these, and show how many there are. Task 4 uses them.
- Problems, each with its line number: no SOURCE; a passage that never ends; and, for a question with no TYPE, fewer than two options, no ANSWER, or an ANSWER that isn't one of the options. A question with a problem isn't added. The rest are. One that's already here is skipped and counted.
- A SUBJECT that isn't on the map is shown. The question is still added, with "No subject yet" and a way to choose one.
- Every question shows its source and "Checked" or "Not checked". "I've checked this against its source" changes the label. A sample shows "Sample", and can't be marked checked.
- "Load 20 samples" adds src/data/samples.txt, given at the end. "Remove the samples" takes them all out again, after asking.

### A request for any AI

"Add questions" also has "Copy a request for any AI". The person chooses a subject of the objective Practice is on, then 5 or 10 questions. If the exam's part goes by passage, also offer "One passage with 8 questions". It copies the text below and says "Copied. Paste it into any AI chat, then paste its answer here." The answer goes into the same box, then "Check" and "Add". If the device won't let the app copy, show the text to copy by hand.

- The subject decides the exam's part, and the part decides the number of options. For an objective with no pack, ask for 4.
- Don't offer it for a subject in a pack's keepReturning or under it, or, in an exam, for one that fits no part of kind "choice".
- If QUESTIONS START and QUESTIONS END are in what's pasted, read only what's between them. Line numbers still count from the first line pasted. Ignore code fences, and bold marks around a key or an option's letter, whether its colon or bracket is inside them or not.
- These questions show "Not checked" and stay out of accuracy until the person checks them, like any others.

----- REQUEST TEXT -----
Write {5 or 10} new multiple-choice questions for me to practise with.

Subject: {subject}
Why I'm learning: {objective}

Give each question {number of options} options, with exactly one right answer. Spread the right answers evenly over the letters. In WHY, say why the answer is right and why each of the others is wrong. Write every question yourself, and copy nothing from a real paper, book or website. Use only facts you're sure of.

Answer in one code block, in exactly this form, with nothing else inside it:

QUESTIONS START
SOURCE: Written by an AI, {day, with its year}
CHECKED: no

Q: the question
A) the first option
B) the second option
ANSWER: the letter of the right one
WHY: why it's right, and why each of the others is wrong
SUBJECT: {subject}
QUESTIONS END

Repeat the lines from Q to SUBJECT for each question.
----- END OF REQUEST TEXT -----

Fill in {objective} as Task 1 does. Put in one line for each option, so a part with 5 options goes from A) to E). For "One passage with 8 questions", the first line is "Write one new passage, long enough for 8 multiple-choice questions, and the 8 questions on it, for me to practise with.", and the lines PASSAGE, the passage and END PASSAGE come before the first Q, as in the question form.

## Step 2. Choosing a set

- Practice is for one objective at a time, with that exam's own marking. It starts with the one in front, and a choice at the top changes it.
- For an exam, each part of kind "choice" offers sets. If its groupBy is "passage": 1, 3 or 6 passages with all their questions, 10 single questions, or the full part. Otherwise: 10, 25 or the full part. The full part has the number of questions in the pack, with passages first. If there aren't enough, say how many there are and use those.
- A question fits a part if its subject is one of the part's subjects or under one, by this exam's own connections. "all" means anything under the exam.
- "Only one subject" fills a set from one subject and everything under it.
- Take questions never answered first, then ones last answered wrong, then the oldest.
- Time = questions x the part's minutes / the part's questions. Say it before the start: "9 questions, 7 min 12 s, reading included."
- Two ways: "Timed" and "Slowly". Slowly has no clock.
- An objective with no pack has sets of up to 10 from its own subjects, always Slowly, with right and wrong counted and no score. If it has no questions, offer "Add questions" and a session on the subject Today is offering.
- In a session, if a subject has questions, Try also offers "Answer questions on this ({number})": up to 5, Slowly. Then the session goes on to Look and the person's own mark.

## Step 3. Answering

- One question at a time, under its passage, which can be folded away. The pack's passageSteps show above a passage, with their label. A row of numbers shows which are answered.
- Each option has "Rule out", which strikes it through. It can be undone, and a struck option can still be chosen.
- Timed: the options show at once. An answer can change until the set ends. Store the time the clock will reach zero. Closing the app doesn't stop it. At zero the set ends and keeps the answers.
- Slowly: options stay hidden until "Show the options", so the person can answer in their own words first. After a choice, the right answer and WHY show at once.
- Look at the part's marking for a blank. If it loses marks:
  - No button or sentence suggests leaving one, and there's no "Skip".
  - Moving on without an answer shows "Not answered yet. A blank costs {blank}, the same as a wrong answer, so choose your best one." If the two costs differ: "Not answered yet. A blank costs {blank} and a wrong answer costs {wrong}."
  - With two minutes left, and again when ending: "{n} not answered. Each will cost {blank}." The main button is "Go to the first one". "End the set" is the smaller one.
- If a blank costs nothing, "Skip" is there.

## Step 4. Marking

- Work in whole hundredths of a mark, so 0.25 never drifts. Show the working: "6 right, 2 wrong, 1 blank: 6 - 0.50 - 0.25 = 5.25 of 9".
- Then the time used, a line for each subject ("Inference: 1 of 3"), and each question with their answer, the right one, WHY, its source and its label.
- Every wrong answer takes one reason: Didn't know, Misread, Guessed, Ran out of time. Until each has one: "2 still need a reason". Blanks are listed apart and need no reason. The main button is "Study the mistakes".
- Only checked questions count in accuracy: "9 questions here aren't checked, so they don't count in your accuracy."
- Practice never marks a subject. The person does that. But a wrong answer on a finished subject brings it back the next day, at the 1-day gap. Keep that in the subject's list beside its marks, so the return is still worked out from the list. Its state doesn't change until the person marks it.
- Once an answer has been shown, its question has "This question is wrong". That takes it out of the set's score, accuracy, Mistakes and later sets, as if it had never been asked. It's listed under "Set aside" on Practice, where it can be put back, which undoes all of that, or removed, which asks first. Questions in a paper from Step 5 don't have this, because they aren't kept here.

## Step 5. A paper you have

For papers and PDFs the person already has. The app never asks for the questions and has nowhere to put them. Say so: "Keep the paper beside you. Only your answers are kept here."

- Ask for a name, the part, the number of questions and, if the part goes by passage, the number of passages, which count towards today's number. Fill in the minutes from the pack. They can be changed.
- Show the clock and, for each number, its letters as large buttons. The rule about blanks holds here too.
- Then the key: tap the letters, or paste one like "1 C 2 A 3 D" or "CADBB". "The key came with the paper" makes them count as checked.
- Mark it as in Step 4. Each wrong answer takes a reason and, if they like, a subject and one line in their own words of up to 140 characters.

## Step 6. Mistakes

- "By subject" or "By reason", with a number on each group. A row shows the question or "{paper}, question 14", their answer, the right one, WHY, the reason and the day. Blanks have their own group.
- "What went wrong" lists every subject whose last mark wasn't Yes, with the line the person kept that time. It works for every kind of objective.
- "Practise these" makes a Slowly set from a group.
- A mistake leaves the list when it's answered right on a later day, not the same day. One from a paper has "I can do this now", from the next day. A line leaves when its subject is marked Yes on a later day.

## Step 7. Today's number and a weak spot

- At the top of Practice: "Today's number", chosen from the pack's dayNumbers, or none. Leave out "written answers", which Task 4 counts. Count what's done: "4 of 6 passages". When it's reached: "That's your 6. Now study the 5 mistakes.", and the main button goes there.
- Beside it, "Only this subject today": choose one, and until midnight every set comes from it and what's under it.

## Step 8. Plain facts

Under each objective on the Map, only these: its two counts, the days left, and accuracy with the number behind it, such as "72% right, from 54 checked questions". With none: "No checked questions yet."

## Tests

- The samples: 20 questions, 16 with options and 4 to write, 9 of them on one passage. Of the 16, 10 fit Part A of NLSAT-LLB 2027 and all 16 fit CUET PG 2027.
- Marks, as right, wrong, blank:
  - NLSAT-LLB 2027: 50, 15, 10 is 43.75. 52, 23, 0 is 46.25. 50, 25, 0 is 43.75. 15, 60, 0 is 0. 16, 59, 0 is 1.25. 6, 2, 1 is 5.25 of 9. 38, 12, 4 is 34 of 54. 0, 0, 75 is -18.75.
  - CUET PG 2027: 50, 15, 10 is 185. 52, 23, 0 is 185. 0, 75, 0 is -75. 6, 2, 1 is 22 of 36.
  - The made-up exam: Lamps 12, 5, 3 is 21.50 of 40. Weather 6, 2, 2 is 15 of 30.
- Time: 9 questions of NLSAT-LLB 2027 is 7 min 12 s. 10 of CUET PG 2027 is 12 min. A clock that's running is right after the app is closed and opened.
- Go through every state of a set for NLSAT-LLB 2027 and for Weather: no "Skip", and no words that suggest leaving a blank. CUET PG 2027 and Lamps have "Skip". Weather says "A blank costs 0.5 and a wrong answer costs 1."
- Weather shows 3 options and Lamps 5, with no change to src outside the tests.
- A set isn't finished until every wrong answer has a reason. A mistake answered right the same day stays, and leaves the next day.
- Samples and unchecked questions never change accuracy.
- The request for any AI asks for 4 options for both real exams, 5 for Lamps and 3 for Weather.
- An AI's answer wrapped in a code fence, with bold keys, reads with no problems.
- Setting a question aside corrects the score and takes it off Mistakes. For NLSAT-LLB 2027, 6, 2, 1 with one wrong answer set aside is 5.50 of 8. Put back, it's 5.25 of 9 again.
- What's stored for a paper is numbers, letters, reasons, subjects and the person's own lines.
- Data saved by the version before opens with nothing lost. Backup and restore pass both ways with the new records. The three people from Task 1 still pass.

## Not in this task

Written answers beyond reading them in, photos, essay tools, short lines, reading questions out of PDFs or photos, one clock for a whole exam with two parts, charts, sync.

## The samples

Save what's between the two marker lines as src/data/samples.txt.

----- SAMPLES -----
SOURCE: Sample written for testing, 24 December 2026
SAMPLE: yes
CHECKED: no

PASSAGE: The night bus
Two years ago the city of Merapur began running buses through the night on four routes. The buses are rarely full. On most nights fewer than a third of the seats are taken, and the transport office loses money on every trip. A councillor has now asked for the service to be stopped, on the ground that a bus nobody uses is a bus nobody needs.

The figures are right, but the conclusion is too quick. Consider who is on board. A survey by the city's nurses' association found that half of the night passengers were hospital staff going on or coming off shift, and most of the rest were cleaners, guards and market porters. Before the buses ran, two hospitals had struggled to fill their night shifts; within a year both had nearly full rosters. The passengers are few, but the people who depend on them are many.

There is a second point. Since the night buses started, the number of evening passengers, those who travel between eight and eleven, has risen by a fifth, although nothing about the evening service has changed. People will go out by bus only if they are sure of getting back. The late bus that someone never takes is the reason they took the early one.

None of this shows that every route should be kept. The fourth route, which runs to a textile mill that has closed, carries almost no one, and its passengers could be served by moving a stop on the third. A service can be worth keeping without being worth keeping whole. The council should judge the night buses as it judges street lamps: not by how many people stand under each one, but by what the city can do because they are lit.
END PASSAGE

Q: The main point of the passage is that the night buses
A) should be kept exactly as they are
B) should be stopped because they lose money
C) should be judged by what they make possible, not by how full they are
D) are useful only to hospital staff
ANSWER: C
WHY: The last sentence says so with the street lamps. A clashes with dropping the fourth route, B is close to the councillor's view, and D leaves out the evening passengers.
SUBJECT: Main point

Q: Which of these can be inferred from the passage?
A) Some people take an evening bus partly because a later one exists.
B) Three of the four night routes now make a profit.
C) Most nurses in Merapur own a car or a scooter.
D) The councillor has never travelled on a night bus.
ANSWER: A
WHY: The third paragraph says people go out by bus only if they are sure of getting back. Nothing in the passage supports the other three, and B clashes with "loses money on every trip".
SUBJECT: Inference

Q: When the writer links the night buses to the hospitals' fuller rosters, the writer assumes that
A) nurses would rather work at night than by day
B) no other change in that year accounts for the fuller rosters
C) the hospitals helped to pay for the buses
D) every nurse on a night shift travels by bus
ANSWER: B
WHY: If something else, such as higher pay, filled the shifts, the link would fail. D says far more than the argument needs.
SUBJECT: Assumption

Q: Which fact, if true, would most strengthen the writer's second point, about evening passengers?
A) Evening fares were cut in the same year.
B) In similar cities with no night buses, evening passenger numbers stayed the same over that period.
C) Most evening passengers are under thirty.
D) The night buses are newer than the evening buses.
ANSWER: B
WHY: It compares places with and without a late bus, which points to the late bus as the cause. A gives a different cause, so it weakens the point.
SUBJECT: Strengthen

Q: Which fact, if true, would most weaken the claim that the night buses helped the hospitals to fill their night shifts?
A) Both hospitals raised night-shift pay by a quarter just before the buses began.
B) A few nurses still walk to work.
C) The buses stop close to both hospitals.
D) One of the hospitals is older than the other.
ANSWER: A
WHY: Higher pay is another likely cause that arrived at the same time. C would help the claim, and B and D don't touch it.
SUBJECT: Weaken

Q: To judge whether the fourth route should be dropped, it would be most useful to know
A) who planned the route
B) why the textile mill closed
C) whether its passengers could reach a moved stop on the third route safely and in reasonable time
D) how many seats each bus has
ANSWER: C
WHY: The writer's case for dropping the route rests on the claim that its passengers could be served by the third route. This tests that claim.
SUBJECT: Evaluate

Q: Evening passengers rose by a fifth although nothing about the evening service changed. Which explanation fits the passage best?
A) The evening buses became faster.
B) The night buses cost more than the evening buses.
C) Fewer people were working in the evening.
D) A sure way home late at night made people more willing to go out by bus.
ANSWER: D
WHY: It explains the rise without any change in the evening service. A says the evening service did change.
SUBJECT: Paradox

Q: What part does this statement play in the passage: "On most nights fewer than a third of the seats are taken"?
A) It is the writer's main conclusion.
B) It is a fact the writer accepts but says does not settle the matter.
C) It is a claim the writer shows to be false.
D) It is an example of what the night buses make possible.
ANSWER: B
WHY: The writer says "The figures are right, but the conclusion is too quick."
SUBJECT: Boldface

Q: The comparison with street lamps moves the argument forward by
A) showing that two costs are equal
B) relying on an expert's opinion
C) proposing a different standard for judging the service
D) pointing out a contradiction in the councillor's words
ANSWER: C
WHY: It asks the council to measure what the service makes possible instead of how many people use it.
SUBJECT: Method of argument

NO PASSAGE

Q: Under Article 37 of the Constitution of India, the Directive Principles of State Policy are
A) enforceable in any court
B) enforceable only in the Supreme Court
C) binding on the States but not on the Union
D) not enforceable by any court, but fundamental in the governance of the country
ANSWER: D
WHY: Article 37 says both things, and adds that the State has a duty to apply the principles in making laws.
SUBJECT: Directive Principles

Q: "Prima facie" evidence is evidence that
A) is enough at first sight to support a claim, unless it is answered
B) has been accepted by the highest court
C) was obtained without permission
D) can come only from an eyewitness
ANSWER: A
WHY: The words mean "at first sight".
SUBJECT: Latin legal terms

Q: A shopkeeper buys a lamp for Rs. 800, marks it at Rs. 1,200 and gives a 20% discount on the marked price. The profit is
A) Rs. 80
B) Rs. 160
C) Rs. 200
D) Rs. 240
ANSWER: B
WHY: 20% of 1,200 is 240, so the lamp sells for 960. 960 - 800 = 160.
SUBJECT: Arithmetic

Q: What comes next: 3, 6, 11, 18, 27, ?
A) 34
B) 36
C) 37
D) 38
ANSWER: D
WHY: The gaps are 3, 5, 7 and 9, so the next gap is 11. 27 + 11 = 38.
SUBJECT: General mental ability

Q: In the food chain grass, grasshopper, frog, snake, the grasshopper is
A) a primary consumer
B) a producer
C) a decomposer
D) a secondary consumer
ANSWER: A
WHY: It eats the producer, grass, directly. The frog is the secondary consumer.
SUBJECT: Environment

Q: Rule: a person who finds lost property must take reasonable steps to find the owner before treating it as their own. Ravi finds a wallet with the owner's name and phone number inside. He tells no one, waits a week and spends the money. Under this rule alone, Ravi
A) did nothing wrong, because he waited a week
B) did nothing wrong, because the owner was careless
C) broke the rule, because he took no steps to find an owner he could easily have reached
D) broke the rule, because a finder can never keep lost property
ANSWER: C
WHY: The rule asks for reasonable steps, and he took none. D goes too far: the rule lets a finder keep property once those steps are taken.
SUBJECT: Applying a rule to facts

Q: The Eighth Schedule to the Constitution of India lists
A) the States and Union territories
B) the forms of oaths
C) the powers of panchayats
D) languages
ANSWER: D
WHY: The States are in the First Schedule, oaths in the Third and the powers of panchayats in the Eleventh.
SUBJECT: People, culture and society

Q: Rule: goods in a shop window with a price tag only invite customers to make an offer. There is a sale when the shopkeeper accepts a customer's offer. A watch in a window is tagged Rs. 2,000 by mistake; the right price is Rs. 20,000. Asha puts Rs. 2,000 on the counter and says, "I'll take the watch." The shopkeeper refuses. Asha says the shop must sell at the price shown. Using only this rule, advise Asha.
TYPE: short
POINTS: Issue: was there a sale at Rs. 2,000?
Rule: a price tag only invites offers; a sale needs the shopkeeper to accept.
Application: Asha made an offer with her money and words. The shopkeeper refused, so nothing was accepted.
Conclusion: there was no sale, and the shop need not sell at Rs. 2,000.
SUBJECT: Issue, rule, application, conclusion

Q: Rule 1: a person who enters another's land without permission is liable to the owner. Rule 2: a person is not liable if they entered only to prevent serious harm and did no more than was needed. Imran sees smoke coming from a locked house. He climbs the wall, breaks a window and puts out a fire. On his way out he picks fruit from the garden. The owner claims against him. Using only these rules, decide the claim.
TYPE: short
POINTS: Issue: does Rule 2 protect Imran, and for which of his acts?
Rule: Rule 1 makes entry without permission a wrong; Rule 2 is the exception, with two conditions.
Application: climbing in and breaking the window were needed to stop the fire. Picking fruit was not. Say whether that spoils the whole exception or only covers the fruit, and why.
Conclusion: a clear answer for each act.
SUBJECT: Applying a rule to facts

Q: Rule: an employer is responsible for harm an employee causes while doing the employer's work, but not for harm caused while the employee is doing something entirely for themselves. Devika delivers parcels on her company's scooter. After her last delivery she rides five kilometres in the opposite direction to visit a friend, and knocks down a pedestrian on the way. The pedestrian claims against the company. Using only this rule, decide the claim.
TYPE: short
POINTS: Issue: was Devika doing her employer's work when the accident happened?
Rule: the employer is responsible for work, not for something done entirely for the employee.
Application: the deliveries were over and she was riding the other way for a private visit. The company scooter alone does not make it work. Deal with the argument that taking the scooter back is part of the job.
Conclusion: the company is probably not responsible, with the reason.
SUBJECT: Issue, rule, application, conclusion

Q: Should voting be compulsory in national elections?
TYPE: essay
POINTS: A clear stance in the first paragraph.
Two or three separate claims, each with a reason or an example.
The strongest argument on the other side, stated fairly, and a rebuttal.
A sentence that tells the reader when each new angle begins.
A close that follows from the claims.
SUBJECT: Taking a stance
----- END OF SAMPLES -----
