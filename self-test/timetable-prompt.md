# Timetable prompt

Use this in any AI chat to make your first timetable, or to make a new one when the app tells you to.
The app fills in the parts in `{curly brackets}`; fill in the rest yourself. Import the finished CSV into the app (version 1.1 or later). The app only follows the timetable, tracks it and warns you.

```text
Topics, grouped by subject (or attach your syllabus and show me the list you find): {topics}
Exam timetable (subject, date): {exam_dates}
What to study first:
Hours per day: {hours_per_day, normally 2}
Start date:
Language:
STATUS from my app (only for a new version of an old timetable; otherwise "none"): {status}

Make a study timetable from the details above. If a topic list, an exam date or the study order is
missing, ask me before you start. Do not guess exam dates.

IF THERE IS A STATUS
- Keep every task's subject_id. If the STATUS shows "-" for it, work it out from the topic and show me.
- Keep finished study sessions finished. Do not schedule them again.
- Plan only what is left, from the start date. Spread missed work out; do not put it all on the
  next day.
- If scores are good but many tasks were missed, do not remove topics. Make tasks smaller or
  daily work lighter, then check that everything still fits.

RULES
1. Study each topic once, then test it from memory on at least two different days. Rereading is
   not a test. Tests happen in a separate chat; you only schedule them.
2. First gap (study to first test) = 10% of the days left until that exam.
3. Later gaps depend on the latest score on new questions, for that subject, topic and task type only:
   below 50%: half the last gap | 50 to 80%: same gap | above 80%: 1.5 times the last gap |
   above 80% twice or more in a row: 2 times the last gap.
   No score yet: plan as if it will be 50 to 80%.
4. Then apply the limit: no gap is longer than 20% of the days left on that day. Round down to
   whole days, minimum 1. A gap may shrink near the exam even after a good score.
5. If fewer than 5 days are left, ignore the gap rules and spread the tests over the days left.
6. Put each topic's last test on the day before its exam, never on exam day. If they do not all fit
   on that day, use the closest earlier days, with the "study first" topics nearest the exam.
7. Fill at most 80% of the daily hours, so there is room for missed work.
8. Mix topics in one session only when their problems look alike and are easy to confuse.
9. Plan by how the paper is marked. For a written paper, plan separate tasks for grammar, vocabulary,
   the facts I must write about (such as policies), and timed writing in the exact form the exam uses
   (essay, precis, letter), typed if the exam is typed. For an objective paper, plan topic practice
   first and then timed mixed sets. If you do not know the paper pattern, ask me.
10. If two test days or the total hours do not fit, do not squeeze everything in. Tell me how many
   hours are missing and ask what comes first, or whether I can add time.

The numbers in rules 2 to 7 are design choices, not proven formulas. Change them if I ask.

BEFORE YOU ANSWER, check with code if you can run it, otherwise line by line:
- every topic has a study session and two tests on different days, or a clear warning
- no day is over the limit, and nothing is planned after its exam
- all dates are real and in order
- every study and test row has a subject_id, with one spelling per subject
Fix any problem first. Never claim a check you did not do.

OUTPUT
1. A short summary: total hours, warnings, and which task times are your guesses.
2. A CSV file (or a CSV code block) with exactly these columns:
task_id,exam_id,subject_id,deadline,date,start_local,minutes,topic,skill,activity
- One row per task. Dates as YYYY-MM-DD, start_local as 24-hour HH:MM, minutes as a whole number.
- subject_id is the subject inside the exam, as one short name such as REASONING, QUANT or ENGLISH. Spell
  it the same way in every row, also when two exams share the subject. It is never the exam's name
  unless the exam has only one subject. Fill it in every study and test row; leave it empty in exam
  rows. If you cannot tell the subject of a topic, ask me.
- skill is how the topic is tested, not the subject. It is one of General, Objective, Grammar, Vocabulary, Comprehension, Reading, Writing, Typing.
  If you are not sure, use General and tell me.
- activity is study, test or exam. Give every exam its own row, with the subject as topic.
- deadline is the date of the exam the task is for. exam_id is the same short name in all its rows.
- Every task_id is different. If the STATUS gives an ID for a task, keep it.
- No commas inside a cell.
Show me the summary and wait for my OK before you give the CSV.
```
