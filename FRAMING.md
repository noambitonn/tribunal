# Tribunal — Framing (first draft)

> Status: draft v0.1. This framing is provisional and will be revised in each turn of the specification spiral.

## Problem statement
A person facing a hard moral judgment usually hears it argued from one side only, or gets a single answer to accept. They want to see the same case weighed from several sides, and to see exactly where careful judges, reasoning from different principles, agree and disagree.

Case: TRB-JS-001, *was Jon Snow justified in killing Daenerys Targaryen?* (from the course Case Asset Pack).

## Stakeholders
- **The reader** of the protocol: wants clear, separate, reasoned verdicts.
- **The course lecturer**: grades the discipline shown in the repository trail.
- **Us, Noam and Eyal (the engineers)**: frame, specify and verify the agents' work.
- **The parties written about** (Jon, Daenerys): the system must represent them fairly and stay within the agreed facts.
- **Model providers via OpenRouter**: the project depends on them without employing them (cost, latency, availability).

## Definition of done (testable)
A single command, given the charge sheet file, produces:
1. `protocol.md` containing 4 advocate arguments and 3 judge verdicts, each judge section with: Verdict (exactly `JUSTIFIED` or `NOT JUSTIFIED`), Main principle, at least 2 Reasons, Strongest objection, Doubt.
2. `budget.json` with tokens in/out and cost (USD) per agent call and in total.
3. No judge's input contains another judge's output (verified by a test on the logged prompts).
4. The 3 verdicts appear side by side and are never combined into one answer.
5. Each of the 7 agent prompts is a separate, versioned file in `prompts/`.

Anyone can check this by running the command and the test suite.

## Out of scope
- Combining the verdicts into a majority or overall answer.
- Any facts outside the charge sheet and the TV series (no novels, fan theories, modern law).
- Recommending what the reader should conclude.
- A web UI (in the first turns; may be revisited later).
- Cases other than the one fixed by the course.
