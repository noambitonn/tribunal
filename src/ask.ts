import type { AgentInput } from './messages.ts';
import type { ModelClient, ModelReply } from './model-client.ts';

export interface Exchange {
  readonly input: AgentInput;
  readonly reply: ModelReply;
}

export interface CheckedAnswer {
  readonly text: string;
  /** Every call made for this answer, a rejected one included, so the budget counts them all. */
  readonly exchanges: readonly Exchange[];
}

/** Asks one agent. An answer in the wrong format gets one more try, and a second one stops the run. */
export async function askAgent(
  agent: string,
  client: ModelClient,
  input: AgentInput,
  findProblems: (answer: string) => readonly string[],
): Promise<CheckedAnswer> {
  const first = { input, reply: await client(input) };
  const problems = findProblems(first.reply.text);
  if (problems.length === 0) return { text: first.reply.text, exchanges: [first] };

  const retryInput = { system: input.system, user: `${input.user}\n\n${reminder(problems)}` };
  const second = { input: retryInput, reply: await client(retryInput) };
  const remaining = findProblems(second.reply.text);
  if (remaining.length === 0) return { text: second.reply.text, exchanges: [first, second] };

  throw new Error(`${agent} answered in the wrong format twice. ${remaining.join(' ')}`);
}

function reminder(problems: readonly string[]): string {
  return [
    '# Format reminder',
    'An earlier answer to this request was rejected because of its format:',
    problems.map((problem) => `- ${problem}`).join('\n'),
    'Write the whole answer in the required format.',
  ].join('\n\n');
}
