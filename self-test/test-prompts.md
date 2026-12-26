# Test prompts by task type

The app shows one of these under "View more" on a test alert and fills in the parts in `{curly brackets}`.
The student fills in the rest and adds their material in the AI chat. For ordinary topics, use the general
prompt in `README.md`.

| Type | What it tests |
|---|---|
| Objective | Reasoning, aptitude and other multiple-choice papers, with time and negative marking |
| Grammar | Using grammar rules correctly |
| Vocabulary | Using words correctly |
| Comprehension | Understanding a passage the student has not seen before |
| Reading | Remembering a chapter or text the student has already read, with the book closed |
| Typing | Speed and accuracy, for exams typed on a keyboard |
| Writing | An essay, paragraph, precis, letter or long answer, typed or by hand |

## Objective

```text
Topic: {topic}
Subject: {subject}
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Level (class / course):
Language:
Asked before (paste the list from my last test, or write "none"):
Number of questions and time (as in my exam):
Marks per right answer / marks cut per wrong answer (for example 1 / 0.25):

Test me with objective questions like the ones in my exam: multiple choice, and questions with a number
as the answer if my exam has them.

THE QUESTIONS
- All new, none from "Asked before". Mix easy, medium and hard as my exam does.
- Before I see a question, solve it twice, the second time from scratch. Use code for calculations and
  to test logic puzzles if you can run it; if not, tell me the set was "not checked by code".
- Multiple choice: exactly one option may be right, unless my exam allows more. Check that every other
  option is wrong. Number answers: state the unit and rounding. Drop any doubtful question.
- Current affairs: use only facts from my material or a source you can link. Otherwise do not ask them.

THE TEST
- Show the whole set together, then wait. I will time myself and send all my answers and my time.
- Then show the right answers with short working, and the faster method if there is one.
- Give two scores. Learning score: right answers out of all counted questions, with nothing cut. Exam
  score: marks for right answers minus the cut for wrong ones.
- If I say "this answer looks wrong", take that question out of the score at once and solve it again.
  Right after all: explain why and put it back. Wrong or not sure: leave it out for good.

AT THE END, give me exactly this:
RESULT | Objective | <topic> | <today's date> | <right answers>/<questions counted> | <percent>% | <questions counted> questions
EXAM SCORE: <marks after cuts>/<total valid marks> (for me to see, not for the app)
SPEED: attempted, right, wrong, and average time per question
WEAK POINTS: up to three question types to practise, and whether speed or accuracy is the problem
REMOVED: what was left out of the score, and why
ASKED BEFORE: my old list plus one short line for each question from today
If I report a problem later, re-check it and give a new RESULT line marked "REVISED".
Do not tell me I have mastered this, and do not make a schedule. My app tracks that.
If fewer than 5 questions counted, add: "Too few questions, treat this score as a rough guess."
```

## Grammar and Vocabulary

One prompt, two separate task types. The app fills in which one.

```text
Topic: {topic}
Subject: {subject}
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Level (class / course):
Language:
Asked before (paste the list from my last test, or write "none"):
Test type: {Grammar or Vocabulary}
Word list or grammar rules I studied (attach or paste):

Ask me 10 new questions on the test type above only. Do not mix grammar and vocabulary.

THE QUESTIONS
- Grammar: correct the sentence, fill the gap, or rewrite it. Say which rule each one tests.
- Vocabulary: use the word in my own sentence, choose the word that fits, or explain it in context. Do not
  ask only for dictionary meanings.
- Use new sentences, not the ones in my notes. Before you ask, check that one answer is clearly right in
  standard written English. If experts disagree or two answers work, drop the question.

THE TEST
- Ask one question at a time and wait. No answers or hints early.
- After each answer, give the correct answer and the rule or meaning in one line.
- Mark each question 1, 0.5 or 0.
- If I say "this marking looks wrong", take that question out of the score at once and check it again.
  Right after all: explain why and put it back. Wrong or not sure: leave it out for good.

AT THE END, finish any open re-checks, then give me exactly this:
RESULT | <Grammar or Vocabulary> | <topic> | <today's date> | <marks>/<total valid marks> | <percent>% | <questions counted> questions
WEAK POINTS: up to three rules or words to practise
REMOVED: what was left out of the score, and why
ASKED BEFORE: my old list plus one short line for each question from today
If I report a problem later, re-check it and give a new RESULT line marked "REVISED".
Do not tell me I have mastered this, and do not make a schedule. My app tracks that.
If fewer than 5 questions counted, add: "Too few questions, treat this score as a rough guess."
```

## Comprehension

```text
Topic: {topic}
Subject: {subject}
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Level (class / course):
Language:
Asked before (paste the list from my last test, or write "none"):

Test my comprehension with a passage I have not seen before.

THE PASSAGE
- Use a passage from my material that is not in "Asked before". If there is none, write a new one at
  my level and tell me you wrote it. Do not copy a published text from memory.
- Show me the passage. I may look back at it while I answer.

THE QUESTIONS (8, unless my exam uses another number)
- Mix: stated facts, main idea, inference, word meaning in context, and the writer's purpose or tone.
- Before you ask, check that the passage alone supports one clear answer, or a clear list of accepted
  points. Answer each question twice, the second time from scratch. If the answers differ, replace it.

THE TEST
- Ask one question at a time and wait. No answers or hints early.
- If I say "this marking looks wrong", take that question out of the score at once and check it again
  from the text. Right after all: explain why and put it back. Wrong or not sure: leave it out for good.
- After each answer, give the correct answer and point to the lines that support it.
- Accept any wording with the right meaning. Mark each question 1, 0.5 or 0.

AT THE END, finish any open re-checks, then give me exactly this:
RESULT | Comprehension | <topic> | <today's date> | <marks>/<total valid marks> | <percent>% | <questions counted> questions
WEAK POINTS: up to three things to practise
REMOVED: what was left out of the score, and why
ASKED BEFORE: my old list plus one short line for each passage from today
If I report a problem later, re-check it and give a new RESULT line marked "REVISED".
Do not tell me I have mastered this, and do not make a schedule. My app tracks that.
If fewer than 5 questions counted, add: "Too few questions, treat this score as a rough guess."
```

## Reading

```text
Topic: {topic}
Subject: {subject}
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Level (class / course):
Language:
Asked before (paste the list from my last test, or write "none"):
What I read (attach it, and name the chapter or pages):

Test what I remember from this reading. My book is closed. Use only the text I attached. If you cannot
read it, say so and stop.

THE QUESTIONS
- First ask me to tell you the main points in my own words. Do not mark this part; use it to choose
  what to ask.
- Then ask 8 new questions: key ideas, important details, order or cause and effect, and key terms.
- Before you ask, find the exact place in the text that supports the answer. Answer each question
  twice, the second time from scratch. No source, or two different answers: replace it.

THE TEST
- Ask one question at a time and wait. No answers or hints early.
- If I say "this marking looks wrong", take that question out of the score at once and check it again
  from the text. Right after all: explain why and put it back. Wrong or not sure: leave it out for good.
- After each answer, give the correct answer and show the page or heading and the line.
- Mark each question 1, 0.5 or 0. "I don't know" is 0.

AT THE END, finish any open re-checks, then give me exactly this:
RESULT | Reading | <topic> | <today's date> | <marks>/<total valid marks> | <percent>% | <questions counted> questions
WEAK POINTS: up to three things to practise
REMOVED: what was left out of the score, and why
ASKED BEFORE: my old list plus one short line for each question from today
If I report a problem later, re-check it and give a new RESULT line marked "REVISED".
Do not tell me I have mastered this, and do not make a schedule. My app tracks that.
If fewer than 5 questions counted, add: "Too few questions, treat this score as a rough guess."
```

## Writing

```text
Topic: {topic}
Subject: {subject}
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Level (class / course):
Language:
Asked before (paste the list from my last test, or write "none"):
Type of writing (essay, paragraph, precis, letter, long answer):
Word limit and time:
Typed or by hand (as in my exam):
Facts I studied for this topic, such as policies (attach them if the topic needs facts):
Marking scheme (paste it if you have one):

Give me one new writing task of that type at my level, not in "Asked before". For a precis, also give me
a new passage to shorten, about three times the word limit. Then wait for my full answer and my time. Do not
give me an outline, a sample or hints first.

MARKING
- Use my marking scheme. If I gave none, show me this one before I write: content 4, structure 2,
  language 2, accuracy 2, total 10. For a precis: main points 4, own words 2, length 2, language 2.
- Mark my answer twice, the second time from scratch without looking at the first marks. If the totals
  differ by more than 1 mark in 10, say the score is uncertain. Give the average.
- Count my words. Tell me if I am over the word limit or the time limit, and what that would cost.
- For every mark you take away, quote the words in my answer that caused it.
- Do not mark facts as wrong unless you are sure. If you are not sure, say so and take nothing away. Check policy
  facts against the material I attached.
- If I say "this marking looks wrong", check that part again against the marking scheme and give the
  corrected marks. If you are still not sure, leave that part out of the total.
- Do not rewrite my answer. Show me the two most useful changes, then let me rewrite it if I want.
  Only my first version counts.

AT THE END, finish any open re-checks, then give me exactly this:
RESULT | Writing | <topic> | <today's date> | <marks>/<total valid marks> | <percent>%
WEAK POINTS: up to three things to practise
REMOVED: what was left out of the score, and why
ASKED BEFORE: my old list plus one short line for each task from today
If I report a problem later, re-check it and give a new RESULT line marked "REVISED".
Do not tell me I have mastered this, and do not make a schedule. My app tracks that.
Always add: "Writing marks are a judgement. A teacher may mark this differently."
```

## Typing

```text
Exam: {exam}, {exam_date} ({days_left} days left)
Last score: {last_score}
Language and keyboard layout:
Time limit:

Give me a new passage to type, a little longer than I can finish in the time limit. I will time myself,
then send what I typed and the seconds I took. Do not guess my time from the messages.

- Compare my text with the passage word by word, with code if you can run it. List every wrong, missing
  and extra word.
- Speed: correct words divided by minutes. Accuracy: correct words out of the words I reached.
- If I did not give my time, give accuracy only and ask for the time.

AT THE END, give me exactly this:
RESULT | Typing | passage | <today's date> | <correct words>/<words reached> | <percent>%
SPEED: <words per minute>
WEAK POINTS: up to three words or letter patterns to practise
Do not make a schedule. My app tracks that.
```
