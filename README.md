# EISA Ready — Software Developer learning platform

An interactive exam-prep platform for the **Occupational Certificate: Software Developer (SAQA 118707, NQF 5)** EISA.
Built from your 27 PDFs (12 knowledge modules + the EISA written & practical exemplars).

* **12 modules · 80 lessons · ~970 interactive steps · ~1 000 exam-style questions**
* **130+ live coding labs** — HTML/CSS/JS with live preview, JavaScript with tests, **real SQLite in the browser** (watch rows change), an Excel-style spreadsheet with a formula engine, a Git terminal, unit-test writing (graded by catching bugs), trace tables, debugging, UML diagram labelling
* **131 games** (match-up, memory, sort, order, blitz, bug hunt, scramble, fill-the-gaps) + 21 visual explainers (CPU cycle, binary, sorting, Big-O, joins, flexbox …)
* Modules unlock **only when passed**: lessons → theory test (70 %) → practical test (75 %)
* **Final EISA exam** (unlocks after every module): Written paper (≈100 marks, 90 min, pass 70 %) drawn from **all 12 modules** + Practical paper (100 marks, 120 min, pass 80 %) in the real EISA format, on a fresh scenario, **no hints or per-check feedback**
* **Admin dashboard**: progress, scores, time spent, weak topics heat-map, every answer the learner wrote, mark overrides, 14-day plan tracking
* Blue / purple / green / pink theme, dark + light, phone-friendly

---

## 1 · Run it (Windows)

Needs **Node.js 18+** (you already have it). Double-click **`start.bat`**, or:

```bash
node server.js
```

Open <http://localhost:3000>.

## 2 · Create the logins (you do this manually)

```bash
node scripts/add-user.js <username> "<Full Name>" <password> [admin|learner]
```

```bash
node scripts/add-user.js qhawe "Qhawe Moyo" ChooseAStrongPassword admin
node scripts/add-user.js friend "Friend's Name" AnotherPassword learner
```

Other helpers: `node scripts/list-users.js`, `node scripts/reset-password.js <user> <newPassword>`.
Signed in as an admin you can also add/disable users and reset passwords from **Admin → Logins**.
Passwords are stored as salted **scrypt** hashes; login attempts are rate-limited; code that learners run is sandboxed.

## 3 · How the learner moves through the course

1. **Lessons** — short steps: read → spot-check → game → live lab. Spot checks must be answered correctly to continue.
2. **Theory assessment** — timed, random questions from a large bank (different every attempt), MCQ + true/false + written answers marked against a rubric. Unlimited retakes.
3. **Practical assessment** — hands-on tasks (SQL, web build, JavaScript, spreadsheets, UML, Git …) with partial credit.
4. Pass both → next module unlocks. After KM-12 the **Final Exam** opens.

**Pass marks** (edit in `content/config.js`): theory 70 % · practical 75 % · final written 70 % · final practical 80 % (as in the real EISA).

## 4 · Two-week plan

`#/plan` in the app shows a day-by-day plan (≈5 h/day) and flags which modules are *behind schedule* — the admin dashboard shows the same.

| Day | Focus |
|---|---|
| 1–2 | KM-01 Computers & systems |
| 3 | KM-02 Office/spreadsheets · KM-03 start |
| 4 | KM-03 Data & **POPIA** · KM-04 Maths |
| 5 | KM-05 Computing theory · KM-06 start |
| 6–7 | **KM-06 HTML5 / CSS / JavaScript / OOP** |
| 8 | KM-07 UML (15 diagram types) |
| 9 | **KM-08 Databases & SQL** |
| 10–11 | **KM-09 SDLC, requirements, testing, Git, algorithms, security, ML** |
| 12 | KM-10 Governance/ethics · KM-11 4IR & communication · KM-12 Design thinking |
| 13 | Weak-spot revision + **Final Written** |
| 14 | **Final Practical** + re-sits + rest |

## 5 · Getting your friend onto it

* **Same Wi-Fi** — the server listens on all interfaces. Find your PC's IP with `ipconfig`, then your friend opens `http://<your-ip>:3000`. (Allow Node through Windows Firewall when asked.) Your PC must stay on.
* **Anywhere, quick** — a tunnel such as `cloudflared tunnel --url http://localhost:3000` gives a temporary public https link.
* **Always on** — deploy to Render / Railway / Fly.io (Node service, start command `node server.js`). Mount a **persistent disk** and set `DATA_DIR` to it — all logins and progress live in `DATA_DIR` (default `./data`). Use HTTPS (the platforms provide it); session cookies become `Secure` automatically behind it.

**Back up the `data/` folder** (users.json + progress.json) now and then. Environment variables: `PORT`, `HOST`, `DATA_DIR`.

## 6 · Where the content comes from

| Module | Source in `/Material` |
|---|---|
| KM-01, 02, 04, 05, 06, 07 | MCQ papers (imported with verified answer keys) + workbooks + KM-06 slide deck |
| KM-08, 09, 10, 11 | Summative MCQ papers (imported) |
| KM-03, 12 | Assessment criteria (IAC) in the summative papers → own questions |
| Final papers | EISA written & practical exemplars (same structure, new scenarios) |

~480 questions were imported from your papers. The PDFs have **no memo**, so I worked out each answer; 16 questions that were ambiguous or garbled were **skipped rather than guessed** (listed by `node tools/import-mcq.js`). Everything else (lessons, ~500 further questions, labs, games, finals) is original.

## 7 · Editing / extending (no build step)

* Lessons, banks and practicals: `content/modules/kmNN.js` (helpers in `content/helpers.js`).
* Imported banks: `content/banks/kmNN.json`. Final practical: `content/final.js`. Plan: `content/plan.js`.
* After editing run **`node tools/validate-content.js`** — it checks every question and **proves every lab/practical solution passes its own tests** (SQL on real SQLite, JS tests, spreadsheet formulas, unit tests must kill every buggy variant).
* Restart the server (or Admin API `POST /api/admin/reload-content`) to load changes.

Other tools: `node tools/api-test.js <learner> <pw> <admin> <pw>` (full end-to-end run against a running server), `SELFTEST=1 node server.js` then open `/__selftest/` (verifies all web-lab solutions in a real browser).

## 8 · Honest notes

* **Written answers** are marked by keyword rubric (each marking point lists acceptable terms). It is strict-but-fair practice marking, not a human marker — the **admin can override any mark** in the learner’s attempt view.
* **Practical labs** are scored in the learner’s browser (tests/queries run there) and sent to the server, which caps marks per task. The platform is for a friend studying, not a high-stakes proctored exam.
* The real EISA is Word-based with screenshots; here the same skills are practised in-browser. Language used for programming labs: **JavaScript** (allowed by the exam: “chosen programming language”).
* No data leaves your machine/host: no external services, no analytics.
