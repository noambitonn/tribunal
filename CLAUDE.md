# CLAUDE.md — Tribunal

## What this project is
A CLI that runs a panel of 7 LLM agents (4 advocates, 3 judges) on a fixed case via Gemini or OpenRouter, and writes `protocol.md` and `budget.json`. See `FRAMING.md` and `SPEC.md`.

## Hard rules
- Never merge or summarize the 3 verdicts into one answer.
- Each agent runs in a separate call. Judges never see another judge's output.
- Agents use only the charge sheet and the HBO series up to Season 8, Episode 6 as evidence. Do not add facts.
- Prompts live in `prompts/` as separate files; change a prompt only by editing its file, and note the change in the commit message.
- Never commit API keys. The keys are read from the `GEMINI_API_KEY` and `OPENROUTER_API_KEY` environment variables.

## Workflow
- Work in small steps. Run tests before declaring a task done.
- Do not change `FRAMING.md` or `SPEC.md` without being asked.

## Stop and ask first
Stop and ask the person you work with (Noam or Eyal) before you:
- push, merge, open or close a pull request, or change anything on GitHub;
- run a real trial (`npm run tribunal`): it uses the free daily quota of 50 requests and takes several minutes;
- change the model, raise the cost limit above 0, or do anything that may cost money;
- change `FRAMING.md`, `SPEC.md`, or an agent profile in `prompts/` (they come from the case pack);
- delete or rewrite a kept run in `runs/`, or a past entry in `docs/verification-log.md`;
- loosen a format check so that a failing answer passes.

Also stop and say so, instead of guessing, when:
- a check fails twice in a row for the same reason;
- the charge sheet or the series does not settle a fact that a fix depends on;
- a step turns out bigger than the one that was approved.

## Commands
- `npm install`: install dependencies
- `npm test`: run all tests once
- `npm run typecheck`: check types only
- `npm run tribunal -- cases/TRB-JS-001.md`: one real run (needs the key of the provider in `tribunal.config.json`, uses the free daily quota). Options: `--order normal|reversed`, `--arguments-from runs/<folder>`
