import type { FactNotes } from './fact-check.ts';
import type { Call, TribunalResult } from './tribunal.ts';

/** The protocol: the case, the 4 arguments, then each verdict in its own section. It never combines the verdicts. */
export function protocolMarkdown(result: TribunalResult, options: { factCheck?: boolean } = {}): string {
  const { sheet } = result;
  const model = [...new Set(result.calls.map((call) => call.reply.model))].join(', ');
  const temperature = [...new Set(result.calls.map((call) => call.reply.temperature ?? 'default'))].join(', ');
  return [
    `# Protocol of case ${sheet.caseId}`,
    `**Question:** ${sheet.question}`,
    `**Model:** ${model}. **Temperature:** ${temperature}. **Speaking order:** ${result.order}.`,
    ...(result.argumentsFrom ? [`**Arguments:** reused from \`${result.argumentsFrom}\`. Only the judges were asked in this run.`] : []),
    ...(options.factCheck ? ['**Fact check:** notes on each answer are in `facts.md`. They change no answer and no verdict.'] : []),
    '## Arguments',
    ...result.arguments.map(({ advocate, text }) => `### ${advocate.name} (${advocate.side})\n\n${shiftHeadings(text)}`),
    '## Verdicts',
    ...result.verdicts.map(({ judge, text }) => `### ${judge.name}\n\n${shiftHeadings(text)}`),
  ].join('\n\n') + '\n';
}

/** The fact checker's notes, one section per agent, in the order of the answers. */
export function factsMarkdown(caseId: string, notes: readonly FactNotes[], source?: string): string {
  return [
    `# Fact check of case ${caseId}`,
    ...(source ? [`**Answers:** from \`${source}\`.`] : []),
    'A model compared each answer with the charge sheet and listed the statements it does not support. These are notes for a person to check. The model can miss a mistake or mark a true statement. They change no answer and no verdict.',
    ...notes.map(({ agent, notes: text }) => `## ${agent}\n\n${text}`),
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
    ...(reply.retries === undefined ? {} : { retries: reply.retries }),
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
