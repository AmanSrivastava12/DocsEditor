# Submission

**Live app:** https://docs-editor-ajaia.vercel.app/
**Walkthrough video:** https://www.loom.com/share/7c69a19bbf144fa4b95eb40c0ebe7d79, https://www.loom.com/share/73fc415bd3d747438228d2c1825eb518

## Try it in two minutes

1. Sign in as **Alice Chen**. No password is needed.
2. Create a document, format some text, and reload the page.
3. Select **Share** and give `bob@example.com` edit access.
4. In a private window, sign in as **Bob Martinez**. The document is under "Shared with you".
5. Edit it in both windows without reloading to see how conflicts are handled.
6. From the document list, import a `.txt`, `.md` or `.docx` file.

**Carol Osei** (`carol@example.com`) starts with view-only access to "Q1 launch plan".

## What is included

| Item                       | Location               |
| -------------------------- | ---------------------- |
| Source code                | `src/`                 |
| Automated tests            | `tests/`, `e2e/`       |
| Setup and run instructions | `README.md`            |
| Architecture note          | `docs/ARCHITECTURE.md` |
| AI workflow note           | `docs/AI_WORKFLOW.md`  |
| Screenshots                | `docs/screenshots/`    |
| Walkthrough video link     | `VIDEO_URL.txt`        |

## Working

- Create, rename, edit, delete and reopen documents, with autosave
- Headings, bold, italic, underline, strikethrough, lists and quotes
- Import from `.txt`, `.md` and `.docx`
- Sharing with view or edit access, changing roles and removing access
- A choice of versions when two people edit at the same time

## Simplified or incomplete

- Sign-in is mocked with three demo accounts.
- Changes by other people appear after a reload, not live.
- Imports drop images and turn tables into plain paragraphs.

## Next 2-4 hours

1. Version history, building on the version number each save already has
2. A notice when someone else has updated the open document
3. Markdown export
4. Search in the document list
