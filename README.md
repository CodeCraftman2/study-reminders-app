# Study Reminders (phone app)

Upload a study plan (PDF, CSV or Excel). The app finds each day's tasks, schedules phone notifications for them,
and tracks your progress. Your phone delivers the notifications even when the app is closed.

## Install the app (Android)
Download the APK from the Expo build page, open it on your phone and install it.
Android may ask you to allow "Install unknown apps" for your browser. No PC or Expo Go is needed after that.

## Run it from this folder (for changes)
1. `npm install` (first time only)
2. `npx.cmd expo start`. Use `npx.cmd` in Windows PowerShell; plain `npx` may be blocked by its script policy.
3. Scan the QR code with Expo Go on your phone (same Wi-Fi as the PC).

## Build a new APK
`npx.cmd eas-cli build -p android --profile preview`
This needs the Expo account the project is linked to (see `owner` in `app.json`). Use this one to update an installed app.

Every push to `app-v2` also builds a **test** APK and AAB on GitHub and puts them in a draft release. They use a test key,
so they cannot update an installed app or go on the Play Store.

## Plan, test, redo
An outside AI does the thinking; the app only checks and reminds, on the phone, with no AI or internet.
1. **Make a timetable:** Plan tab, "Make one with any AI". Copy the prompt into ChatGPT, Gemini, Claude or another AI, then upload the CSV it gives you.
2. **Study and tick.** If a task is past its date and not ticked, the app asks whether you did it.
3. **Test yourself:** open "View more" on a test alert, copy the prompt, take the test in the AI chat, then add your score. The prompts are in [`self-test/`](self-test/README.md).
4. **Redo the timetable** when the app says so. "View more" gives a prompt that already lists what is finished, missed and still planned.

The app compares the work left with your study time before each exam:

| Work / time left | What the app says |
|---|---|
| up to 80% | nothing |
| above 80% | a light warning |
| 90% and above | time to redo your timetable |
| above 100% | the work no longer fits |

It also speaks up after two missed days in a row, a score below 50%, or a test with no score. A closed alert comes back only when the situation changes.
A topic is "Ready" when its last two test days were both above 80%. If you take several tests in one day, the lowest counts.
A test needs at least 5 questions to count (writing and typing need no question count). These limits are design choices, not proven formulas; they are in `src/planCheck.js`.

The check runs when the app is open. If you do not open it for two days, a reminder asks you to.
PDF files need internet to be read. CSV and Excel files do not.

## What it does
- Reads any file with a "Date" column (or lines that start with a date), plus one column per task type.
- Default time per task type, editable per task; morning overview; heads-up 5–60 min before each task.
- Tick tasks as done: finished tasks stop sending reminders. The Progress tab shows a gauge, streak,
  calendar, exam countdown and per-subject / per-phase progress.
- Auto / Light / Dark theme. Design: dark-green glow, lime accent, Inter type, Lucide line icons.
- iPhone allows only 64 pending notifications per app, so the app schedules the next batch and refills it whenever you open it.

## Files
- `App.js`: main screen (Plan tab, top bar, bottom bar, time picker)
- `src/Dashboard.js`: Progress tab
- `src/parse.js`: reading Excel / CSV / PDF tables, building reminders, progress maths
- `src/scheduler.js`: phone notifications
- `src/theme.js`, `src/Glass.js`, `src/Icons.js`: colours, fonts, surfaces, icons
- `src/planCheck.js`, `src/planState.js`: the offline checks, and what goes into the prompts
- `src/Check.js`: alerts, prompts, scores and the timetable preview
- `src/prompts.js`: made from `self-test/*.md` by `node scripts/build-prompts.mjs`
- `test/check.test.mjs`: `npm test`
