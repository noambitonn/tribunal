# Tribunal — Specification

> Status: v0.2 (spiral turn 2). Sections 1 to 5 describe turn 1; turn 2 is described at the end. Derived from `FRAMING.md` and the course Case Asset Pack (case TRB-JS-001). Each later turn updates this file; the git history shows how it changed.

## 1. Goal and reason
Build a command-line tool that puts case TRB-JS-001 (was Jon Snow justified in killing Daenerys Targaryen?) before 4 advocate agents and 3 judge agents, and writes a protocol with 3 separate verdicts and a budget of the run.

The reason: a reader should see one hard moral question argued from both sides and judged from 3 different principles, and see exactly where the judges agree and disagree. When a choice is not covered here, prefer the option that keeps the verdicts separate, keeps the agents inside the agreed facts, and makes the run easy to check afterwards.

Turn 1 uses one model for all 7 agents. A web page and a database come in a later turn.

## 2. Success criteria
A single command, `npm run tribunal -- cases/TRB-JS-001.md`, produces a new folder `runs/<date-time>/` that contains:

1. `protocol.md` with the case ID and the exact question, then the 4 advocate arguments, then the 3 judge verdicts side by side (one section each, in the same order every time).
2. Each advocate section has: Position (one sentence), Argument (exactly 3 points), Strongest point against, Doubt, and Closing (120 words or fewer).
3. Each judge section has: Verdict (exactly `JUSTIFIED` or `NOT JUSTIFIED`), Main principle, Reasons (at least 2), Strongest objection, and Doubt.
4. The protocol has no section that combines, counts or summarises the 3 verdicts (no "2 of 3 judges", no overall answer), and no code counts the verdicts.
5. `budget.json` lists every model call with: agent, model, tokens in, tokens out, cost in USD and time in seconds, plus the totals. Cost is the figure OpenRouter reports for each call.
6. `prompts.log.json` records the exact input sent to each agent. A test checks that no judge's input contains another judge's output.
7. The run stops with a clear error, and writes nothing to `runs/`, if the charge sheet has no Question or no Allowed verdicts field.

## 3. Architecture
- Node.js with TypeScript. Tests with Vitest.
- One model client module is the only code that calls OpenRouter. Everything else receives it as a parameter, so tests can pass a fake client that costs nothing.
- The 7 prompts live in `prompts/`, one file per agent (for example `prompts/judge-a-kant.md`), copied from the Case Asset Pack. The shared output format lives in its own file and is added to each prompt.
- The charge sheet lives in `cases/TRB-JS-001.md`, copied unchanged from the Case Asset Pack (charge sheet, open questions and evidence rules). It is read at run time, never written into the code.
- Order of a run: the 4 advocates run in parallel, each with the charge sheet only. Then the 3 judges run in parallel, each with the charge sheet, the 4 arguments and the verdict format, and nothing else.
- The judges read the arguments with the sides alternating: Jon Snow, Daenerys Targaryen, Tyrion Lannister, Grey Worm. A run can also use the reversed order.
- The model name and a cost limit per run come from `tribunal.config.json`. Turn 1 uses a free model with a limit of 0 USD per run. It started with `google/gemma-4-31b-it:free`, which kept answering that it was rate-limited, so it moved to `nvidia/nemotron-3.5-lightning:free`. That model needed 137 seconds for one advocate, so the file also sets the time limit of each call. The model is changed in this file only. The API key comes only from the `OPENROUTER_API_KEY` environment variable.

## 4. Validation approach
- Unit tests with the fake client cover: reading and checking the charge sheet, building each prompt, judge isolation (criterion 6), parsing and checking each output format, the retry rule, writing the protocol and the budget totals.
- A judge or advocate answer that does not match its format gets one retry with a reminder of the format. A second failure stops the run with an error naming the agent. A wrong answer never reaches the protocol silently.
- Order check: the judges rule twice on the same 4 arguments, once in the normal order and once reversed. Each judge is compared only with itself. If a verdict changes, the normal order is repeated to see whether the judge is unstable even without a change of order. The result is reported openly in `docs/verification-log.md`, and no run is hidden.
- One real run with the chosen model is kept in `runs/` as evidence, and we read the whole protocol against the success criteria. What we find goes into `docs/verification-log.md`.

## 5. Known pitfalls
- **A judge answers in prose.** Models often write "I lean towards justified" instead of the exact verdict word. The format check must accept only the 2 allowed words.
- **A call times out or is rate-limited.** OpenRouter may answer with an error or take too long. Each call has a time limit. Errors that may pass (a busy or rate-limited model, a network failure, an empty or cut-off answer) are retried up to 3 times, after 20, 40 and 80 seconds, before the run stops. A daily limit is not retried, because waiting does not end it. `budget.json` records how many times each call was sent again. Turn 2 raised this from one retry, after Gemini answered 503 ("high demand") several times in a row.
- **The free quota runs out.** Without bought credits, OpenRouter allows 20 requests per minute and 50 per day on free models, and failed requests count too. One run needs at least 7 requests, so tests never call the real model.
- **The charge sheet is incomplete.** A missing Question or Allowed verdicts field must stop the run before any model is called.
- **Facts from outside the record.** Models know the novels and fan theories. The only allowed evidence is the charge sheet and the HBO series up to Season 8, Episode 6. Every prompt repeats the evidence rules from the Case Asset Pack.
- **Costs grow quietly.** Seven calls per run, plus retries. After each call the run adds up the cost so far, and stops before the next call once the limit in `tribunal.config.json` is passed.
- **The key leaks.** The API key is never written to a file, a log or the protocol. `.env` is in `.gitignore`.
- **The speaking order sways a judge.** Models can favour what they read first or last. The sides alternate, the judges are told that the order has no meaning, and the order check above measures what is left.
- **Judges see each other.** Running judges one after another makes it easy to pass earlier results by mistake. Judges get only the inputs listed in the Architecture section.

## Out of scope for turn 1
- A web page, a server or a database (planned for a later turn).
- Several different models (turn 2).
- Cases other than TRB-JS-001.
- Any overall or majority answer, now or later.

## Open questions
- None for turn 1. The course page says that everything outside the case and the protocol is the student's own design, so a command-line tool is enough.

## Turn 2: steadier judges and a second model

### Why
Turn 1 gave one complete trial, and showed two weak points (`docs/verification-log.md`):
- Judge C changed its verdict between two runs with exactly the same input and order (24.12).
- Only 1 of 4 full trials reached the end (22.12 and 23.12). The others stopped on the format check, because an agent's answer missed or added a heading, or had one reason too few.

### What changes
1. **Temperature.** Every call sends a temperature, set in `tribunal.config.json`. It starts at 0, so that the model picks its most likely answer instead of a varied one.
2. **A second model.** Gemini is called through Google's own API, with a free key that stays in `.env` like the OpenRouter key. `tribunal.config.json` says which provider and model a run uses, and the protocol already names the model. The free model from turn 1 stays available, so the two can be compared on the same case.

### How we will know it worked
- **Judge C, before and after.** The judges read the same saved arguments 3 times without a temperature and 3 times at 0. The verification log records each judge's verdict in a table. The aim is that Judge C gives the same verdict in all 3 runs at 0. If it does not, the log says so, and that is a finding too.
- **Format.** Every attempt at a full trial is counted in the log, finished or stopped, with the reason. The aim is that most trials finish, first with the free model at 0, then with Gemini.
- **Gemini.** At least one complete trial with Gemini, kept in `runs/` and recorded in the log next to the free model's runs.
- `npm test` and `npm run typecheck` still pass, with new tests for the temperature in the request and for the Gemini client.

### Pitfalls
- A judge is never forced to keep its verdict. A steadier verdict must come from the setting, not from telling the judge what it said before.
- A temperature of 0 makes answers steadier, but not always identical. Three runs show a trend, not a proof.
- The free tiers limit requests per day. A judges-only run needs at least 3 requests and a full trial at least 7, so the measurements are spread over two days.
- The new key is a secret like the first one: only in `.env`, never in a commit or a message.

### The fact check
The format check cannot see a wrong fact. Four have been found so far (`docs/verification-log.md`, 22.12 and 30.12): Judge A's "Grey Worm executing Jon", which does not happen in the series; "hundreds of thousands" killed, where the charge sheet says "huge numbers"; Tyrion's plea for mercy, which was Jon's; and fact 7 cited for the throne room, which is fact 6.

**What it does.** After a run, each of the 7 answers goes to the model once more, in a separate call, with the charge sheet and a fact-check prompt (`prompts/fact-check.md`). The call lists every claim in the answer that the charge sheet does not support, in one of three kinds:
- **Contradicts the charge sheet**, such as a wrong number or a wrong person.
- **Wrong fact number**: the claim is in the charge sheet, under another number.
- **Not in the charge sheet**: it may come from the series, so a person checks it.

**What it never does.** It does not change, remove or score any answer or verdict, and it does not stop the run. Its notes go into a separate file, `facts.md`, one section per agent, and the protocol only points to it. A judge never sees the fact check, and the fact check never compares or counts the verdicts.

**How we will know it works.**
- Run on the kept runs of 22.12 and 30.12, it lists all 4 known mistakes. The verification log records what it found, and what it marked that is in fact right.
- New tests with the fake model: one fact-check call per answer, a run that never stops because of the fact check, and a protocol with no verdict changed.
- The fact-check calls appear in `budget.json` and `prompts.log.json` like every other call, and the cost limit covers them.

**Pitfalls.** The checker is a model too: it can miss a mistake or mark a true sentence. That is why it only writes notes for a person to read, and why its notes are checked against the 4 known mistakes before they are trusted. A full trial now needs at least 14 requests instead of 7.

### Not in this part
- A web page (turn 3).
