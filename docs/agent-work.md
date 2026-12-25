# Working with the coding agent

How this project was built with an AI coding agent (Claude, in Claude Code). Noam directed the work: she chose each step, approved it before it started, and checked the result. Claude proposed the steps, wrote the code, the tests and most of the documents, and ran the checks. Eyal checked the repository from a fresh copy and ran trials on his computer. Every step ends in one or more commits, and nothing was pushed without Noam's approval.

The model checks are in [`verification-log.md`](verification-log.md). This file records the decisions: who asked for what, what was chosen and why.

## How each step went

1. Claude says what the next step is, why it comes now, and what it will change.
2. Where there is a choice, Claude gives 2 or 3 options with a recommendation, and Noam chooses.
3. Claude does the step, runs `npm test` and `npm run typecheck`, and commits.
4. Noam reads the result. Pushing is a separate approval.

## Decisions

### 15.12 and 18.12: framing and specification
- Claude wrote `FRAMING.md` and `SPEC.md` from the course case pack. Noam asked for the specification to be checked again against the case pack before she approved it.
- The case pack allows the HBO series as evidence, so the specification allows it too, next to the charge sheet.
- Turn 1 is a command-line tool. A web page was left as an open question for the lecturer. Once the course page said that everything outside the case and the protocol is the student's own design, a command-line tool was enough.

### 21.12: model, prompts and the speaking order
- **Model.** Noam asked whether her chat subscriptions (Claude, Gemini) could be used. They cannot: a program needs API access, which is billed apart from them. She chose a free model with a cost limit of 0 USD, so that no card was needed.
- **Prompts.** The charge sheet and the seven agent profiles were copied unchanged from the case pack into `cases/` and `prompts/`. Claude checked the copies sentence by sentence against the case pack.
- **Speaking order.** This was Noam's question: could a judge be swayed by who spoke first or last? From it came the alternating order, the line in the judge format that the order has no meaning, and the plan to rerun the judges in reversed order and compare each judge only with itself.
- **Pacing.** Noam asked that each step be small, and that a judge must never be forced to keep its verdict, only checked.

### 22.12: the first full run
- Noam asked why not a stronger model. The decision was to get one complete run with the free model first, and to compare a stronger free model (Gemini, with its own free key) in turn 2.
- Two runs stopped on the format check. After each one, Claude proposed a fix (a line in the format prompts, then saving stopped runs), and Noam approved it before the next run. The third run is kept as evidence.

### 23.12 and 24.12: Eyal's check and the speaking order check
- Eyal followed the repository as a new reader and listed 12 places where he had to guess (`docs/readme-check.md`). His pull request was reviewed and merged.
- Eyal's run showed Judge C changing its verdict with new arguments. So the order check reran the judges on the same arguments, once reversed and once in the same order.
- Judge C changed its verdict even with nothing changed. Noam asked what would make the judges more reliable. The plan for turn 2: set the model's temperature, measure Judge C over 3 runs before and after, then try Gemini.

### 25.12: README
- Claude first showed an outline that maps each of Eyal's 12 points to a section, and Noam approved it before the text was written.
- Which runs to keep in git: only runs that the verification log refers to (Noam chose this from two options).

## What the agent got wrong
- It first called Judge A's line about Grey Worm "invented". It is more exact to say that the judge treated as real something that does not happen in the series: Grey Worm holds Jon prisoner, but does not execute him. The verification log uses the exact wording.
- Its first version of the protocol put each answer's headings at the same level as the agent's own heading. The protocol test caught it before any real run, and the headings now go two levels down.
- Its first version of the order test compared positions of names that also appear in the charge sheet, so the test failed for the wrong reason. It now looks for the argument tags.
