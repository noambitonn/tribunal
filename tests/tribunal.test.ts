import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseChargeSheet } from '../src/charge-sheet.ts';
import type { AgentInput } from '../src/messages.ts';
import type { ModelClient } from '../src/model-client.ts';
import { budgetJson, promptsLogJson, protocolMarkdown } from '../src/run-files.ts';
import { runTribunal, TribunalStopped } from '../src/tribunal.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const sheet = parseChargeSheet(read('cases/TRB-JS-001.md'));
const prompts = {
  advocateFormat: read('prompts/format-advocate.md'),
  judgeFormat: read('prompts/format-judge.md'),
  profile: (file: string) => read(`prompts/${file}`),
};

const nameOf = (input: AgentInput) => {
  const known = ['Jon Snow', 'Tyrion Lannister', 'Daenerys Targaryen', 'Grey Worm', 'Judge A', 'Judge B', 'Judge C'];
  return known.find((name) => input.system.startsWith(`# ${name}`)) ?? 'unknown';
};
const advocateAnswer = (name: string) =>
  `## Position\n\nPosition of ${name}.\n\n## Argument\n\n- One.\n- Two.\n- Three.\n\n## Strongest point against you\n\nAgainst.\n\n## Doubt\n\nDoubt.\n\n## Closing\n\nClosing of ${name}.`;
const judgeAnswer = (name: string, verdict = 'JUSTIFIED') =>
  `## Verdict\n\n${verdict}\n\n## Main principle\n\nPrinciple.\n\n## Reasons\n\n- Ruling of ${name}, first.\n- Second.\n\n## Strongest objection\n\nObjection.\n\n## Doubt\n\nDoubt.`;

function fakeClient(answer: (name: string, input: AgentInput) => string, costUsd = 0) {
  const inputs: AgentInput[] = [];
  const client: ModelClient = async (input) => {
    inputs.push(input);
    const name = nameOf(input);
    return { text: answer(name, input), model: 'fake/model', tokensIn: 10, tokensOut: 5, costUsd, seconds: 0.5 };
  };
  return { client, inputs };
}
const answers = (name: string) => (name.startsWith('Judge') ? judgeAnswer(name) : advocateAnswer(name));

test('the profiles name each agent so the fake client can tell them apart', () => {
  for (const file of ['advocate-jon-snow.md', 'advocate-grey-worm.md', 'judge-a-kant.md', 'judge-c-arendt.md']) {
    expect(nameOf({ system: prompts.profile(file), user: '' })).not.toBe('unknown');
  }
});

test('runs 4 advocates and then 3 judges, one call each', async () => {
  const { client } = fakeClient(answers);
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  expect(result.arguments.map((a) => a.advocate.name)).toEqual(['Jon Snow', 'Daenerys Targaryen', 'Tyrion Lannister', 'Grey Worm']);
  expect(result.verdicts.map((v) => v.judge.name)).toEqual(['Judge A', 'Judge B', 'Judge C']);
  expect(result.calls.slice(0, 4).every((call) => !call.agent.startsWith('Judge'))).toBe(true);
  expect(result.calls).toHaveLength(7);
});

test('no judge input contains another judge output', async () => {
  const { client } = fakeClient(answers);
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  const judgeCalls = result.calls.filter((call) => call.agent.startsWith('Judge'));
  for (const call of judgeCalls) {
    for (const other of judgeCalls.filter((c) => c.agent !== call.agent)) {
      expect(`${call.input.system}\n${call.input.user}`).not.toContain(other.reply.text);
      expect(`${call.input.system}\n${call.input.user}`).not.toContain(`Ruling of ${other.agent}`);
    }
    for (const { text } of result.arguments) expect(call.input.user).toContain(text);
  }
});

test('a wrong answer is asked again and both calls are counted', async () => {
  let first = true;
  const { client } = fakeClient((name) => {
    if (name === 'Judge B' && first) {
      first = false;
      return judgeAnswer(name, 'I lean towards JUSTIFIED');
    }
    return answers(name);
  });
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  expect(result.calls.filter((call) => call.agent === 'Judge B')).toHaveLength(2);
  expect(result.verdicts[1]!.text).toContain('## Verdict\n\nJUSTIFIED');
});

test('stops before the next call once the cost limit is passed', async () => {
  const { client, inputs } = fakeClient(answers, 0.01);
  const stopped = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 }).catch((error) => error);
  expect(stopped).toBeInstanceOf(TribunalStopped);
  expect(stopped.message).toContain('The cost limit of 0 USD was passed');
  expect(inputs.length).toBeLessThan(7);
  expect(stopped.calls).toHaveLength(inputs.length);
  expect(JSON.parse(promptsLogJson(stopped))[0].answer).toContain('## Position');
});

test('the protocol keeps the 3 verdicts apart and never counts them', async () => {
  const { client } = fakeClient((name) => (name === 'Judge B' ? judgeAnswer(name, 'NOT JUSTIFIED') : answers(name)));
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  const protocol = protocolMarkdown(result);
  expect(protocol).toContain(`**Question:** ${sheet.question}`);
  expect(protocol).toContain('TRB-JS-001');
  expect(protocol).toContain('**Model:** fake/model. **Temperature:** default.');
  const order = ['## Arguments', '### Jon Snow (Defense)', '### Grey Worm (Prosecution)', '## Verdicts', '### Judge A', '### Judge B', '### Judge C'];
  const positions = order.map((heading) => protocol.indexOf(heading));
  expect(positions.every((position) => position >= 0)).toBe(true);
  expect(positions).toEqual([...positions].sort((a, b) => a - b));
  expect(protocol).toContain('#### Verdict\n\nNOT JUSTIFIED');
  expect(protocol).not.toMatch(/\b(of 3|majority|overall|in total)\b/i);
});

test('the protocol points to the fact check only when there is one, and keeps every verdict as it was', async () => {
  const { client } = fakeClient(answers);
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  const plain = protocolMarkdown(result);
  const withFacts = protocolMarkdown(result, { factCheck: true });
  expect(plain).not.toContain('facts.md');
  expect(withFacts).toContain('**Fact check:** notes on each answer are in `facts.md`. They change no answer and no verdict.');
  expect(withFacts.replace(/\*\*Fact check:\*\*[^\n]*\n\n/, '')).toBe(plain);
});

test('the budget lists every call with its totals, and the log keeps every input', async () => {
  const { client } = fakeClient(answers);
  const result = await runTribunal({ sheet, prompts, client, costLimitUsd: 0 });
  const budget = JSON.parse(budgetJson(result));
  expect(budget.calls).toHaveLength(7);
  expect(budget.calls[0]).toEqual({ agent: expect.any(String), model: 'fake/model', tokensIn: 10, tokensOut: 5, costUsd: 0, seconds: 0.5 });
  expect(budget.totals).toEqual({ calls: 7, tokensIn: 70, tokensOut: 35, costUsd: 0, seconds: 3.5 });
  const log = JSON.parse(promptsLogJson(result));
  expect(log.map((entry: { agent: string }) => entry.agent)).toEqual(result.calls.map((call) => call.agent));
  expect(log[0].user).toContain(sheet.text.trim());
});

test('the budget shows how many times a call was sent again, when the client reports it', () => {
  const input = { system: 's', user: 'u' };
  const reply = { text: 't', model: 'fake/model', tokensIn: 1, tokensOut: 1, costUsd: 0, seconds: 1, retries: 2 };
  const budget = JSON.parse(budgetJson({ calls: [{ agent: 'Judge A', input, reply }] }));
  expect(budget.calls[0].retries).toBe(2);
});
