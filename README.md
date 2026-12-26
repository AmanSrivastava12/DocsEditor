# Ajaia Docs

A lightweight shared document editor: create and format documents, import files, and share with view or edit access.

- [Architecture note](docs/ARCHITECTURE.md)
- [AI workflow note](docs/AI_WORKFLOW.md)
- [Submission contents](SUBMISSION.md)

## Run it locally

You need Node.js 20.9 or later. There is no database to install and nothing to configure.

```bash
npm install
npm run dev
```

Open http://localhost:3000 and choose a demo account.

Data is stored in `.data/` by an embedded Postgres. To start over, stop the server and delete that folder. Run only one server at a time against it.

## Demo accounts

There are no passwords. Choose an account on the sign-in page.

| Account | Email | Starts with |
| --- | --- | --- |
| Alice Chen | alice@example.com | Owns "Q1 launch plan" |
| Bob Martinez | bob@example.com | Can edit "Q1 launch plan"; owns a private document |
| Carol Osei | carol@example.com | Can only view "Q1 launch plan" |

To use two accounts at once, open the second in a private window. Tabs in one window share a session.

## Features

- **Documents:** create, rename, edit, delete and reopen. Edits save automatically.
- **Formatting:** headings, bold, italic, underline, strikethrough, bulleted and numbered lists, quotes, undo and redo.
- **Import:** turn a file into a new document with the Import button or by dropping it on the document list.
- **Sharing:** the owner grants "Can edit" or "View only" access by email, and can change or remove it later. Owned and shared documents are listed separately.
- **Simultaneous edits:** if someone else saved first, you choose which version to keep. Nothing is overwritten silently.

### Supported imports

`.txt`, `.md` and `.docx`, up to 2 MB. Images are not imported. Table text is kept as plain paragraphs. Files are converted, and the original is not stored.

## Tests

```bash
npm test             # access rules, saving, import conversion, autosave
npm run typecheck

npx playwright install chromium
npm run build
npm run test:e2e     # full browser flows with several users
```

To use an installed browser for the end-to-end tests, skip the Playwright install and set `PW_CHANNEL` to `chrome` or `msedge`.

## Deploy to Vercel

1. Import this repository in Vercel. The default settings work.
2. In the project's Storage tab, add a Neon Postgres database. This sets `DATABASE_URL`.
3. Add a `SESSION_SECRET` environment variable containing a long random string. [.env.example](.env.example) has a command to generate one.
4. Redeploy. The first request creates the tables and demo data.

Any host that runs Node.js works with the same two variables.
