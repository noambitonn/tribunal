# README check

Following only what the repository says, from a fresh clone to a real trial, and noting every place where I had to guess. The list is the input for the README.

- Checked on: 23.12.2026, commit `5debcf0`
- How: Claude (AI agent) did the setup and the checks below in a clean Linux environment with Node 22.24.0 and npm 10.9.9. Eyal ran the real trial on his Windows 10 computer, with Claude's instructions.
- Real trial: run once, and it **stopped on Judge B** without a protocol. See "Real trial" at the end.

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

6. **How long to wait.** The program prints one line and then nothing until it ends. From the times in `runs/2026-12-22T10-44-43/budget.json`, that run took at least about 7.5 minutes. The run of 23.12 took about 12. A reader could think it is stuck.
7. **How many runs fit in a day.** `SPEC.md` gives the limit (50 free requests per day) and the minimum (7 per run). With both kinds of retry in the code, one run can reach 28 requests, so a bad day may allow only one run.

### After the run

8. **What to open first.** Nothing outside `SPEC.md` explains the 3 files in the run folder, or points to the saved example in `runs/`.
9. **What a `-stopped` folder is.** A run that fails part way leaves a folder ending in `-stopped`, with a budget and a log but no protocol. No document mentions it. This happened in the real trial.
10. **Whether to commit my run.** `runs/` is not ignored by git, and no document says which runs to keep.
11. **How to use the reversed speaking order.** `SPEC.md` says a run can use it. The code supports it, but the command has no option for it.
12. **What to install on a new Windows computer.** Neither Node nor Git was there. Node is required. Git is not needed just to run: the ZIP file from GitHub was enough.

## Suggested for the README

- Requirements: Node 22.18 or later, and a free OpenRouter key.
- Setup: clone, `npm ci`, `npm test`, then create `.env` with `OPENROUTER_API_KEY=your-key`.
- Run: the command, the expected waiting time (8 to 12 minutes in the runs so far), and the daily limit.
- Output: what each of the 3 files is, what `-stopped` means, and a link to the example run.

Outside the README: add `"engines": { "node": ">=22.18" }` to `package.json`, and add a `.env.example`.

## Real trial

- Computer: Windows 10, with Node installed that day (npm 11.21.3). The code was the ZIP file of the `readme-check` branch, and the key was set with `set OPENROUTER_API_KEY=...` instead of a `.env` file.
- Model: `nvidia/nemotron-3.5-lightning:free`, normal speaking order.
- Result: **stopped**. Judge B answered in the wrong format twice, so there is no `protocol.md`.
- Time: about 12 minutes, 9 answers, 0 USD.
- Run folder: `runs/2026-12-23T16-30-36-stopped`. It is on Eyal's computer and not in the repository yet (see guess 10).

### Why it stopped

1. Judge B's first answer had the right headings but only one reason, so it was rejected.
2. The second answer had two reasons, but the headings came without `## ` (`Verdict` instead of `## Verdict`). The check found no headings and stopped the run.

The check did what `SPEC.md` asks: a wrong answer never reaches the protocol. Two things could be better:

- The reminder names only what was wrong in the first answer, and then says "the required format". It could also repeat that every heading starts with `## `.
- The error ends with `Found: none.`, which does not tell the reader that only the `## ` was missing.

### For the speaking order check

The verdicts of Judge A and Judge C passed the format check, and they are in `prompts.log.json`. In the run of 22.12, Judge C answered `JUSTIFIED`. In this run, with the same model and the same normal order, it answered `NOT JUSTIFIED`. The advocates wrote new arguments in each run, so this does not show the cause. It does show that a changed verdict alone does not prove an effect of the speaking order.
