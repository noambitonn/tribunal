import { ADVOCATES } from './agents.ts';
import type { Argument } from './messages.ts';

/** Takes the 4 arguments of an earlier run from its prompts.log.json, exactly as its judges read them. */
export function savedArguments(promptsLog: string): Argument[] {
  const log = JSON.parse(promptsLog) as { agent: string; user: string }[];
  const judgeInput = log.find((entry) => entry.agent.startsWith('Judge'))?.user;
  if (!judgeInput) throw new Error('The earlier run has no judge input to take the arguments from.');

  const texts = new Map(
    [...judgeInput.matchAll(/<argument by="([^"]+)" side="[^"]+">\n([\s\S]*?)\n<\/argument>/g)].map((m) => [m[1], m[2]]),
  );
  return ADVOCATES.map((advocate) => {
    const text = texts.get(advocate.name);
    if (text === undefined) throw new Error(`The earlier run has no argument by ${advocate.name}.`);
    return { advocate, text };
  });
}
