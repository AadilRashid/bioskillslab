# BioSkills Lab

Free course site by Aadil Rashid Bhat, PhD, live at https://bioskillslab.dev. It is a static single-page app (HTML, CSS and JavaScript, no build step) plus a small PHP/MariaDB backend in `api/` for accounts, exams, certificates, comments and the mailing list.

Courses: Bioinformatics Data Skills, Statistics for Biology, and AI/ML for Genomics.

## Folder map

| Path | What it holds |
|---|---|
| `index.html` | App shell. Loads the scripts and styles; `js/app.js` injects lessons into `#content`. |
| `chapters/` | Lesson pages (HTML fragments): `ch1-14.html`, `project1-4.html`, `exam.html`. |
| `chapters/stats/` | Statistics for Biology: `stat1-15.html`, `statproject.html`, `statexam.html`. |
| `chapters/aiml/` | AI/ML for Genomics: `aiml1-15.html`, `aiml-project.html`. |
| `notebooks/` | Jupyter notebooks (`*.ipynb`) linked from the lessons. |
| `js/app.js` | Router, tabs, exams, certificates, page rendering. |
| `js/quiz.js`, `js/terminal.js`, `js/forum.js` | Quiz grading, simulated terminal, discussion board. |
| `js/data.js`, `js/pages.js` | Site data and static pages. |
| `css/` | Stylesheets. |
| `img/` | Images and the social card. |
| `api/` | PHP endpoints, `schema.sql`, `config.example.php`. |
| `tools/smoke.mjs` | Browser smoke test (see below). |
| `thankyou.html`, `robots.txt`, `sitemap.xml`, `LICENSE` | Standalone pages and site metadata. |

## Run locally

From the website folder:

```
python -m http.server 8000
```

Open http://localhost:8000/. Lessons, quizzes, the terminal and the theme work with no backend. Anything under `/api/` (login, exams, comments) needs PHP and MariaDB, so those requests fail on this server. That is expected.

## Deploy

1. Upload the site folder to the web root of a PHP host (PHP 8 with `pdo_mysql` and `mbstring`).
2. Create the database tables: import `api/schema.sql` once.
3. Copy `api/config.example.php` to `api/config.php` on the server and fill in the real values. `api/config.php` is git-ignored: never commit it.
4. Re-upload the `api/*.php` files whenever they change. The exam answer keys live in `api/submit_exam.php`, not in the browser.

## `api/config.php` constants

| Constant | Used by | Notes |
|---|---|---|
| `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS` | `getDB()` | MariaDB connection. |
| `ADMIN_PASSWORD` | `api/admin.php` | Required. If it is missing or empty, the admin page answers HTTP 503 and stays off. Use a long random value. |
| `SMTP_PASSWORD` | `api/subscribe.php` | Password of the mailbox that sends the welcome email. Optional: without it, sign-ups still save but the email will not send. |

`config.php` must also define `getDB()`, which returns a PDO connection. `config.example.php` shows the full file.

## Smoke test

`tools/smoke.mjs` starts its own `python -m http.server`, opens every page from `index.html` in Edge through Playwright, and checks routing, theme, quizzes and the 390x844 mobile menu. It exits with code 1 on any failure.

```
node tools/smoke.mjs
```

It needs `playwright-core` (installed next to the script or at the fallback path named at the top of the file) and Microsoft Edge at the path set in the script. Run it from the website folder.

## Certificate recovery

Learners can recover a certificate using its ID: open **Verify Certificate**, enter the ID, then select **Open certificate** on a valid result. From the certificate page, choose **Download PDF** and save it as a PDF in the browser's print dialog. This works without signing in.

## Content rule: date-stamp model claims

AI and genomics tooling changes fast. Any statement about a specific model, version, benchmark, price or API must carry a date ("As of November 2026, ...") and must be checked against a primary source (official documentation, the project repository or the paper). If you cannot verify a claim, hedge it ("check the current documentation") or leave it out. Label code that has not been run against the official docs as illustrative pseudocode.

## Contact

contact@bioskillslab.dev
