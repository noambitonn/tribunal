import { advocateProblems, judgeProblems } from './answer-format.ts';
import { ADVOCATES, JUDGES, type Advocate, type Judge } from './agents.ts';
import { askAgent, type Exchange } from './ask.ts';
import type { ChargeSheet } from './charge-sheet.ts';
import { advocateInput, judgeInput, type Argument, type SpeakingOrder } from './messages.ts';
import type { ModelClient } from './model-client.ts';

export interface Prompts {
  readonly advocateFormat: string;
  readonly judgeFormat: string;
  /** The profile of each agent, by its prompt file name. */
  readonly profile: (promptFile: string) => string;
}

export interface Call extends Exchange {
  readonly agent: string;
}

export interface TribunalResult {
  readonly sheet: ChargeSheet;
  readonly order: SpeakingOrder;
  /** The earlier run whose arguments the judges read, when the advocates were not asked again. */
  readonly argumentsFrom?: string;
  readonly arguments: readonly { readonly advocate: Advocate; readonly text: string }[];
  readonly verdicts: readonly { readonly judge: Judge; readonly text: string }[];
  /** Every model call in the order it finished, rejected answers included. */
  readonly calls: readonly Call[];
}

/** A run that stopped part way. It keeps the calls made so far, so they can be saved and checked. */
export class TribunalStopped extends Error {
  readonly calls: readonly Call[];
  constructor(cause: Error, calls: readonly Call[]) {
    super(cause.message);
    this.calls = calls;
  }
}

export interface TribunalOptions {
  readonly sheet: ChargeSheet;
  readonly prompts: Prompts;
  readonly client: ModelClient;
  readonly costLimitUsd: number;
  readonly order?: SpeakingOrder;
  /** Arguments of an earlier run. When given, the advocates are not asked and only the judges run. */
  readonly savedArguments?: { readonly from: string; readonly arguments: readonly Argument[] };
}

/** The 4 advocates run in parallel, then the 3 judges run in parallel on the 4 arguments. */
export async function runTribunal(options: TribunalOptions): Promise<TribunalResult> {
  const { sheet, prompts, costLimitUsd, order = 'normal', savedArguments } = options;
  const calls: Call[] = [];
  let spentUsd = 0;

  const clientFor = (agent: string): ModelClient => async (input) => {
    if (spentUsd > costLimitUsd) {
      throw new Error(`The cost limit of ${costLimitUsd} USD was passed (${spentUsd} USD spent), so ${agent} was not asked.`);
    }
    const reply = await options.client(input);
    spentUsd += reply.costUsd;
    calls.push({ agent, input, reply });
    return reply;
  };

  try {
    return await run();
  } catch (error) {
    throw new TribunalStopped(error as Error, calls);
  }

  async function run(): Promise<TribunalResult> {
    const args = savedArguments?.arguments ??
      (await Promise.all(
      ADVOCATES.map(async (advocate) => {
        const input = advocateInput(prompts.profile(advocate.promptFile), prompts.advocateFormat, sheet);
        const answer = await askAgent(advocate.name, clientFor(advocate.name), input, advocateProblems);
        return { advocate, text: answer.text };
      }),
    ));

    const verdicts = await Promise.all(
      JUDGES.map(async (judge) => {
        const input = judgeInput(prompts.profile(judge.promptFile), prompts.judgeFormat, sheet, args, order);
        const answer = await askAgent(judge.name, clientFor(judge.name), input, (text) =>
          judgeProblems(text, sheet.allowedVerdicts),
        );
        return { judge, text: answer.text };
      }),
    );

    return { sheet, order, argumentsFrom: savedArguments?.from, arguments: args, verdicts, calls };
  }
}
