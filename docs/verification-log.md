# Verification log

Every check made against the real model, in the order it happened: what was run, what was seen, and what changed because of it. Runs that stopped are listed too. The run folders are in `runs/`.

## 21.12.2026: first call to the model

- **What:** Jon Snow's input sent once, outside the run, to see that the OpenRouter client works.
- **Model:** `google/gemma-4-31b-it:free` answered 429 every time ("rate-limited upstream"). Four other free models also answered 429, or 400 for one that was down. `nvidia/nemotron-3.5-lightning:free` answered after 137 seconds, at 0 USD.
- **Seen:** the answer added an `Evidence` heading that the format does not have. It also said that Jon had "no trial, no warning", which the charge sheet (fact 6) says about Daenerys, and cited facts 6, 7 and 8 for things they do not say.
- **Changed:** the format check (`src/answer-format.ts`) was written next. Run on this answer, it rejects the extra heading. Wrong facts are not checked yet.

## 22.12.2026: first full runs

The model was changed to `nvidia/nemotron-3.5-lightning:free` in `tribunal.config.json`, because Gemma still answered 429. The time limit per call went up to 300 seconds.

1. **Run 1, stopped.** Tyrion Lannister added the `Evidence` heading twice, so the run stopped on the format check. Nothing was saved. **Changed:** both format prompts now say not to add any other heading.
2. **Run 2, stopped.** Jon Snow answered twice without the required headings. Nothing was saved, so the reason could not be read. **Changed:** a stopped run now saves its budget and every input and answer in a `-stopped` folder.
3. **Run 3, complete:** `runs/2026-12-22T10-44-43`. 9 calls (Daenerys Targaryen and Judge B were asked again for format), 0 USD.
   - Verdicts: Judge A NOT JUSTIFIED, Judge B JUSTIFIED, Judge C JUSTIFIED.
   - Read against the success criteria in `SPEC.md`: the protocol has the case ID, the question, 4 arguments and 3 separate verdicts. It has no section that combines or counts them. `prompts.log.json` shows that no judge input contains another judge's answer.
   - **Problem:** Judge A argues with "the symmetrical case of Grey Worm executing Jon". In the series Grey Worm holds Jon prisoner, but he does not execute him, and the charge sheet does not mention it. There is no check for this yet.
   - **Seen in all 3 judges:** each named the same doubt, whether Jon could have stopped Daenerys without killing her.

## 23.12.2026: a first run on another computer (Eyal)

Eyal followed the repository from a fresh copy on Windows. His notes are in `docs/readme-check.md` on the `readme-check` branch.

- His run stopped on Judge B. The first answer had only one reason. The second had the headings without `## `.
- In his run, Judge C answered NOT JUSTIFIED, where it had answered JUSTIFIED on 22.12. The advocates had written new arguments, so this did not show the cause.

## 24.12.2026: speaking order check

- **Changed first:** the command can now reuse the arguments of an earlier run and ask only the judges (`--arguments-from`), in either order (`--order`). This is the only way to change the order and nothing else.
- **What:** the judges read the 4 arguments of `runs/2026-12-22T10-44-43` twice: once in the same normal order, and once reversed (Grey Worm, Tyrion Lannister, Daenerys Targaryen, Jon Snow).

| Judge | 22.12, normal | 24.12, normal again | 24.12, reversed |
|---|---|---|---|
| A (Kant) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |
| B (Mill) | JUSTIFIED | JUSTIFIED | JUSTIFIED, rejected for format |
| C (Arendt) | JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |

- Runs: `runs/2026-12-24T11-20-50` (normal again, complete) and `runs/2026-12-24T11-33-12-stopped` (reversed). In the reversed run, Judge C needed one format retry. Judge B added an `Answer to objection` heading, and its retry ran into the time limit, so the run stopped.
- **Result:**
  - Judges A and B gave the same verdict in every order.
  - Judge C changed its verdict between two runs with exactly the same input and order. Its change in the reversed run can therefore not be put down to the order.
  - With one model and so few runs, this shows no effect of the order. It does not prove that there is none.
- **Open:**
  - Judge B's reversed verdict comes from a rejected answer.
  - Judge C is not stable. More runs, or another model, would show whether that is the model or the profile.
