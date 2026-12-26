# Architecture note

## Priorities

Three things make a shared editor trustworthy, so they got the most attention:

1. **Work is not lost.** Edits save automatically, failed saves are retried, and simultaneous edits never overwrite each other silently.
2. **Access rules hold.** They are enforced on the server for every read and write, not just hidden in the interface.
3. **Reviewers can run it immediately.** `npm install && npm run dev` is the whole setup.

## Structure

One Next.js application in TypeScript serves both the interface and the API.

| Layer | Location | Role |
| --- | --- | --- |
| Interface | `src/components`, `src/app` | Pages, TipTap editor, share dialog |
| Autosave | `src/lib/autosaver.ts` | Debouncing, retries and conflicts, independent of React |
| API | `src/app/api` | Checks input and session, then calls the document functions |
| Document rules | `src/lib/documents.ts` | All document queries and every access check |
| Import | `src/lib/import.ts` | Converts `.txt`, `.md` and `.docx` to HTML |
| Storage | `src/lib/db.ts`, `src/lib/schema.ts` | Postgres connection, tables and demo data |

There are three tables: `users`, `documents` and `document_shares`. A share row holds a role, either viewer or editor. The owner is a column on the document, so each document always has exactly one.

## Key decisions

**Postgres everywhere.** The deployed app uses hosted Postgres. Local development and tests use PGlite, which is Postgres compiled to run inside Node.js. The same SQL runs in both. A SQLite file would have been simpler, but serverless hosts do not keep local files.

**Conflict detection instead of live collaboration.** Each save names the version it was based on. If the document has moved on, the server refuses the save and the user picks a version. This prevents silent data loss at a small fraction of the cost of real-time syncing. The limit is that the choice covers the whole document; there is no merge.

**Content is stored as sanitized HTML.** Imports already produce HTML and the editor reads it directly. Because one user's content opens in another user's browser, every write passes through a single allowlist in `src/lib/content.ts`.

**No access looks like "not found".** Someone without access gets a 404, so they cannot learn that a document exists. Someone with view-only access who tries to edit gets a 403.

**Mocked sign-in.** Reviewers choose a demo account without a password. The session cookie is signed, so it cannot be altered to become another user. Replacing this with real authentication would mainly affect `src/lib/session.ts`.

## Deliberately left out

- **Live cursors and co-editing:** the largest cost, and not needed to show sharing.
- **Comments, version history and export:** useful, but each adds a new surface to finish properly.
- **Images and tables:** they need file storage and more editor interface.
- **Registration and email invitations:** sharing works only with existing accounts.

The one optional extra included is view and edit roles, because it makes the sharing model meaningful for little added code.

## Known limits

- An open document does not refresh when someone else changes it, or when your access changes. The server applies access changes on the next request.
- The document list loads everything at once, with no search or paging.
- Tables are created on startup. A longer-lived product would need versioned migrations.
- There is no rate limiting on the public demo.
