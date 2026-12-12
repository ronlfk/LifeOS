# LifeOS — Personal Life Management & Growth Dashboard

A premium, dark-first personal operating system: goals, daily execution, habits,
personal development and income analytics in one private workspace.

Every number and every chart is derived from **your own Firestore documents**.
There is no mock data anywhere in the app.

---

## Stack

| Concern | Choice |
| --- | --- |
| App | React 18 + TypeScript + Vite 6 |
| Styling | Tailwind CSS v4 (CSS-first tokens, dark/light themes) |
| Charts | Recharts |
| Icons | lucide-react |
| Dates | date-fns |
| Auth | Firebase Authentication (email/password + Google) |
| Database | Cloud Firestore with real-time listeners |

---

## 1. Install

```bash
npm install
```

## 2. Firebase configuration (required)

The app reads its Firebase config from Vite environment variables, so nothing is
hardcoded in source. Until they are present, the app boots into a **setup screen**
that walks through these same steps.

1. **Create a project** at https://console.firebase.google.com/.
2. **Register a Web app**: *Project settings → Your apps → Web*. Firebase shows a
   config object with the six values below.
3. **Enable sign-in**: *Authentication → Sign-in method* → enable
   **Email/Password**. Under *Settings → Authorised domains*, make sure `localhost`
   is listed (it is by default) plus any domain you deploy to.
4. **Create Cloud Firestore**: *Build → Firestore Database → Create database*
   (production mode is fine — the rules below lock it down correctly).
5. **Create `.env.local`** in the project root:

```bash
cp .env.example .env.local
```

```ini
VITE_FIREBASE_API_KEY=AIza...
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=000000000000
VITE_FIREBASE_APP_ID=1:000000000000:web:abcdef123456
VITE_OWNER_EMAIL=you@example.com
```

Restart the dev server after editing `.env.local`.

> A Firebase **web** config is public by design — it identifies the project, it does
> not grant access. The real protection is the security rules in step 3 below.
> Never put a service-account key, an admin SDK credential or any private key in
> this frontend.

## How signing in works

LifeOS is a **single-user dashboard**. The lock screen asks for a password and
nothing else — there is no email field, no registration form and no Google button.

`VITE_OWNER_EMAIL` is the Firebase Authentication identifier that password belongs
to. The app signs in with that address behind the scenes, so the password is still
checked by Firebase on its servers, never by code running in the browser. Getting
the password wrong fails exactly the way it would on any login form, with
Firebase's own rate limiting in front of it.

* **First run** — the account does not exist yet. Press *First time here?*, choose
  a password, and the account is created and you are taken straight in.
* **Every run after** — type the password and press Enter.
* **Forgot it** — *Forgot your password?* sends a reset link to `VITE_OWNER_EMAIL`,
  so point it at a mailbox you can actually open.

Two consequences worth knowing:

* Anyone with the URL and the password is you. The password is the entire gate, so
  make it long. Firestore's rules still scope every document to the signed-in uid.
* The address in `VITE_OWNER_EMAIL` ships inside the JavaScript bundle, like every
  Vite `VITE_*` variable. That is fine — it is an identifier, not a secret — but do
  not put anything there you would not publish.

## 3. Deploy the security rules (required)

`firestore.rules` scopes every document to its owner: a signed-in user can only
read and write documents under `users/{their uid}`, and everything else is denied.

Either paste the file's contents into *Firestore → Rules* in the console, or:

```bash
npm install -g firebase-tools
firebase login
firebase deploy --only firestore:rules
```

(If you use the CLI, add `firestore.rules` to a `firebase.json` with
`{"firestore": {"rules": "firestore.rules"}}`.)

## 4. Run

```bash
npm run dev        # http://localhost:5173
npm run build      # typecheck + production build into dist/
npm run preview    # serve the production build
npm run typecheck  # tsc --noEmit
```

---

## Firestore data model

```
users/{userId}                       profile, currency, theme, notification prefs
users/{userId}/goals/{goalId}        title, category, priority, target/current, history[]
users/{userId}/tasks/{taskId}        dueDate, dueTime, priority, repeat, goalId
users/{userId}/habits/{habitId}      name, colour, targetPerWeek, archived
users/{userId}/habitLogs/{logId}     id = `${habitId}_${yyyy-MM-dd}` (idempotent check-ins)
users/{userId}/transactions/{txId}   income | expense, amount, currency, source, date
users/{userId}/achievements/{key}    id = achievement key, unlockedAt
users/{userId}/milestones/{id}       personal-development milestones
users/{userId}/dailyStats/{yyyy-MM-dd}  daily snapshot used by the history charts
```

All reads use `onSnapshot`, so a change on one device appears on every other open
session immediately. Data survives refresh, logout and signing in elsewhere.

### How the numbers are computed

* **Daily productivity score** — 65% task completion rate + 35% habit completion
  rate for that day (whichever exists).
* **Current streak** — consecutive days ending today (or yesterday, if today is
  still in progress) with a score of 50 or more.
* **Weekly score** — the same formula applied across the current week.
* **Personal performance score** (Analytics) — 35% task execution, 25% habit
  consistency, 25% goal progress, 15% streak, over the last 30 days.
* **Development progress** — 40% average goal progress, 30% 30-day habit
  consistency, 20% weekly score, 10% milestones reached.
* **Achievements** — recalculated from live signals on every data change; newly
  earned badges are written to Firestore with the date they were earned.

---

## Project layout

```
src/
  components/
    charts/      Recharts wrappers (area, bar, line, donut) + themed tooltip
    layout/      Sidebar, Topbar, AppLayout, route guards
    ui/          Button, Card, Field/Input/Select, Modal, Progress, StatCard...
  context/       AuthContext, DataContext (all listeners), ToastContext
  lib/           types, firebase init, analytics engine, achievements, utils
  pages/         Dashboard, Goals, Tasks, Habits, Finance, Analytics,
                 Achievements, Settings, auth/*, SetupRequired, NotFound
  services/      firestore.ts — every read/write in one place
firestore.rules  per-user security rules
```

## Features
* **Auth** — a password-only lock screen (see below), password reset, persistent
  sessions, protected routes, logout, account deletion (removes every document
  first).
  document first).
* **Dashboard** — daily completion ring, 8 live KPIs, daily productivity, weekly
  completion, monthly income, cumulative growth, goals by category, today's plan
  with inline completion, habit check-ins, closest deadlines.
* **Goals** — full CRUD, 8 categories, priorities, target date and countdown,
  measurable target/current/unit, success criteria, progress updates with history,
  complete/archive/reopen, completion and distribution charts.
* **Tasks** — CRUD, priorities, time, categories with suggestions, daily/weekly/
  monthly repeats (completing one schedules the next), linking to goals, Today /
  Upcoming / Overdue / Done views, month calendar with per-day load and a day
  drawer.
* **Habits** — CRUD, colours, weekly targets, today's check-in, back-fill any of
  the last 14 days, current/longest streak, 30-day consistency, 12-week chart,
  archive, plus development milestones.
* **Finance** — income and expense CRUD, multiple sources, ILS/USD/EUR,
  daily/weekly/monthly/yearly chart ranges, income vs expenses, income by source,
  cumulative growth, net margin, best-performing source, financial-goal progress,
  filterable transaction table, CSV export.
* **Analytics** — personal performance score, productivity trends, weekly and
  monthly performance, income growth rate, and a month-vs-month comparison table.
* **Achievements** — 20 badges in four tiers, unlocked from real activity, with
  progress bars on the locked ones.
* **Settings** — profile and picture, currency, dark/light theme, notification
  preferences, live document counts, JSON and CSV export, logout, account deletion.

## Deploying

```bash
npm run build
```

`dist/` is a static bundle — host it on Firebase Hosting, Vercel, Netlify or any
static host. Set the same `VITE_FIREBASE_*` variables in the host's build
environment, and add the production domain to Firebase's authorised domains.
