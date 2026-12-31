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

## 23.12.2026: a first run on another computer

We set the project up from a fresh copy on a second computer, on Windows. The notes are in `docs/readme-check.md`, merged into main on 24.12.

- The run stopped on Judge B. The first answer had only one reason. The second had the headings without `## `.
- In this run, Judge C answered NOT JUSTIFIED, where it had answered JUSTIFIED on 22.12. The advocates had written new arguments, so this did not show the cause.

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

## 29.12.2026: judges before the temperature setting

- **What:** the judges read the arguments of `runs/2026-12-22T10-44-43` three more times, in normal order, with no temperature sent, so the model used its default. This is the "before" measurement planned in `SPEC.md` for turn 2.
- **Runs:** `runs/2026-12-29T10-56-17`, `runs/2026-12-29T10-58-48` and `runs/2026-12-29T11-01-49`. All 3 finished. Judge C needed one format retry in the first. 10 calls in all, 0 USD.

| Judge | 22.12 | 24.12 | 29.12, 1 | 29.12, 2 | 29.12, 3 |
|---|---|---|---|---|---|
| A (Kant) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |
| B (Mill) | JUSTIFIED | JUSTIFIED | JUSTIFIED | NOT JUSTIFIED | JUSTIFIED |
| C (Arendt) | JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED | JUSTIFIED | NOT JUSTIFIED |

- **Result:** with the same input and order, Judge A gave the same verdict in all 5 runs. Judge C changed its verdict 2 times out of 5, and Judge B once.
- **Next:** the same 3 runs with temperature 0.

## 29.12.2026: judges at temperature 0

- **Changed first:** `tribunal.config.json` now sets `"temperature": 0`. The protocol and the budget show it for every call.
- **What:** the same 3 runs as above, on the same arguments and in the same order, now at temperature 0.
- **Runs:** `runs/2026-12-29T11-16-41-stopped`, `runs/2026-12-29T11-20-52` and `runs/2026-12-29T11-23-11`. 10 calls, 0 USD. The first run stopped on Judge B: its first answer had the headings without `## `, the second with `# `. The other two finished with no retry.

| Judge | 0, run 1 | 0, run 2 | 0, run 3 |
|---|---|---|---|
| A (Kant) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |
| B (Mill) | JUSTIFIED, then NOT JUSTIFIED, both rejected for format | JUSTIFIED | JUSTIFIED |
| C (Arendt) | NOT JUSTIFIED | NOT JUSTIFIED | JUSTIFIED |

- **Result:**
  - Judge A stayed the same, as before.
  - Judge C still changed its verdict once in 3 runs. Temperature 0 did not make it stable with this model.
  - Judge B gave two different verdicts inside one run, with the same input. Both answers were rejected for format, so they do not count as verdicts, but they show that the model still varies at temperature 0.
  - With 3 runs on each side, this does not show that temperature 0 helps. A free provider may also not follow the setting exactly.
- **Next:** the same measurement with Gemini, to see whether the instability comes from the model or from the profiles.

## 29.12.2026: first run with Gemini

- **Changed first:** Gemini can be chosen in `tribunal.config.json` (`"provider": "gemini"`), with its own free key in `GEMINI_API_KEY`. One short test call per model: `gemini-3.5-flash-lite` answered, `gemini-3.5-flash` answered 503 ("high demand") twice, and `gemini-2.5-flash` is no longer offered to new users.
- **What:** the judges read the same saved arguments, in normal order, with `gemini-3.5-flash-lite` at temperature 0.
- **Run:** `runs/2026-12-29T11-30-05`, complete. 3 calls, no format retry, about 3 seconds per call, where the free model took several minutes.
- **Verdicts:** Judge A NOT JUSTIFIED, Judge B JUSTIFIED, Judge C NOT JUSTIFIED. These are the verdicts each judge gave most often with the free model.
- **Next:** two more runs like this one, to see whether Gemini's judges stay the same, then a full trial with the advocates.

## 29.12.2026: more Gemini runs, and a busy model

- **Judges again, same arguments:** `runs/2026-12-29T11-31-12` finished with the same 3 verdicts as the first Gemini run. Two more attempts, `runs/2026-12-29T11-31-39-stopped` and `runs/2026-12-29T11-37-47-stopped`, stopped because Gemini answered 503 ("high demand") twice in a row. The judges that did answer there gave the same verdicts again.
- **First full trial:** `runs/2026-12-29T11-32-09-stopped` and `runs/2026-12-29T11-38-48-stopped` stopped the same way. In the second, all 4 advocates had answered in the right format the first time.
- **Changed:** a call that fails for a reason that may pass is now sent up to 4 times, after waits of 20, 40 and 80 seconds (`src/model-client.ts`).
- **Full trial, complete:** `runs/2026-12-29T11-45-45`. 7 calls, no retry of any kind, 36 seconds in all, 0 USD. Verdicts: Judge A NOT JUSTIFIED, Judge B JUSTIFIED, Judge C NOT JUSTIFIED.

| Judge | Gemini, judges only, 1 | Gemini, judges only, 2 | Gemini, full trial |
|---|---|---|---|
| A (Kant) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |
| B (Mill) | JUSTIFIED | JUSTIFIED | JUSTIFIED |
| C (Arendt) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |

- **Result:** in every Gemini answer so far, each judge gave the same verdict, also in the full trial with new arguments. Every answer had the right format the first time. The weak point with Gemini is availability, not format or stability. These are few runs, on one day.

## 30.12.2026: three more full trials with Gemini

- **What:** three full trials in a row, each with new arguments from the 4 advocates, in normal order, with `gemini-3.5-flash-lite` at temperature 0. The code, the prompts and the settings are the ones on main (`4eecef2`), and nothing changed between the runs. This is the second day of measurements planned in `SPEC.md` for turn 2.
- **Runs:** `runs/2026-12-30T08-22-47`, `runs/2026-12-30T08-23-57` and `runs/2026-12-30T08-25-20`. We tried 3 times and all 3 finished. Each has 7 answers, all in the right format the first time, at 0 USD.

| Judge | 29.12, full trial | 30.12, 1 | 30.12, 2 | 30.12, 3 |
|---|---|---|---|---|
| A (Kant) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |
| B (Mill) | JUSTIFIED | JUSTIFIED | JUSTIFIED | JUSTIFIED |
| C (Arendt) | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED | NOT JUSTIFIED |

- **Read against the success criteria in `SPEC.md`:** each protocol has the case ID, the question, 4 arguments and 3 separate verdicts, and no section that combines or counts them. In `prompts.log.json`, no judge's input contains another judge's answer.
- **Time:** the first trial took about 30 seconds, the second about 70 and the third about 80. In the last two, the slowest advocate and the slowest judge together account for less than 30 seconds, so the rest was probably waiting before calls that were sent again. The program does not record such retries, so we cannot confirm it.
- **Problems we found in the text:**
  - In the third trial, Judge B says that "hundreds of thousands" were killed. The charge sheet says only "huge numbers" (fact 2).
  - In the second trial, Jon Snow says that Daenerys refused Tyrion's plea for mercy. In the charge sheet, the plea is Jon's (fact 5).
  - In the second trial, Grey Worm cites fact 7 for the meeting in the throne room, which is in fact 6.
  - The format check cannot catch these. A check of facts is still open.
- **Result:** in all 4 complete full trials with Gemini, over two days, each judge gave the same verdict every time, also when the arguments were new. This is a trend in few runs with one model, not a proof.

## 31.12.2026: the two models compared

A summary of the runs above. No new runs. All numbers count only the runs in this log.

| | `nvidia/nemotron-3.5-lightning:free` (OpenRouter) | `gemini-3.5-flash-lite` (Google) |
|---|---|---|
| Full trials that finished | 1 of 4 (22.12 and 23.12) | 4 of 6. The 2 that stopped were before the retry change of 29.12; after it, 4 of 4. |
| Answers rejected for format | In 6 of the 10 kept runs, and the reason 2 more runs stopped on 22.12 | None, in 44 answers |
| Judges on the same arguments of 22.12, normal order | 8 runs. Judge A always NOT JUSTIFIED. Judge B once NOT JUSTIFIED. Judge C 3 times JUSTIFIED and 5 times NOT JUSTIFIED. | 2 complete runs and 2 partial ones. Every answer the same: A NOT JUSTIFIED, B JUSTIFIED, C NOT JUSTIFIED. |
| Judges in full trials, with new arguments | 2 trials, Judge C different in each | 4 trials, the same 3 verdicts every time |
| Time | 2 to 5 minutes for the judges alone, 6 to 12 for a full trial | Under 1 minute for a full trial |
| Main problem | Format and changing verdicts | The model is sometimes busy (503) |

- **Same direction:** with both models, each judge's most common verdict is the same: A NOT JUSTIFIED, B JUSTIFIED, C NOT JUSTIFIED. The models differ in how consistent they are, not in where the judges lean.
- **Temperature:** with the free model, temperature 0 did not make the judges stable (29.12). With Gemini every run used temperature 0, so this does not show how much of its consistency comes from the setting and how much from the model.
- **Limits:** few runs, on three days, with one model from each provider. This is a clear trend, not a proof. Both models still make factual mistakes that the format check does not catch (22.12 and 30.12).
- **Decision for turn 2:** Gemini stays the model in `tribunal.config.json`. The free model stays available as a second provider.

## 31.12.2026: first fact check of kept runs

- **What:** `--check-facts` on 4 complete trials, with `gemini-3.5-flash-lite` at temperature 0 and `prompts/fact-check.md`. 28 calls, all answered, 0 USD.
- **Runs:** `runs/2026-12-31T10-41-59-facts` (answers of 22.12), `runs/2026-12-31T10-42-06-facts`, `runs/2026-12-31T10-43-14-facts` and `runs/2026-12-31T10-43-20-facts` (answers of 30.12, 1 to 3).

| Known mistake | Found? |
|---|---|
| 22.12, Judge A: "Grey Worm executing Jon" | No |
| 30.12, 2, Jon Snow: Tyrion's plea for mercy, which was Jon's (fact 5) | No |
| 30.12, 2, Grey Worm: fact 7 cited for the throne room, which is fact 6 | No |
| 30.12, 3, Judge B: "hundreds of thousands" killed, where fact 2 says "huge numbers" | Yes, as "contradicts the charge sheet" |

- **Other notes:** "grief over Missandei" (22.12, Grey Worm) and "Winterfell and Dorne" (30.12, 2, Jon Snow) were marked as not in the charge sheet. Both come from the series, which is what that kind of note is for. Tyrion's own past (22.12) was marked too. It comes from his profile, not from the charge sheet. One note was wrong: Daenerys's plan to free other cities (30.12, 3, Tyrion Lannister) is in fact 4.
- **Result:** the fact check found 1 of the 4 known mistakes, and marked one true statement. As it is, it can point a reader to some mistakes, but it misses most, so a protocol with no fact notes cannot be read as free of mistakes.

## 31.12.2026: fact check with a stricter prompt

- **Changed for this test only:** `prompts/fact-check.md` asked the model to pick out every statement about what happened first, and then to check the person, the event, the amount and the fact number of each one, and to list nothing that a fact supports in other words. The prompt as sent is in each `prompts.log.json`.
- **Runs:** `runs/2026-12-31T10-46-22-facts`, `runs/2026-12-31T10-46-26-facts`, `runs/2026-12-31T10-47-32-facts` and `runs/2026-12-31T10-47-39-facts`, on the same 4 trials. 28 calls, 0 USD.
- **Result:** it found none of the 4 known mistakes, not even "hundreds of thousands". The only notes were Tyrion's own past, twice, which comes from his profile. The stricter prompt made the model note less, not check more closely.
- **Kept:** the first prompt, which found 1 of 4. With `gemini-3.5-flash-lite`, a better prompt alone does not make the fact check reliable.

## 31.12.2026: fact check with Gemini Flash

- **Changed first:** `tribunal.config.json` can name a separate model for the fact check (`factCheckModel`, same provider). For this test it was `gemini-3.5-flash`, with the first prompt. The trials themselves stay on `gemini-3.5-flash-lite`.
- **Answers of 22.12:** `runs/2026-12-31T10-55-04-facts`. It marked Judge A's "Grey Worm executing Jon" as not in the charge sheet, so a person would check it against the series. It also marked several true details from the series (Varys, Jon taking responsibility), and one note was wrong: it said that "Jon met her alone in the throne room unarmed" contradicts fact 6, which does not say whether Jon was armed. About 2 minutes per answer, where Flash-Lite took seconds.
- **Answers of 30.12:** `runs/2026-12-31T10-57-34-facts` and `runs/2026-12-31T10-59-58-facts` have no notes, only errors: the free tier of this model allows 20 requests a day, and they were used up. Each refused call was also tried 4 times, which the retry rule should not do for a daily limit. The fourth trial was not checked.
- **Result:** Flash found the Grey Worm mistake that Flash-Lite missed twice, but only one trial could be checked, and 20 requests a day is too few for 7 checks per trial. `factCheckModel` is left out of the config again, so the fact check uses Flash-Lite. Automatic fact checking stays an open problem: its notes help a reader, and it does not replace reading the protocol.
