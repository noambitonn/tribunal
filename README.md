# Tribunal

A command-line tool that puts one moral question before a panel of AI agents. Four advocates argue the case: was Jon Snow justified in killing Daenerys Targaryen? Then three judges rule on it separately, each from a different principle. The tool writes the arguments and the three verdicts side by side. It never combines them into one answer.

A two-person project by Noam ([@noambitonn](https://github.com/noambitonn)) and Eyal ([@eyalr321](https://github.com/eyalr321)), for the course Agentic Software Engineering.

- Why, and what counts as done: [`FRAMING.md`](FRAMING.md)
- What is built and how it is checked: [`SPEC.md`](SPEC.md)
- What the real runs showed: [`docs/verification-log.md`](docs/verification-log.md)

## Requirements

- **Node.js 22.18 or later.** Older versions fail with misleading errors, such as `.env: not found` (20.x) or `Unknown file extension ".ts"` (22.12). Check with `node -v`.
- **A free OpenRouter API key.** See [Your API key](#your-api-key).
- Git is optional. You can also download the repository as a ZIP file from GitHub (Code, then Download ZIP).

## Setup

```bash
npm ci
npm test
```

`npm ci` installs exactly the versions in `package-lock.json` and leaves that file unchanged. `npm install` may rewrite it, which shows up in git as a change you did not make. All tests use a fake model, so they cost nothing and need no key.

## Your API key

1. Open a free account at [openrouter.ai](https://openrouter.ai). You do not need to add credits or a card.
2. Create a key at [openrouter.ai/keys](https://openrouter.ai/keys).
3. Copy `.env.example` to `.env` in the main folder of the project, and put your key after the `=`, with no space:

   ```
   OPENROUTER_API_KEY=sk-or-...
   ```

`.env` is ignored by git, so the key is never committed. Instead of a file, you can also set the variable in the terminal for one session:

- macOS and Linux: `export OPENROUTER_API_KEY=sk-or-...`
- Windows Command Prompt: `set OPENROUTER_API_KEY=sk-or-...`
- Windows PowerShell: `$env:OPENROUTER_API_KEY="sk-or-..."`

## Run a trial

```bash
npm run tribunal -- cases/TRB-JS-001.md
```

The program prints two lines and then nothing until it ends. **This is expected.** The 4 advocates answer at the same time, and then the 3 judges answer at the same time. A free model is slow, and the runs so far took 8 to 12 minutes. Each call has a time limit of 5 minutes, set in `tribunal.config.json`.

### Daily limit

Without bought credits, OpenRouter allows 50 requests a day on free models. Failed requests count too. One run needs at least 7 requests: 4 advocates and 3 judges. An answer in the wrong format is asked again once, and a failed call is retried once, so one run can use up to 28. That leaves room for 1 to 7 runs a day.

## What you get

Each run writes a new folder, `runs/<date and time>/`, with three files:

| File | What it holds |
|---|---|
| `protocol.md` | **Open this first.** The question, the 4 arguments, then the 3 verdicts, each in its own section. |
| `budget.json` | Every model call: agent, model, tokens, cost in USD and seconds, plus the totals. |
| `prompts.log.json` | The exact input of every call and the answer it got, so you can check what each agent was shown. |

A complete example is in [`runs/2026-12-22T10-44-43/`](runs/2026-12-22T10-44-43/protocol.md).

### When a run stops

If an agent answers in the wrong format twice, or the model cannot be reached, the run stops with a message that names the agent and the problem. The calls made so far are saved in a folder whose name ends in `-stopped`. It has `budget.json` and `prompts.log.json`, but no `protocol.md`. Open `prompts.log.json` to read what the agents answered and why it was rejected.

## Speaking order check

The judges read the arguments with the sides alternating: Jon Snow, Daenerys Targaryen, Tyrion Lannister, Grey Worm. To see whether the order sways a judge, ask only the judges again, on the same arguments of an earlier run, in the reversed order:

```bash
npm run tribunal -- cases/TRB-JS-001.md --order reversed --arguments-from runs/2026-12-22T10-44-43
```

| Option | Meaning |
|---|---|
| `--order normal` or `--order reversed` | The order in which the judges read the 4 arguments. The default is `normal`. |
| `--arguments-from runs/<folder>` | Reuse the arguments of that run, and ask only the 3 judges. |

Run it once more with `--order normal` to see whether a judge changes its verdict even when nothing changes. The results so far are in [`docs/verification-log.md`](docs/verification-log.md).

## Which runs are kept

Only runs that `docs/verification-log.md` refers to are kept in git, as evidence. Every other run stays on your computer, because `runs/` is ignored by git. To keep a run, add it on purpose and describe it in the log:

```bash
git add -f runs/<folder>
```

## Change the model

The model, the cost limit per run and the time limit per call are in `tribunal.config.json`:

```json
{
  "model": "nvidia/nemotron-3.5-lightning:free",
  "costLimitUsd": 0,
  "timeoutSeconds": 300
}
```

Any model name from [openrouter.ai/models](https://openrouter.ai/models) works. The current free model replaced `google/gemma-4-31b-it:free`, which kept answering that it was rate-limited. With a limit of `0`, a run stops before the next call once any call has cost money.

## Project files

| Path | What it holds |
|---|---|
| `cases/` | The charge sheet of the case, read at run time |
| `prompts/` | One file per agent, and the two output formats |
| `src/` | The program |
| `tests/` | Tests with a fake model |
| `runs/` | Kept runs (see above) |
| `docs/` | The verification log, the record of the work with the coding agent, and the setup check on a second computer, on Windows |
| `CLAUDE.md` | Rules for the AI coding agent that works on this project |
