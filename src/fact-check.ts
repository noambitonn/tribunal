import type { Call } from './tribunal.ts';
import type { ChargeSheet } from './charge-sheet.ts';
import type { AgentInput } from './messages.ts';
import type { ModelClient } from './model-client.ts';

export interface Answer {
  readonly agent: string;
  readonly text: string;
}

export interface FactNotes {
  readonly agent: string;
  readonly notes: string;
}

export function factCheckInput(prompt: string, sheet: ChargeSheet, answer: Answer): AgentInput {
  return {
    system: prompt,
    user: `${sheet.text}\n\nThe answer to check:\n\n<answer by="${answer.agent}">\n${answer.text}\n</answer>`,
  };
}

export interface FactCheckOptions {
  readonly answers: readonly Answer[];
  readonly sheet: ChargeSheet;
  readonly prompt: string;
  readonly client: ModelClient;
  readonly costLimitUsd: number;
  /** What the run itself has already spent. */
  readonly spentUsd?: number;
}

/**
 * Asks the model, once per answer and in parallel, which statements the charge sheet does not support.
 * It only writes notes: it changes no answer, and a failed check never stops the run.
 */
export async function checkFacts(options: FactCheckOptions): Promise<{ notes: FactNotes[]; calls: Call[] }> {
  const { answers, sheet, prompt, client, costLimitUsd } = options;
  let spentUsd = options.spentUsd ?? 0;
  const calls: Call[] = [];

  const notes = await Promise.all(
    answers.map(async (answer): Promise<FactNotes> => {
      const agent = `Fact check: ${answer.agent}`;
      try {
        if (spentUsd > costLimitUsd) throw new Error(`the cost limit of ${costLimitUsd} USD was passed`);
        const input = factCheckInput(prompt, sheet, answer);
        const reply = await client(input);
        spentUsd += reply.costUsd;
        calls.push({ agent, input, reply });
        return { agent: answer.agent, notes: reply.text.trim() };
      } catch (error) {
        return { agent: answer.agent, notes: `The fact check could not be made: ${(error as Error).message}` };
      }
    }),
  );
  return { notes, calls };
}

/** The last answer of each agent in a saved prompts.log.json, which is the one the run kept. Fact checks are left out. */
export function savedAnswers(promptsLog: string): Answer[] {
  const log = JSON.parse(promptsLog) as { agent: string; answer: string }[];
  const last = new Map<string, string>();
  for (const entry of log) if (!entry.agent.startsWith('Fact check')) last.set(entry.agent, entry.answer);
  return [...last].map(([agent, text]) => ({ agent, text }));
}
