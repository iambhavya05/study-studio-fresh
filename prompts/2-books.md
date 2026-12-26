Read AGENTS.md first and follow it. Read the code and tests that are already here before you change anything. This task works with or without Task 3. If Task 3 is done, keep everything it added.

# Task 2: books, and finding your way

Let people bring in their own books and notes, split them into pieces that belong to subjects, and read them page by page with every diagram in place. Then let them open any word as a subject, wander and get back, and break a subject down with any AI chat they already use. The app itself still calls no AI. Do the steps in order.

## Step 1. Books and files

A file is a PDF or a picture the person already has: a law book, class notes, a photo of a page. The app keeps it whole on this device and never changes it. What people edit is around it: its name, how it's split, the pictures they cut from it and their own notes.

- The Map gets a list, "Books and files", with "Add a PDF". The Subject screen gets "Add a PDF", which becomes one piece on that subject, and "Add a picture" (JPEG, PNG or WebP), which goes under its notes. Say beside each: "Stays on this device. Never uploaded, and not in the backup, so keep the original."
- A file's fingerprint is the SHA-256 of its size and its first and last 64 KB. Keep each file as a Blob in a store of its own, under its fingerprint, with its name. The app sets no size limit. If the device can't keep a file, keep nothing and say "There isn't room for this file on this device."
- The same file added twice is kept once. On the Map, say "You already have this one." and show it. On a subject, it still becomes a piece or a picture there, unless it's there already. Removing a picture from a subject removes its file too, unless another subject shows it.
- Read PDFs with pdfjs-dist: its legacy build, with its own worker, on a version of Node it supports. Put its cmaps, standard_fonts, wasm and iccs folders in the build with a few lines in vite.config.ts, not another package. Give it their paths under the app's base path, and have the service worker keep them and the worker, whatever their type or size. Without them, scanned pages and some letters come out blank.
- Never read a whole PDF into memory. Give pdfjs-dist a PDFDataRangeTransport that answers each request with a slice of the Blob, with rangeChunkSize 16384 and both disableAutoFetch and disableStream on.
- If a PDF needs a password, ask for it in the page, once each time the app is opened, and never store it.
- A row for each file: its name, size and pages, then "4 pieces, theory done on 1", which counts pieces whose subject's theory is Done. A picture's row names the subjects that show it instead. Tapping a PDF's row shows its saved pieces. Buttons: "Split" (PDFs only), "Rename", "Swap the file", "Remove".
- "Swap the file" is for a better scan or a new edition. It asks first, because the old file goes. Pieces, places and pictures stay. If the number of pages differs, say so and open the split: "This one has 64 pages. The old one had 60. Check where each piece starts." The old file stays until "Save the split", so leaving changes nothing. A last page past the end becomes the end. A picture cut from a page that's gone shows its caption and "From" line, without the picture.
- "Remove" asks first and says what goes: "This removes the file, its 4 pieces and the 2 pictures you cut from it. Subjects, notes, theory and marks stay."
- If a file won't open, keep it in the list and say "This device can't open this file. Try it on a computer, save its pieces as PDFs there, and add those here."

## Step 2. The split

A piece is a name, a first page, a last page and a subject. It only points at pages, so the file is never cut and the split can change at any time.

- After a PDF is added on the Map, and whenever "Split" is tapped, show "Where does each piece start?" with one row for each piece. A split that was saved before shows as it is. Otherwise:
  - If the PDF has its own contents list, suggest a piece for each entry at the first level that has more than one. An entry with nothing inside it stays as it is. The first entry inside another starts where that one starts. Put the pieces in page order. Leave out an entry that leads to no page, and say how many were left out.
  - If it has none, suggest one piece: the whole file.
- Three buttons make the rows again. "Smaller pieces" goes one level further into the contents list, and "Bigger pieces" comes back out. "Type the contents" is for scanned books. Each line is one piece: its name, then the printed page it starts on, such as "Negligence 13". Beside it: "Printed page 1 is page [1] of the file", filled in from the PDF's own page numbers if it has them. Drop any row of dots that leads to the number. A line that doesn't end in a number, or whose page comes before the last one or isn't in the file, is a problem. Show it with its line number and leave it out.
- Making the rows again asks first if anything was changed here and not saved: "This starts the rows again. What you changed here goes." The first new row that starts on the same page as a saved piece is still that piece and keeps its place. If its name is the same too, numbering aside, it keeps its subject.
- A piece's last page is the one before the next piece starts, but never before its own first page. The person can change it, and two pieces can share a page. When a first page changes, the last page of the row above moves with it if it ended just before.
- A row has a tick box, the name, both pages and the subject, and everything in it can be changed. The pages are the file's own. Tapping a page number shows that page under the row, with "Back", "Next" and, past the row's first page, "Start a new piece here". That ends this row on the page before and adds a ticked row from there to its old last page. The new row needs a name, and its subject is looked for once it has one. "Join with the one above" makes two rows one, from the upper one's first page to the lower one's last.
- A row starts unticked if its name is Cover, Contents, Preface, Foreword, Acknowledgements, Index, Bibliography or Glossary, or starts with "Table of" or "List of". An unticked row isn't saved. A ticked one needs a name, and pages that are in the file.
- A row that came from a saved piece is still that piece, with its subject and place, whatever changes in it. Joining keeps the upper row's name, subject and place. If saving would take away a saved piece, ask first in the page: "This takes away 1 piece and your place in it. Subjects, notes, pictures, theory and marks stay."
- A row that has a subject keeps it. To find one for a row that hasn't, first drop the numbering at the front of its name. That's the word Chapter, Unit, Part, Section, Lesson, Module or Topic, in capitals or not, with a number, a Roman number in capitals or a single letter after it. Or it's a number under 100, such as 3 or 3.2. Or it's a Roman number or a single letter with a full stop or bracket after it, such as III. or (c). Then drop any stop, colon, bracket or dash left at the front. Keep the whole name if that leaves nothing, or if only a space comes after the numbering and the next word starts with a small letter, as in "Section 5 of the Limitation Act". A name that then matches a subject on the map, by Task 1's rule, goes to that subject: "Already on your map."
- For the others there's one choice at the top: "Make new subjects under {place}" or "No subject yet". {place} starts as the objective in front and can be any objective or subject. Start with "No subject yet" if {place} is an exam or serves one, because an exam's syllabus is already set, and with "Make new subjects" if not.
- When new subjects are made, each goes under its place. That's {place} or, for a row from further inside the contents list, the subject of the entry it's inside, found or made the same way. A match that isn't anywhere under its place is connected to it too, unless the place is inside the match. If several rows come to the same new name, as "Introduction" often does, they get no subject. A new name over 80 characters is shortened to the last whole word that fits.
- Nothing is saved until "Save the split". Then say what happened: "4 pieces saved. 3 new subjects under Law of torts." or "3 pieces saved. 1 has no subject yet." If the new subjects aren't all in one place, say only "3 new subjects."
- Changing or removing a piece never changes a subject, a note, theory or a mark.
- A saved piece has "Read" and "Save as its own PDF". The second makes a smaller PDF of just those pages with pdfjs-dist's extractPages, and downloads it as "{file} - {piece}.pdf", without any character a file name can't hold.

## Step 3. Pages and pictures

- The Subject screen lists its pieces under "Pages", such as "Chapter 2: Negligence. From Test book, pages 13 to 24.", with "Read", or "Carry on at page 5 of 12". In a session, Read and Look show the same list, and Try hides it with the notes. When a session decides where to open, a piece or a picture counts as notes. Reading a piece from the Subject screen or from "Books and files" doesn't open a session.
- A piece opens in the page, one page at a time, as wide as the screen and drawn as it is, so every diagram, table and picture is there. "Back", "Next", "Go to page", "Bigger" and "Smaller", and pinching. Above it: "Page 5 of 12". Below it: "Page 25 of the file", and "Printed 17" if that's known and different. Draw sharply for the screen, with no more than 16 million pixels for a page and at most three pages drawn at a time.
- A page's printed number comes from "Printed page 1 is page [1] of the file" if that was typed, otherwise from the PDF's own page numbers. When it was typed, pages before printed page 1 have none. "From" lines and "Go to page" use the printed number if there is one, otherwise the file's own.
- As the pages turn, keep the place in each piece and the days it was read. Nothing shows the days yet. They're kept for a later record of what the person knows. If a new split leaves the place outside its piece, open at the first page. A subject whose theory is Reading shows its place on the Map too: "Reading theory, page 5 of 12", from the piece opened last.
- Opening a piece gives its subject a start day for theory. Adding a PDF or saving a split doesn't, because nothing has been read. Adding a picture from the device does, like any note. The last page says "That's the end of this piece.", with the tick "Theory done" where Task 1 allows one. The app never ticks it.
- "Cut out a picture": drag a box round a diagram, or move and size the box with the arrow keys. Give it a caption of up to 140 characters, then "Keep". Store the file, the page and the box as four fractions of the page, never an image. The app draws it from the page each time, so it stays sharp and fits in the backup.
- Pictures show under the subject's notes, in the order they were added, each with its caption and "From Test book, page 20". Tapping one makes it as wide as the screen. "Remove" asks first. A picture added from the device shows the same way, whole.
- "Take the text" adds the words on this page, or in the whole piece, to the notes, with the page's own line breaks, under the line "From Test book, page 13." or "From Test book, pages 13 to 24." They can be edited like any note. The PDF doesn't change. If there are no words: "This page is a picture, so it has no words to take. Cut out the part you need."
- What's cut out or taken goes to the subject of the piece being read. If the piece has none yet, ask for one first. Both add to the notes, so they start a subject's theory too.
- The backup holds each file's name, size, number of pages, printed page numbers and fingerprint, with its pieces, places, days read and pictures, but never the file. A restore never deletes a file that's on the device. After one, a file with a fingerprint the backup knows opens at once, and any other stays in the list with no pieces. A file that isn't here shows "Test book isn't on this device. Add it again here.", and its pictures show their caption and "From" line, without the picture. Adding a file with the same fingerprint, anywhere in the app, puts everything back. It only does that: no new piece, no split and no message that it's here already.
- Nothing copied for an AI ever holds a file's name, its words or a picture.

## Step 4. Tap a word

- Notes show as text until "Edit" is tapped. In that text, in Read, in Look and on the Subject screen, any word can be tapped. Use one handler for the whole text, not a button for each word. For keyboards and screen readers, add a small box: "Open a word from this text".
- Tapping a word opens a panel in the page, just below that paragraph, and the reading place doesn't move. The panel shows the word, with "Take in the word before" and "Take in the word after", up to six words. Trim punctuation at the ends and give it a capital first letter.
- If it's on the map, by its name or another name: show its name, how it serves the objective, its connections, and "Open".
- If it isn't: "Part of {the subject being read}", "Needed before {it}", "Just related" and "For later".
- After a choice, say what happened in one line, such as "Added Gravity. Side trip from Black holes.", with "Open" and "Keep reading".

## Step 5. The way back

- At the top of the Subject screen, beside "Back to my objective", show the last three subjects opened, each a button.
- A side trip can be studied like any other subject and comes back like any other. It never changes an objective's counts. After its session the main button is "Back to {the subject they came from}".
- The Map gets two more lists: "Side trips" and "For later". An item in "For later" shows where it was found and has "Connect" and "Drop".

## Step 6. Connect and tidy by hand

- "Connect" on a subject: type a name, with matches from the map offered as they type, then choose Part of, Needed before this, Related to or Same as.
- "Rename": the old name stays as another name.
- A connection the person added can be removed, and so can a subject they added. Ask in the page first and say what goes with it, such as "This also removes 3 marks, your notes and 2 pictures." Its pieces stay in their file, with "No subject yet". What came from a pack can't be removed. If Task 3 is done, a removed subject's questions stay, with "No subject yet".
- "Same as" between two subjects joins them. Say so first: "These two will become one. All marks, notes and links are kept." So are its pieces, pictures, questions and mistakes, if there are any. Keep the name on the screen and make the other one another name. Put the marks in order of day and work out the return from the whole list. Put one set of notes under the other. For theory, keep whichever is further on, but one that can't be Done stops at Reading. Refuse a join that would put a subject inside itself, and say why. From now on, SAME AS with the name of a different subject offers this instead of being left out.

## Step 7. A question for any AI

"Break this down" and "Add subjects" get a second way in: "Copy a question for any AI". Task 1's button of the same name, in Read and Look, keeps its own text. This one builds the text below, copies it and says "Copied. Paste it into any AI chat, then paste its answer here.", with a box and "Check". If the device won't let the app copy, show the text to copy by hand. The text holds the objective and names of subjects, and never notes, answers or marks.

----- QUESTION TEXT -----
I want to learn something, and I'd like help with my next step only.

Why I'm learning: {objective}
What kind of thing this is: {kind}
By when: {day, or "no date"}
How I'll know I've got there: {done}
Where I am: {the way down from the objective, such as Accounts > Cash book}
Already on my map inside it: {the names of its parts, or "nothing yet"}

Break "{subject}" into the few subjects I need next. Give at most 7, and put the one to start with first. Leave out anything I don't need yet. If you aren't sure about something, leave it out.

Answer in one code block, in exactly this form, with nothing else inside it:

MAP START
SUBJECT: a short name
PART OF: {subject}
NEEDED BEFORE THIS: names from this list or my map, separated by semicolons
RELATED TO: names, separated by semicolons
SAME AS: another word for it
WHY: one line on how it helps me get there
ASK: one question I should answer from memory
TRY: one small real task
MAP END

Repeat the lines from SUBJECT for each one. SUBJECT, PART OF and WHY are always needed. Leave out any other line that doesn't apply.
----- END OF QUESTION TEXT -----

Put the TRY line in only for kinds whose "uses" is TRY. For an exam, {objective} is its name and {done} is its own facts. If the objective itself is being broken down, {subject} is its name or words, and PART OF with those words means directly under the objective.

## Step 8. Reading the answer

Use the map text reader, with these additions:

- Read only what's between MAP START and MAP END. If they're missing, read everything and say so. Count line numbers from the first line pasted.
- Ignore bullets, numbering, bold, headings, quote marks at the start of a line, and code fences.
- SUBJECT: starts a new subject, and the lines after it describe it. Indents then mean nothing. If there are no SUBJECT lines, read it as an indented outline, where they do.
- If PART OF is missing or names something unknown, attach the subject to the one being broken down and say so.
- With SUBJECT lines, every line should start with a key. List any line that doesn't start with one the reader knows, with its line number.

Then show what would be added. Nothing is saved until "Add the ticked ones".

- One row for each subject, with a tick box, its WHY and where it goes. The first seven are ticked and any more aren't.
- "Also mentioned": names found only in NEEDED BEFORE THIS or RELATED TO and not on the map. They aren't problems here. Not ticked.
- A subject that's already on the map: "Already on your map. It will be connected." Never make a second copy.
- If a name stays unticked, leave out the connection to it. Say so in one line, such as "Trial balance needs Ledger, which isn't on your map yet."
- A SAME AS that names a different subject on the map: "These two will become one." Not ticked.

What's added this way is labelled "Suggested", on the Map and on the Subject screen, with "Accept" and "Remove". The Map also has "Accept all". Until it's accepted, a suggested subject counts in nothing, has no tick box, and Today doesn't offer it. Once accepted, it and its connections are the person's own.

## Tests

- A helper in tests writes PDFs as plain objects, with made-up words. "Test book" has 60 pages: eight of front matter numbered i to viii, then 1 to 52. Its contents list has five entries: "Chapter 1: Nature of torts" on page 9 of the file, "Chapter 2: Negligence" on 21, "Chapter 3: Nuisance" on 33, "Chapter 4: Defamation" on 45 and "Index" on 57. Each chapter has two entries inside it, on its first page and six pages later: "2.1 Duty of care" and "2.2 Breach of duty" in Chapter 2, "Introduction" and "Main points" in the others. Page 26 is one picture with no words. Page 28 has words and a line drawing.
- Its split: pages 9 to 20, 21 to 32, 33 to 44 and 45 to 56, and Index, 57 to 60, unticked. "Smaller pieces" gives nine rows and "Bigger pieces" five again. "Table of cases" would start unticked too.
- With "understand the law of torts" as the only objective, Law of torts under it and Negligence under that, saving that split with Law of torts as {place} says "4 pieces saved. 3 new subjects under Law of torts." Saving the smaller pieces next says "8 pieces saved. 2 new subjects under Negligence. 6 have no subject yet.", takes no piece away, and keeps the place in Chapter 2.
- With CUET PG 2027 in front, a book with "Chapter 7. Fundamental Rights", "Chapter 8. Directive Principles" and "Chapter 22. Parliament" says "3 pieces saved. 1 has no subject yet." The exam's counts and what Today offers don't change.
- Typing "Nature of torts 1", "Negligence 13", "Nuisance 25" and "Defamation 37", with printed page 1 on page 9, gives the same first pages, and Defamation ends on page 60. A fifth line, "Remedies", is a problem on line 5. "Negligence ..... 13" reads the same as "Negligence 13".
- Numbering: "Chapter 3: Nuisance", "UNIT IV - Nuisance", "3.2 Nuisance", "III. Nuisance" and "(c) Nuisance" all look for Nuisance. "Part performance", "Civil wrongs", "1857 revolt", "42nd Amendment", "Section 498A and cruelty", "Section 5 of the Limitation Act" and "Chapter 3" stay whole.
- A big file: a PDF of 100 pages or more and at least 40 MB, made in the test, opens and gives its contents list and the words of its first page with less than a quarter of it read.
- Pages 26 and 28 of the test book aren't blank when drawn with the canvas package that comes with pdfjs-dist. Run tests that need a real Blob or canvas in Vitest's node environment.
- Adding the test book and saving its split leaves Negligence at Not started. Opening its piece from the Subject screen makes it Reading and opens no session, so Today still offers what it did. Left on page 25 of the file, it says "Carry on at page 5 of 12". Reaching its last page doesn't make it Done, and ticking there does.
- A box cut from page 28 is stored as a file, a page and four numbers. After a backup and a restore on an empty device, it shows its caption and "From Test book, page 20". When the test book is added again, the picture draws, the pieces open and the place is kept. A different PDF doesn't bring them back. Restored on a device that already has the test book, everything opens at once.
- "Take the text" on page 21 puts its words under "From Test book, page 13.", and on the whole piece under "From Test book, pages 13 to 24." On page 26 it says there are no words to take.
- Negligence saved as its own PDF has 12 pages, and its first page has the words of page 21.
- Splitting again: with Nuisance read as far as page 40 of the file, start its piece on page 34 instead, join Negligence's row with the one above, and save. It asks about 1 piece. Then the first piece runs from 9 to 33, Nuisance says "Carry on at page 7 of 11", and no subject, note, picture, theory or mark has changed.
- Saving a split twice makes no new subjects and no new connections the second time.
- Swapping the test book for one of 30 pages opens the split, where Nuisance and Defamation can't be saved as they are. Leaving it keeps the old file.
- The test book added on Defamation's own screen becomes a piece there too, and is kept once. A picture added to two subjects is kept once, and removing it from one leaves it on the other.
- With a piece on the subject Today offers, the question is still at most two taps from opening the app.
- The build holds the pdfjs-dist worker and its four folders. The app asks for them under its base path, and the service worker keeps every one.
- Tapping "gravity" in a note on Black holes, then "Just related": "Side trip from Black holes." The objective's counts don't change, and one tap goes back.
- A word reached by another name opens the same subject.
- Joining two subjects keeps every mark, note and link and gives one return. A join that makes a loop is refused.
- Joining a subject whose theory is Done with one that's Reading gives one that's Done.
- The question text for "run a school's accounts myself", breaking down Accounts, matches a saved copy word for word. It contains no notes, answers or marks.
- The test answer below, pasted while breaking down Accounts:
  - Ticked: Cash book, Receipts and vouchers, Bank reconciliation, Trial balance.
  - Not ticked, under "Also mentioned": Bank charges, Ledger.
  - "Bank matching" becomes another name for Bank reconciliation.
  - It says that "Final accounts" (line 24) isn't on the map, so Trial balance goes under Accounts, and that line 25 (LEVEL) wasn't understood.
  - Nothing is stored until "Add the ticked ones". After that, Today offers none of the four until they're accepted. Then it offers Cash book.
- Nine subjects in an answer: seven ticked, two not. An answer with no MAP START still reads, with a note.
- Data saved by the version before opens with nothing lost. Backup and restore still pass both ways.
- The three people from Task 1 still pass, with the same number of taps.

The test answer. Save what's between the two marker lines as tests/ai-answer.txt:

----- TEST ANSWER -----
Here's a simple map to get you started!

MAP START
**SUBJECT:** Cash book
PART OF: Accounts
WHY: Every rupee in or out is written here first.
ASK: What goes into a cash book, and what doesn't?
TRY: Write one day's receipts and payments on a cash book page.

- SUBJECT: Receipts and vouchers
- PART OF: Accounts
- WHY: Each entry needs a paper to prove it.
- ASK: What must a voucher show?

SUBJECT: Bank reconciliation
PART OF: Accounts
NEEDED BEFORE THIS: Cash book
RELATED TO: Bank charges
SAME AS: Bank matching
WHY: It finds what the bank knows and your book doesn't.
ASK: Why can the bank balance and the cash book differ?

SUBJECT: Trial balance
PART OF: Final accounts
LEVEL: 2
NEEDED BEFORE THIS: Cash book; Ledger
WHY: It shows whether the two sides agree.
MAP END
Let me know if you'd like more!
----- END OF TEST ANSWER -----

## Not in this task

Calling an AI from the app, drawing the map as a picture, tapping words inside PDFs or web pages, reading words off scanned pages, finding diagrams by itself, highlights on pages, changing a PDF, Word files, video, Practice and Mistakes, short lines, sync.
