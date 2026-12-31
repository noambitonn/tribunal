import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseChargeSheet } from '../src/charge-sheet.ts';
import { checkFacts, factCheckInput, savedAnswers } from '../src/fact-check.ts';
import type { AgentInput } from '../src/messages.ts';
import type { ModelClient } from '../src/model-client.ts';
import { factsMarkdown } from '../src/run-files.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const sheet = parseChargeSheet(read('cases/TRB-JS-001.md'));
const prompt = read('prompts/fact-check.md');
const answers = [
  { agent: 'Jon Snow', text: 'Daenerys refused Tyrion’s plea for mercy (fact 5).' },
  { agent: 'Judge B', text: '## Verdict\n\nJUSTIFIED\n\n## Reasons\n\n- Hundreds of thousands were killed.' },
];

function fakeClient(reply: (input: AgentInput) => string, costUsd = 0) {
  const inputs: AgentInput[] = [];
  const client: ModelClient = async (input) => {
    inputs.push(input);
    return { text: reply(input), model: 'fake/model', tokensIn: 10, tokensOut: 5, costUsd, seconds: 0.5 };
  };
  return { client, inputs };
}

test('the input holds the fact-check prompt, the whole charge sheet and the one answer to check', () => {
  const input = factCheckInput(prompt, sheet, answers[0]!);
  expect(input.system).toBe(prompt);
  expect(input.user).toContain(sheet.text);
  expect(input.user).toContain('<answer by="Jon Snow">\nDaenerys refused Tyrion’s plea for mercy (fact 5).\n</answer>');
  expect(input.user).not.toContain('Hundreds of thousands');
});

test('asks once for each answer and keeps the notes next to the agent they belong to', async () => {
  const { client, inputs } = fakeClient((input) => (input.user.includes('by="Judge B"') ? '- **Contradicts the charge sheet:** "Hundreds of thousands"' : 'No problems found.'));
  const { notes, calls } = await checkFacts({ answers, sheet, prompt, client, costLimitUsd: 0 });
  expect(inputs).toHaveLength(2);
  expect(notes).toEqual([
    { agent: 'Jon Snow', notes: 'No problems found.' },
    { agent: 'Judge B', notes: '- **Contradicts the charge sheet:** "Hundreds of thousands"' },
  ]);
  expect(calls.map((call) => call.agent).sort()).toEqual(['Fact check: Jon Snow', 'Fact check: Judge B']);
});

test('a failed check becomes a note and never stops the run', async () => {
  const client: ModelClient = async (input) => {
    if (input.user.includes('by="Jon Snow"')) throw new Error('Gemini error 503: high demand');
    return { text: 'No problems found.', model: 'fake/model', tokensIn: 1, tokensOut: 1, costUsd: 0, seconds: 0.1 };
  };
  const { notes, calls } = await checkFacts({ answers, sheet, prompt, client, costLimitUsd: 0 });
  expect(notes[0]).toEqual({ agent: 'Jon Snow', notes: 'The fact check could not be made: Gemini error 503: high demand' });
  expect(notes[1]!.notes).toBe('No problems found.');
  expect(calls).toHaveLength(1);
});

test('asks nothing once the run has passed the cost limit', async () => {
  const { client, inputs } = fakeClient(() => 'No problems found.');
  const { notes } = await checkFacts({ answers, sheet, prompt, client, costLimitUsd: 0, spentUsd: 0.01 });
  expect(inputs).toHaveLength(0);
  expect(notes.every((note) => note.notes.startsWith('The fact check could not be made: the cost limit of 0 USD was passed'))).toBe(true);
});

test('takes the kept answer of each agent from a saved log, and leaves earlier fact checks out', () => {
  const log = JSON.stringify([
    { agent: 'Judge B', answer: 'rejected' },
    { agent: 'Jon Snow', answer: 'argument' },
    { agent: 'Judge B', answer: 'kept' },
    { agent: 'Fact check: Jon Snow', answer: 'No problems found.' },
  ]);
  expect(savedAnswers(log)).toEqual([
    { agent: 'Judge B', text: 'kept' },
    { agent: 'Jon Snow', text: 'argument' },
  ]);
});

test('facts.md gives each agent its own section and says the notes change nothing', () => {
  const text = factsMarkdown('TRB-JS-001', [
    { agent: 'Jon Snow', notes: 'No problems found.' },
    { agent: 'Judge B', notes: '- **Contradicts the charge sheet:** "Hundreds of thousands"' },
  ], 'runs/earlier');
  expect(text).toContain('# Fact check of case TRB-JS-001');
  expect(text).toContain('**Answers:** from `runs/earlier`.');
  expect(text).toContain('They change no answer and no verdict.');
  expect(text.indexOf('## Jon Snow')).toBeLessThan(text.indexOf('## Judge B'));
  expect(text).not.toMatch(/\b(of 3|majority|overall|in total)\b/i);
});
