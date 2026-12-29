# Working with the coding agent

Tribunal is a shared project of Noam and Eyal. We divided the work by tasks, kept each other updated, and each of us worked on our own tasks. As the course teaches, we worked with an AI coding agent (Claude, in Claude Code) on the code and the documents. We made the decisions, checked the results and approved every change before it went to GitHub.

The model checks are in [`verification-log.md`](verification-log.md). This file records the decisions: what came up, what was chosen and why.

## How we work with the agent

1. The agent describes the next step, why it comes now, and what it will change.
2. Where there is a choice, it gives 2 or 3 options with a recommendation, and we decide.
3. It does the step, runs `npm test` and `npm run typecheck`, and commits.
4. We read and approve the result before anything is pushed.

## Decisions

### 15.12 and 18.12: framing and specification
- `FRAMING.md` and `SPEC.md` were written from the course case pack. Before the specification was kept, it was checked again against the case pack.
- The case pack allows the HBO series as evidence, so the specification allows it too, next to the charge sheet.
- Turn 1 is a command-line tool. A web page was left as an open question for the lecturer. Once the course page said that everything outside the case and the protocol is the student's own design, a command-line tool was enough.

### 21.12: model, prompts and the speaking order
- **Model.** The question came up whether a chat subscription (Claude, Gemini) could be used. It cannot: a program needs API access, which is billed apart from it. We chose a free model with a cost limit of 0 USD, so that no card was needed.
- **Prompts.** The charge sheet and the seven agent profiles were copied unchanged from the case pack into `cases/` and `prompts/`, and checked sentence by sentence against it.
- **Speaking order.** We asked whether a judge could be swayed by who spoke first or last. From that question came the alternating order, the line in the judge format that the order has no meaning, and the plan to rerun the judges in reversed order and compare each judge only with itself.
- **Small steps.** Each step was kept small. A judge is never forced to keep its verdict, only checked.

### 22.12: the first full run
- Why not a stronger model? We decided to get one complete run with the free model first, and to compare a stronger free model (Gemini, with its own free key) in turn 2.
- Two runs stopped on the format check. Each one led to a fix: a line in the format prompts, then saving stopped runs. The third run is kept as evidence.

### 23.12 and 24.12: the test on Windows and the speaking order check
- We set the project up from a fresh copy on a second computer, on Windows, the way a new user would, ran a real trial there, and listed 12 places where we had to guess (`docs/readme-check.md`). The pull request was reviewed and merged.
- In that run, Judge C changed its verdict with new arguments. So the order check reran the judges on the same arguments, once reversed and once in the same order.
- Judge C changed its verdict even with nothing changed. The plan for turn 2, to make the judges more reliable: set the model's temperature, measure Judge C over 3 runs before and after, then try Gemini.

### 25.12: README
- The README started as an outline that maps each of the 12 points to a section. The outline was agreed before the text was written.
- Which runs to keep in git: only runs that the verification log refers to, chosen from two options.

## What the agent got wrong
- It first called Judge A's line about Grey Worm "invented". It is more exact to say that the judge treated as real something that does not happen in the series: Grey Worm holds Jon prisoner, but does not execute him. The verification log uses the exact wording.
- Its first version of the protocol put each answer's headings at the same level as the agent's own heading. The protocol test caught it before any real run, and the headings now go two levels down.
- Its first version of the order test compared positions of names that also appear in the charge sheet, so the test failed for the wrong reason. It now looks for the argument tags.
