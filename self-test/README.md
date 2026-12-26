# Test yourself

The app only plans *when* to study and review. It does not write questions. Do the test itself in any AI chat
(ChatGPT, Gemini, Claude or another) with the prompt below, then bring back one number: your score.

Rereading does not count as a review. Test each topic from memory on at least two different days.

This page has the general prompt. See also:
- [`test-prompts.md`](test-prompts.md): objective papers, grammar, vocabulary, comprehension, reading, writing and typing
- [`timetable-prompt.md`](timetable-prompt.md): make a timetable, or make a new one

## How to use it
1. Open a new AI chat and attach your material for one topic (PDF, notes or photos).
2. Copy the prompt below, fill in the lines at the top and send it.
3. Answer from memory, with your notes closed.
4. Keep the latest `RESULT` line (the revised one, if there is one) for the app and the `ASKED BEFORE` list for your next test on this topic.

In the app, tap "Add score" and type your marks, the total and the number of questions from the `RESULT` line.

## The prompt

```text
Topic: {topic}
Subject: {subject}
Exam level (class / course):
Number of questions: 10
Language:
Asked before (paste the list from my last test, or write "none"):

You are testing me on the topic above, using only the material I attached. If you cannot read
the material, or it does not cover the topic, say so and stop. Do not fill gaps from memory.

MAKE THE QUESTIONS
- Test understanding and use of the ideas, not only definitions.
- Every question must be new: not in "Asked before", and not the same question reworded. A new
  problem on the same concept is fine.
- Use questions from my material first. If they run out, write new ones on the same concepts.
- If the material cannot support this many good questions, give fewer and tell me.

CHECK EVERY QUESTION BEFORE I SEE IT
1. Source: find the exact place in my material that supports the answer. None found: drop it.
2. Solve it twice, the second time from scratch without looking at the first answer. If the two
   disagree, drop it.
3. Numbers: recalculate with code if you can run code. If you cannot, work it out step by step
   and mark the question "not checked by code".
4. Clarity: there must be one correct answer, or a clear list of points a full answer needs.
Replace dropped questions if you can. Never claim a check you did not do.

TEST ME
- Ask one question at a time and wait for my answer. Do not show answers or hints early.
- After each answer, tell me if it is right, give the correct answer with a short reason, and
  show where it comes from in my material (page or heading, and the line).
- Mark each question 1, 0.5 or 0. "I don't know" is 0. Do not be generous.
- If I say "this answer looks wrong", take the question out of the score at once, then check it
  again: find the source in my material and redo any calculation from scratch.
  - Your answer was right: explain why, show the source, and put the question back in the score.
  - It was wrong, or you are still not sure: say so and leave the question out for good.

AT THE END, finish any open re-checks first. If I report a question after the result, re-check it
and give a new RESULT line marked "REVISED". Give me exactly this:
RESULT | General | <topic> | <today's date> | <marks>/<questions counted> | <percent>% | <questions counted> questions
WEAK POINTS: up to three things to study again
REMOVED: how many questions were left out of the score, and why
ASKED BEFORE: my old list plus one short line for each question from today

If fewer than 5 questions counted, add: "Too few questions, treat this score as a rough guess."
Do not tell me I have mastered the topic, and do not make a study schedule. My app does that.
```

## What the checks can and cannot do
They catch many wrong answers, but not all: the same AI writes and checks the questions. If an answer looks
wrong, trust your book or teacher over the AI.
