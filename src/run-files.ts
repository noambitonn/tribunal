import type { Call, TribunalResult } from './tribunal.ts';

/** The protocol: the case, the 4 arguments, then each verdict in its own section. It never combines the verdicts. */
export function protocolMarkdown(result: TribunalResult): string {
  const { sheet } = result;
  const model = [...new Set(result.calls.map((call) => call.reply.model))].join(', ');
  const temperature = [...new Set(result.calls.map((call) => call.reply.temperature ?? 'default'))].join(', ');
  return [
    `# Protocol of case ${sheet.caseId}`,
    `**Question:** ${sheet.question}`,
    `**Model:** ${model}. **Temperature:** ${temperature}. **Speaking order:** ${result.order}.`,
    ...(result.argumentsFrom ? [`**Arguments:** reused from \`${result.argumentsFrom}\`. Only the judges were asked in this run.`] : []),
    '## Arguments',
    ...result.arguments.map(({ advocate, text }) => `### ${advocate.name} (${advocate.side})\n\n${shiftHeadings(text)}`),
    '## Verdicts',
    ...result.verdicts.map(({ judge, text }) => `### ${judge.name}\n\n${shiftHeadings(text)}`),
  ].join('\n\n') + '\n';
}

export function budgetJson(result: { readonly calls: readonly Call[] }): string {
  const calls = result.calls.map(({ agent, reply }) => ({
    agent,
    model: reply.model,
    tokensIn: reply.tokensIn,
    tokensOut: reply.tokensOut,
    costUsd: reply.costUsd,
    seconds: round(reply.seconds),
    ...(reply.temperature === undefined ? {} : { temperature: reply.temperature }),
  }));
  const sum = (pick: (call: (typeof calls)[number]) => number) => round(calls.reduce((total, call) => total + pick(call), 0));
  const totals = {
    calls: calls.length,
    tokensIn: sum((call) => call.tokensIn),
    tokensOut: sum((call) => call.tokensOut),
    costUsd: sum((call) => call.costUsd),
    seconds: sum((call) => call.seconds),
  };
  return `${JSON.stringify({ calls, totals }, null, 2)}\n`;
}

/** The exact input and answer of every call, so anyone can check what each agent was shown and what it said. */
export function promptsLogJson(result: { readonly calls: readonly Call[] }): string {
  const log = result.calls.map(({ agent, input, reply }) => ({ agent, system: input.system, user: input.user, answer: reply.text }));
  return `${JSON.stringify(log, null, 2)}\n`;
}

/** Moves an answer's "## " headings two levels down, under the agent's "### " heading. */
function shiftHeadings(text: string): string {
  return text.replace(/^(#{2,4}) /gm, '##$1 ');
}

function round(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}
