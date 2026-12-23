# README check

Following only what the repository says, from a fresh clone to a real trial, and noting every place where I had to guess. The list is the input for the README.

- Checked on: 23.12.2026, commit `5debcf0`
- How: Claude (AI agent) did the setup and the checks below in a clean Linux environment with Node 22.24.0 and npm 10.9.9.
- Real trial: **not run yet**. That environment had no API key and could not reach OpenRouter. See "Real trial" at the end.

## What worked without guessing

- `npm install`, `npm test` (52 tests pass) and `npm run typecheck` are listed in `CLAUDE.md` and work.
- Without a key, the run stops with `OPENROUTER_API_KEY is not set.` and writes nothing to `runs/`.
- Without a case file, the run prints the correct usage line.

## Where I had to guess

### Before the first run

1. **Where to start.** There is no README. The setup commands are in `CLAUDE.md`, and the run command is only in `SPEC.md`, section 2. The command list in `CLAUDE.md` does not include it.
2. **Which Node version.** The repository only says "Node.js", and `package.json` has no `engines` field. Results of the run command:

   | Node | Result |
   |---|---|
   | 20.18.0 | Fails: `.env: not found` (misleading, the real problem is the version) |
   | 22.12.0 | Fails: `Unknown file extension ".ts"` |
   | 22.18.0 | Works, up to the missing key |

3. **Where to get a key.** Nothing says to open an account at OpenRouter and create a key, or that a free key is enough for the default model.
4. **Where to put the key.** The documents name the `OPENROUTER_API_KEY` variable and say that `.env` is ignored by git. They do not say to create `.env` in the main folder, or show the line to write in it. There is no `.env.example`.
5. **Whether a changed `package-lock.json` is my mistake.** With npm 10.9.9, `npm install` removed the `libc` lines from the file, so git showed a change I did not make. `npm ci` installs the same packages and leaves the file alone.

### During the run

6. **How long to wait.** The program prints one line and then nothing until it ends. From the times in `runs/2026-12-22T10-44-43/budget.json`, that run took at least about 7.5 minutes. A reader could think it is stuck.
7. **How many runs fit in a day.** `SPEC.md` gives the limit (50 free requests per day) and the minimum (7 per run). With both kinds of retry in the code, one run can reach 28 requests, so a bad day may allow only one run.

### After the run

8. **What to open first.** Nothing outside `SPEC.md` explains the 3 files in the run folder, or points to the saved example in `runs/`.
9. **What a `-stopped` folder is.** A run that fails part way leaves a folder ending in `-stopped`, with a budget and a log but no protocol. No document mentions it.
10. **Whether to commit my run.** `runs/` is not ignored by git, and no document says which runs to keep.
11. **How to use the reversed speaking order.** `SPEC.md` says a run can use it. The code supports it, but the command has no option for it.

## Suggested for the README

- Requirements: Node 22.18 or later, and a free OpenRouter key.
- Setup: clone, `npm ci`, `npm test`, then create `.env` with `OPENROUTER_API_KEY=your-key`.
- Run: the command, the expected waiting time, and the daily limit.
- Output: what each of the 3 files is, what `-stopped` means, and a link to the example run.

Outside the README: add `"engines": { "node": ">=22.18" }` to `package.json`, and add a `.env.example`.

## Real trial

To fill in after running `npm run tribunal -- cases/TRB-JS-001.md` with a key:

- Computer and Node version:
- Finished or stopped (copy the error if there was one):
- Time it took:
- Run folder:
- Anything else I had to guess:
