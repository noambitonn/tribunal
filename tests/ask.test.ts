import { expect, test } from 'vitest';
import { askAgent } from '../src/ask.ts';
import type { AgentInput } from '../src/messages.ts';

const input = { system: 'Instructions.', user: 'Material.' };
const problems = (answer: string) => (answer === 'good' ? [] : ['"Doubt" is empty.']);

function fakeClient(...answers: string[]) {
  const inputs: AgentInput[] = [];
  const client = async (received: AgentInput) => {
    inputs.push(received);
    return { text: answers.shift()!, model: 'fake', tokensIn: 1, tokensOut: 1, costUsd: 0, seconds: 0 };
  };
  return { client, inputs };
}

test('asks once when the answer is in the right format', async () => {
  const { client, inputs } = fakeClient('good');
  const answer = await askAgent('Judge A', client, input, problems);
  expect(answer.text).toBe('good');
  expect(answer.exchanges).toHaveLength(1);
  expect(inputs).toEqual([input]);
});

test('asks again with a reminder that names the problem, and keeps both calls', async () => {
  const { client, inputs } = fakeClient('bad', 'good');
  const answer = await askAgent('Judge A', client, input, problems);
  expect(answer.text).toBe('good');
  expect(answer.exchanges.map((exchange) => exchange.reply.text)).toEqual(['bad', 'good']);
  expect(answer.exchanges.map((exchange) => exchange.input)).toEqual(inputs);
  expect(inputs[1]!.system).toBe(input.system);
  expect(inputs[1]!.user).toContain(input.user);
  expect(inputs[1]!.user).toContain('"Doubt" is empty.');
});

test('stops after the second wrong answer and names the agent', async () => {
  const { client, inputs } = fakeClient('bad', 'bad', 'good');
  await expect(askAgent('Judge A', client, input, problems)).rejects.toThrow(
    'Judge A answered in the wrong format twice. "Doubt" is empty.',
  );
  expect(inputs).toHaveLength(2);
});
