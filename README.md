# EISA Ready: Software Developer learning platform

An interactive exam-prep platform for the **Occupational Certificate: Software Developer (SAQA 118707, NQF 5)** EISA.
Built from the QCTO curriculum document, the external assessment specification and your study PDFs.

* **21 topics · 117 lessons · about 69 hours of lesson time**, named by subject (no module codes on screen)
* **Every official unit is mapped to a lesson** (264/264 knowledge topics, practical skills and work experience units), checked by `node tools/validate-content.js`
* Live labs (HTML/CSS/JS preview, JavaScript tests, real SQLite, spreadsheet, Git, unit tests, trace, debug, diagram labelling), games and visual explainers
* Topics unlock **only when passed**: lessons → theory test (70 %) → practical (75 %)
* **Final EISA exam**: Written paper from all topics (pass 70 %) and a 100-mark Practical paper weighted by the five official focus areas (15 / 25 / 35 / 20 / 5, pass 80 %)
* **Three practice final exams** (A, B, C), each with a written and a practical paper, open at any time from the Exams page. They unlock nothing and show worked solutions after submitting. Practical papers live in `content/exams.js`
* **Admin dashboard**: progress, scores, time spent, weak areas, every answer written, mark overrides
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

1. **Lessons**: short steps: read → spot-check → game → live lab.
2. **Theory test**: timed, random questions (different every attempt). Unlimited retakes.
3. **Practical**: hands-on tasks with partial credit.
4. Pass both → next topic unlocks. After topic 21 the **Final Exam** opens.

**Pass marks** (edit in `content/config.js`): theory 70 % · practical 75 % · final written 70 % · final practical 80 %.

## 4 · Seven-day plan (exam: 7 December 2026)

Nothing is left out, so the days are long: expect **10 to 12 hours a day**. Starting by 29 November leaves a spare day or two.

| Day | Topics |
|---|---|
| 1 | Hardware & OS · Networks, cloud & workplace tools · Maths |
| 2 | Programming · Object-oriented development · HTML, CSS, JavaScript |
| 3 | Advanced front-end · MVC server side · Databases & SQL |
| 4 | Advanced SQL · Spreadsheets, BI & automation · Data & POPIA |
| 5 | Python · Algorithms & data structures · Requirements & SDLC |
| 6 | UML · Testing, Git & security · AI & 4IR |
| 7 | Design thinking · Ethics, law & business · Communication · **both final papers** |

The plan's "Day 1" is the learner's first sign-in; set `startDate` in `content/config.js` to fix it.

## 5 · Getting your friend onto it

* **Same Wi-Fi**: the server listens on all interfaces. Find your PC's IP with `ipconfig`, then your friend opens `http://<your-ip>:3000`. (Allow Node through Windows Firewall when asked.) Your PC must stay on.
* **Anywhere, quick**: a tunnel such as `cloudflared tunnel --url http://localhost:3000` gives a temporary public https link.
* **Always on**: deploy to Render / Railway / Fly.io (Node service, start command `node server.js`). Mount a **persistent disk** and set `DATA_DIR` to it: all logins and progress live in `DATA_DIR` (default `./data`). Use HTTPS (the platforms provide it); session cookies become `Secure` automatically behind it.

**Back up the `data/` folder** (users.json + progress.json) now and then. Environment variables: `PORT`, `HOST`, `DATA_DIR`.

## 6 · Where the content comes from

* Scope: `Material/SoftwareDeveloper-CurriculumDocument.pdf` and the external assessment specification.
* `content/modules` and `content/banks`: lessons and questions built from your study PDFs and exemplars.
* `content/deep`: original lessons written for the curriculum areas those PDFs did not cover (server side, advanced SQL, Python, BI, algorithms and more).
* The PDFs have no memo, so answers were worked out; ambiguous questions were skipped.

## Sounds

The app uses built-in synth blips until you add recorded sounds. Download Interface Sounds, Digital Audio and Music Jingles from <https://kenney.nl/assets?category=audio> (check each page states CC0), unzip them into one folder, then run:

```bash
node scripts/import-sounds.js "C:\path\to\that\folder"
```

You can also drop `.ogg`, `.mp3` or `.wav` files straight into `public/audio/good`, `bad`, `click` or `win`. A random one plays each time.

## 7 · Editing / extending (no build step)

* Topics and their order: `content/concepts.js`. Lessons, questions and practicals: `content/modules/` and `content/deep/`.
* Curriculum unit list: `content/curriculum.json` (rebuild with `node tools/build-curriculum.js`). Final practical: `content/final.js`. Plan: `content/plan.js`.
* After editing run **`node tools/validate-content.js`**; it checks every question and **proves every lab/practical solution passes its own tests** (SQL on real SQLite, JS tests, spreadsheet formulas, unit tests must kill every buggy variant).
* Restart the server (or Admin API `POST /api/admin/reload-content`) to load changes.

Other tools: `node tools/api-test.js <learner> <pw> <admin> <pw>` (full end-to-end run against a running server), `SELFTEST=1 node server.js` then open `/__selftest/` (verifies all web-lab solutions in a real browser).

**Cloudflare Pages:** see [CLOUDFLARE.md](CLOUDFLARE.md).

## 8 · Honest notes

* "Mapped to a lesson" means each official unit has a lesson that teaches it. It is not a guarantee about what the examiners will ask or how deeply.
* **Python, C#/MVC, T-SQL procedures, Power BI, Power Platform and UiPath are taught but not run** in the browser (you read, trace, debug and write). Practise those in the real tools. SQL labs use SQLite.
* **Written answers** are marked by keyword rubric. The admin can override any mark.
* **Practical labs** are scored in the learner's browser and capped by the server. This is a study tool, not a proctored exam.
* The platform itself sends no data to outside services.
