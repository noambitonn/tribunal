# CLAUDE.md — Tribunal

## What this project is
A CLI that runs a panel of 7 LLM agents (4 advocates, 3 judges) on a fixed case via OpenRouter, and writes `protocol.md` and `budget.json`. See `FRAMING.md` and `SPEC.md`.

## Hard rules
- Never merge or summarize the 3 verdicts into one answer.
- Each agent runs in a separate call. Judges never see another judge's output.
- Agents use only the charge sheet and the HBO series up to Season 8, Episode 6 as evidence. Do not add facts.
- Prompts live in `prompts/` as separate files; change a prompt only by editing its file, and note the change in the commit message.
- Never commit API keys. The key is read from the `OPENROUTER_API_KEY` environment variable.

## Workflow
- Work in small steps. Run tests before declaring a task done.
- Do not change `FRAMING.md` or `SPEC.md` without being asked.

## Commands
- `npm install`: install dependencies
- `npm test`: run all tests once
- `npm run typecheck`: check types only
- `npm run tribunal -- cases/TRB-JS-001.md`: one real run (needs `OPENROUTER_API_KEY`, uses the free daily quota, takes several minutes). Options: `--order normal|reversed`, `--arguments-from runs/<folder>`
