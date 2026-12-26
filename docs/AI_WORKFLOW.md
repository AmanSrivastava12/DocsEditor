# AI workflow note

## Tools used

Claude Code (Claude Opus 5.6), in VS Code. It read the brief, proposed the stack and scope, and wrote the application code, the tests and the first draft of these documents.

## Where it sped up the work

- **Scoping:** turning the brief into a list of requirements, risks and deliberate cuts.
- **Connected layers:** writing the schema, access rules, API and interface together, so they agree with each other.
- **Failure cases:** covering conflicts, outages, odd file encodings and damaged Word files, which are easy to skip under a time limit.
- **Tests:** browser tests that sign in as several users at once.

## What was changed or rejected

- **Parallel browser tests.** The first setup ran three workers, and tests timed out. Step timings showed that clicks which never reach the server were taking seconds, so the machine was overloaded and the app was not at fault. The fix was one worker, not longer timeouts.
- **A test database that persisted between runs.** Leftover documents made later runs fail. Each run now starts with an empty database.
- **Interface details.** Screenshots showed misaligned columns in the shared list, and the browser console showed a missing icon. Both were fixed.
- **Larger features.** Live co-editing, comments, version history and export were left out in favour of reliable saving and access control.

## How the result was verified

| Concern                 | Check                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------- |
| Access rules and saving | Tests run the real SQL against in-memory Postgres                                      |
| File import             | Tests with Markdown, Word and text files, including damaged, binary and oversized ones |
| Autosave                | Tests with a simulated clock for bursts of edits, outages and conflicts                |
| Whole product           | Browser tests against the production build with up to three users                      |
| Hosted database path    | API requests against a server speaking the Postgres network protocol                   |
| Appearance              | Screenshots reviewed at desktop and phone widths                                       |
| Types and dependencies  | TypeScript strict mode, and `npm audit` on runtime packages                            |

## My role

- **Direction:** I gave Claude Code the brief, had it break down the requirements and propose an approach, and approved that approach before any code was written.
- **Scope:** I kept the product minimal and limited to what the assessment asked for. Registration and password login would make sense in a real product, but the brief allows seeded accounts, and they let reviewers test sharing immediately.
- **Infrastructure:** I set up the GitHub repository, vercel deployment and the Neon database.
- **Manual testing:** I tested the app end to end by hand, including two users editing the same document at once.
- **Review:** I read through the code and checked that it matched the agreed design and the brief before submitting.

## Key issue: two people editing at once

**The problem.** Alice and Bob open the same document. Alice saves, then Bob saves from his older copy. With a simple save, Bob's version would replace Alice's and her work would disappear without warning.

**The solution.** Every document has a version number, and each save names the version it was based on. If the document has changed since, the server rejects the save. The editor keeps the unsaved text on screen, pauses autosave and offers two choices: "Keep mine" or "Load theirs".

**How it was checked.** Database tests cover outdated saves, autosave tests cover the pause and the overwrite, and a browser test runs both choices with two signed-in users. I also tried it by hand with two accounts.

**The tradeoff.** The choice applies to the whole document, and the two versions are not merged. Merging would need real-time collaboration, which was out of scope.
