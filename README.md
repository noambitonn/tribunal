# Tribunal

A command-line tool that puts one moral question before a panel of AI agents. Four advocates argue the case: was Jon Snow justified in killing Daenerys Targaryen? Then three judges rule on it separately, each from a different principle. The tool writes the arguments and the three verdicts side by side. It never combines them into one answer.

A two-person project by Noam ([@noambitonn](https://github.com/noambitonn)) and Eyal ([@eyalr321](https://github.com/eyalr321)), for the course Agentic Software Engineering.

- Why, and what counts as done: [`FRAMING.md`](FRAMING.md)
- What is built and how it is checked: [`SPEC.md`](SPEC.md)
- What the real runs showed: [`docs/verification-log.md`](docs/verification-log.md)

## Requirements

- **Node.js 22.18 or later.** Older versions fail with misleading errors, such as `.env: not found` (20.x) or `Unknown file extension ".ts"` (22.12). Check with `node -v`.
- **A free Gemini API key** from Google, for the model the project uses now. A free OpenRouter key is needed only for the free model of turn 1. See [Your API key](#your-api-key).
- Git is optional. You can also download the repository as a ZIP file from GitHub (Code, then Download ZIP).

## Setup

```bash
npm ci
npm test
```

`npm ci` installs exactly the versions in `package-lock.json` and leaves that file unchanged. `npm install` may rewrite it, which shows up in git as a change you did not make. All tests use a fake model, so they cost nothing and need no key.

## Your API key

1. Open [aistudio.google.com/apikey](https://aistudio.google.com/apikey) and sign in with a Google account.
2. Choose **Create API key**. The default project is fine. No card is needed.
3. Copy `.env.example` to `.env` in the main folder of the project, and put the key after the `=`, with no space and no quotes:

   ```
   GEMINI_API_KEY=your-key
   ```

For the free model of turn 1, also open a free account at [openrouter.ai](https://openrouter.ai), create a key at [openrouter.ai/keys](https://openrouter.ai/keys), and put it after `OPENROUTER_API_KEY=` in the same file.

`.env` is ignored by git, so the keys are never committed. Instead of a file, you can also set a key in the terminal for one session:

- macOS and Linux: `export GEMINI_API_KEY=your-key`
- Windows Command Prompt: `set GEMINI_API_KEY=your-key`
- Windows PowerShell: `$env:GEMINI_API_KEY="your-key"`

## Run a trial

```bash
npm run tribunal -- cases/TRB-JS-001.md
```

The program prints two lines and then nothing until it ends. **This is expected.** The 4 advocates answer at the same time, and then the 3 judges answer at the same time. With Gemini a run took under a minute. The free OpenRouter model took 8 to 12 minutes. Each call has a time limit of 5 minutes, set in `tribunal.config.json`.

### Daily limit

One run needs at least 7 requests: 4 advocates and 3 judges. An answer in the wrong format is asked again once. A call that fails because the model is busy or cannot be reached is tried up to 4 times, waiting 20, 40 and then 80 seconds, so a bad day can take many more requests. `budget.json` shows how many times each call was sent again. When a daily limit is reached, the run stops at once and says so.

- **Gemini:** the free requests per day depend on the model. AI Studio shows your limits. When the model is busy, Google answers 503 ("high demand"). This passes, so wait a few minutes and run again.
- **OpenRouter:** without bought credits, 50 requests a day on free models, and failed requests count too.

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

The provider, the model, the cost limit per run, the time limit per call and the temperature are in `tribunal.config.json`:

```json
{
  "provider": "gemini",
  "model": "gemini-3.5-flash-lite",
  "costLimitUsd": 0,
  "timeoutSeconds": 300,
  "temperature": 0
}
```

- `provider` is `gemini` or `openrouter`. With `openrouter`, any model name from [openrouter.ai/models](https://openrouter.ai/models) works, such as the free model of turn 1, `nvidia/nemotron-3.5-lightning:free`.
- `temperature` 0 asks the model for its most likely answer every time. Leave it out to use the model's default.
- With a limit of `0`, a run stops before the next call once any call has cost money. Gemini reports no cost, and a free key is not billed, so its calls are recorded at 0 USD.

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
