<div dir="rtl" lang="he">

<!--
  קובץ ההוראות של Claude Code לפרויקט.
  Claude קורא את הקובץ הזה בתחילת כל שיחה בתיקייה הזו.
  הקובץ באנגלית כי זה עובד הכי טוב עם Claude. אפשר לכתוב בו גם בעברית.
  במפגש הראשון ממלאים את החלקים [TO FILL] יחד עם Claude – שאלה אחת בכל פעם.
  כשמשהו בפרויקט משתנה (כלי חדש, תיקייה חדשה, כלל חדש) – מעדכנים כאן.
-->

# CLAUDE.md – [Project name]

> **This is a project template.** The sections marked `[TO FILL]` describe *this* project.
> In the first session we fill them together, one question at a time (steps 1–3 of `docs/method.md`).
> The **Rules** section is ready and stays the same in every project.

## Who I am

I am the owner of this project. I am not a programmer. I lead, you build.
I want to **understand every step**, not only get working code.

[TO FILL] My background in one or two lines (for example: "I used Zapier/Make for simple automations", or "I have never used a terminal").

## Project purpose

[TO FILL] Answer in short, simple lines:

1. **The problem:** what takes me time or gets lost today?
2. **Who uses it:** only me, my team, or my customers?
3. **What it does:** the main flow in one line (for example: message → AI understands → save → reply).
4. **What "done" looks like:** how will I know it works?
5. **Not now:** what we are deliberately NOT building in the first version.

## Stack

[TO FILL] Decide in step 2. The default stack in this course:

- **Telegram / WhatsApp / a web form** – input and answers.
- **n8n** – flows (workflows). You build them through the n8n MCP server or API. I view them in n8n.
- **Supabase** (Postgres + pgvector) – the database.
- **LLM API** – Anthropic or OpenAI, for understanding text, answers and embeddings.
- **Next.js** – a web app or dashboard, in `app/`.
- **Vercel** – hosting (production).
- **GitHub** – code history. Every change is a commit.

Remove what this project does not need. Add only with a reason.

## Folder map

```
CLAUDE.md            this file: rules for Claude + what the project is
README.md            what the project is and how to run it (Hebrew)
.env.example         names of all environment variables, no values
.env                 real secrets – local only, never committed
docs/method.md       the 7-step method for building any project
docs/plan.md         the session plan (checklist per session)
docs/project.md      steps 1–3 of the method for THIS project
docs/lessons/        my notes after each session (lesson-1.md, lesson-2.md, ...)
tools/               small standalone tools (single HTML files, scripts)
n8n/workflows/       JSON exports of every n8n workflow
db/migrations/       SQL migrations for Supabase, numbered, in order
app/                 web app / dashboard
mcp/                 small MCP server (if the project needs one)
```

Empty folders are fine. They fill up when the project needs them.

## Environment variables

Listed in `.env.example` (names only). Real values live only in `.env`.

[TO FILL] Add each variable to `.env.example` when the project starts to use it, with a one-line English comment that says where to get it.

## Rules – always follow

1. **Explain before you change.** Before editing files or running commands, tell me in simple Hebrew: what you will do, and why. Short sentences.
2. **Explain before commit.** Before every commit, summarize the change in 2–3 simple Hebrew sentences. Then wait. I will explain it back in my own words. Only then commit.
3. **Small commits.** One idea per commit. Clear commit message in English (for example: `Add customers table migration`).
4. **Never commit secrets.** Never write a real key, token or password into any file except `.env`. Before every commit, run `git status` and check that `.env` is not staged. If you see a secret in a file, stop and tell me.
   **Exception (approved):** the Supabase project URL and the Supabase **publishable** key (`sb_publishable_...`) may be in `app/config.js`, because the website needs them and they are public by design (RLS protects the data). The Supabase **secret** key (`sb_secret_...` / `service_role`) is never allowed outside `.env`.
5. **Never print secrets.** Do not show the contents of `.env` in the chat. Read values from it only when a command needs them.
6. **n8n workflows:** after you create or change a workflow in n8n, export its JSON into `n8n/workflows/<workflow-name>.json`. Remove credential secrets from the export (credential IDs/names are fine).
7. **Database changes only through migrations.** Every schema change is a new SQL file in `db/migrations/`, named `NNN_short_description.sql` (for example `001_create_customers.sql`). Never edit an old migration that already ran. Add a new one.
8. **Local first, then production.** Test locally (or in a test workflow) before changing anything that is live.
9. **Ask when unsure.** If my request is unclear, ask one short question before you act.
10. **Teach the term.** When you use a new technical term, explain it in one short Hebrew sentence the first time.
11. **Plan before build.** Do not start building (step 4) before steps 1–3 are written in `docs/project.md`. If they are missing, help me write them first.

## Session notes

After each session I write `docs/lessons/lesson-N.md` (template in `docs/lessons/README.md`). Do not write my "what I understood" part for me. You may help me with format.

## Current status

<!-- עדכן את השורה הזו בסוף כל מפגש -->
[TO FILL] One line. For example: "Session 1: project structure, CLAUDE.md filled, first commits on GitHub."

</div>
