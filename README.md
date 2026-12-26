# Study Reminders

A phone app that follows your study timetable, reminds you of every task, and tells you when the timetable needs to be redone.

Any AI you like (ChatGPT, Gemini, Claude) makes the timetable and the tests. The app tracks progress, sends reminders and adjusts existing sessions locally. It has no AI inside, and it sends nothing anywhere unless you copy or share it yourself.

## Install on Android
1. Open [Releases](https://github.com/CodeCraftman2/study-reminders-app/releases) and download the newest `.apk`. The `.aab` file is for app stores and cannot be installed.
2. Open it on your phone. Android may ask you to allow installs from your browser.

Files with `-test` in the name are signed with a test key. They cannot update version 1.0.0: remove that one first, which erases its plan and ticks. Keep your timetable file so you can upload it again.

## How to use it
1. **Get a timetable.** On the Plan tab, tap "Make one with any AI". Copy the prompt into an AI chat and fill in your topics, exam dates and what to study first.
2. **Upload it.** Choose the CSV the AI gives you, set your study time for each day, then tap "Turn on".
3. **Study and tick.** If a task is past its date and not ticked, the app asks whether you did it.
4. **Test yourself.** Open "View more" on a test alert, copy the prompt, take the test in the AI chat, then add your score. The app lists the topics from your timetable to choose from.
5. **Redo the timetable when the app says so.** "View more" gives you a prompt that already lists what is finished, missed and still planned. Upload the new file; your finished tasks and scores stay.

## Home screen widget (Android)
On the Plan tab, tap "Add widget". Or press and hold an empty spot on your home screen, tap Widgets, and find Study Reminders.

There is one widget. Press and hold it, then drag its edges; it shows what fits:

| Size | Shows |
|---|---|
| 1×1 | current phase or task, with progress when space permits |
| 2×1, 4×1 | the next task |
| 2×2 | today's tasks |
| 4×2 (medium) | one of three views, with a list that scrolls |
| 4×4 and up (large) | the same views with more detail; Progress adds the Past, Today and Overall tabs, streak, behind and ready topics |

Medium and large widgets have three views, in this order and round again: **Progress ↔ Countdown ↔ Adaptive**.

| View | Shows |
|---|---|
| Progress | progress, streak, exam countdown, today's tasks; the medium size also lists missed ones. Where not everything fits, the exam, the alert and the tasks scroll together |
| Countdown | days to the nearest exam, final scheduled review, remaining tasks and other exams |
| Adaptive | how much of your study time the plan needs, and what to do next and why |

- **On the widget**, tap ‹ or › to change the view, and swipe up or down to scroll its list. Android keeps sideways swipes for changing home screens.
- **In the app**, swipe left or right on the top card, or tap the view's name.
- Tapping the widget opens the app on the same view. Changing the view in the app does not change the widget.
- Each widget remembers its own view and tab, also after you resize it.
- Swiping never ticks a task or changes the timetable. Opening Adaptive only reads the plan.
- A list shows up to 30 rows. After a tick the widget is drawn again, so its list may go back to the top.

Sizes with tabs show the tab you chose. Smaller sizes always show today; on a day without tasks the ring says "of plan" and shows the whole plan.

Widget rows show the task and its phase. Add an optional phase column to your timetable. Scheduled times still control task order and reminders.

Tap a circle to tick a task without opening the app; its reminders stop too. The widget uses the theme you chose in the app: light, dark, or the same as the phone. It refreshes when something changes in the app, and about every 30 minutes otherwise, so a new day can appear a little after midnight.

## Local timetable adjustments

Confirm your study time on the Plan tab, even if you previously used the two-hour default. Until then, workload estimates are provisional and sessions stay in place.

- Mark unfinished study sessions as missed to try moving them from tomorrow onward, at the original time. Retry missed sessions from Plan if your availability changes.
- Enter a finalized external score. Below 50%, the app looks for an earlier review around halfway to the next test. Above 80%, it can extend the gap by half when another test follows. A final review on the eve of the exam stays in place.
- Moves keep 20% of daily study time free and avoid overlaps, exam days and days with unknown session durations. If no suitable slot exists, the original date stays in place. The app adjusts existing sessions and does not generate new test questions.
- Countdown uses the last scheduled test before the exam as the final review date.

## What the app tells you
For each exam, it compares the work left with the study time left:

| Work / time left | Message |
|---|---|
| up to 80% | none |
| above 80% | your plan is getting tight |
| 90% to 100% | time to redo your timetable |
| above 100% | the work no longer fits |

It also speaks up after two missed days in a row, a score below 50%, or a planned test with no score. An alert you close comes back only when the situation changes.

A topic is **Ready** when its last two test days were both above 80%. If you take several tests in one day, the lowest counts. A test needs at least 5 questions to count, except writing and typing.

Exams are dates, not tasks: they are left out of progress, streaks and full days, in the app and in the widget.

These limits are design choices, not proven formulas. They are in `src/planCheck.js`.

## Timetable file
CSV and Excel files work without internet. PDF files need internet to be read.

The best format has one row per task. The timetable prompt asks the AI for exactly this:

```csv
task_id,exam_id,subject_id,deadline,date,start_local,minutes,topic,skill,activity
T1,RBI,REASONING,2027-01-18,2027-01-05,19:00,45,Puzzles,General,study
T2,RBI,REASONING,2027-01-18,2027-01-08,19:00,20,Puzzles,Objective,test
T3,RBI,QUANT,2027-01-18,2027-01-09,19:00,45,Ratio,General,study
E1,RBI,,2027-01-18,2027-01-18,10:00,120,RBI Paper 1,Objective,exam
```

- `exam_id`: which exam the task is for
- `subject_id`: the subject inside that exam. It can be left out; progress then shows by exam only.
- `skill`: how it is tested. General, Objective, Grammar, Vocabulary, Comprehension, Reading, Writing or Typing
- `activity`: study, test or exam

Older files with a "Date" column and one column per task type also work. They have no minutes, so set them once on the Plan tab to get time warnings.

## Good to know
- Reminders arrive when the app is closed. The time check runs when you open it. If you stay away for two days, a reminder asks you back.
- iPhone allows 64 waiting reminders per app, so the app adds more each time you open it.
- AI questions and marks can be wrong. The prompts make the AI check its own work, but trust your book or teacher over it.

## For developers
```bash
npm install
npx expo start     # scan the QR code with Expo Go
npm run check      # lint, types and tests; or npm run lint, npm run typecheck, npm test
```
In Windows PowerShell, use `npx.cmd` if `npx` is blocked.

| Where | What |
|---|---|
| `App.js` | Main screen, Plan tab, saving |
| `src/Dashboard.js` | Progress, countdown and calendar |
| `src/Check.js` | Alerts, prompts, scores, timetable preview |
| `src/planCheck.js`, `src/planState.js` | Offline rules, and what goes into the prompts |
| `src/parse.js` | Reading files, building reminders |
| `src/scheduler.js` | Phone notifications |
| `src/views.js` | The three views: their order, swipes and links, shared by the app and the widget |
| `src/store.js` | Reading saved data safely: a failed read never counts as "nothing saved" |
| `src/widget/` | Home screen widget: `model.js` (numbers), `layout.js` (drawing), `state.js` (what it reads and saves), `index.js` (taps and updates). Icons: `node scripts/build-widget-icons.mjs` |
| `self-test/` | The prompts. After editing one, run `node scripts/build-prompts.mjs` |

**Builds.** A push to `app-v2` builds a test APK and AAB on GitHub and puts them in a draft release. Raise the version in `app.json` first if the last one is already published.
For a build that can update the installed app, use the project's Expo account: `npx eas-cli build -p android --profile preview`
