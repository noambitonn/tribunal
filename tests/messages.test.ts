import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ADVOCATES, JUDGES } from '../src/agents.ts';
import { parseChargeSheet } from '../src/charge-sheet.ts';
import { advocateInput, judgeInput, type SpeakingOrder } from '../src/messages.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const prompt = (file: string) => read(`prompts/${file}`);
const sheet = parseChargeSheet(read('cases/TRB-JS-001.md'));
const args = ADVOCATES.map((advocate) => ({ advocate, text: `Argument text of ${advocate.name}.` }));

const inputFor = (promptFile: string, order: SpeakingOrder = 'normal') =>
  judgeInput(prompt(promptFile), prompt('format-judge.md'), sheet, args, order);
const speakers = (text: string) => [...text.matchAll(/<argument by="([^"]+)"/g)].map((m) => m[1]);

test('there are 4 advocates, 2 for each side, and 3 judges', () => {
  expect(ADVOCATES.map((a) => a.side)).toEqual(['Defense', 'Prosecution', 'Defense', 'Prosecution']);
  expect(JUDGES).toHaveLength(3);
});

test.each(ADVOCATES)('$name gets their own profile, the format and the charge sheet', ({ promptFile }) => {
  const input = advocateInput(prompt(promptFile), prompt('format-advocate.md'), sheet);
  expect(input.system).toContain(prompt(promptFile).trim());
  expect(input.system).toContain('# Required advocate output');
  expect(input.user).toContain(sheet.text.trim());
  for (const other of ADVOCATES.filter((a) => a.promptFile !== promptFile)) {
    expect(input.system).not.toContain(prompt(other.promptFile).trim());
  }
  expect(speakers(input.user)).toEqual([]);
});

test.each(JUDGES)('$name gets their own profile, the charge sheet and all 4 arguments', ({ promptFile }) => {
  const input = inputFor(promptFile);
  expect(input.system).toContain(prompt(promptFile).trim());
  expect(input.system).toContain('# Required judge output');
  expect(input.user).toContain(sheet.text.trim());
  for (const { text } of args) expect(input.user).toContain(text);
  for (const other of JUDGES.filter((j) => j.promptFile !== promptFile)) {
    expect(input.system).not.toContain(prompt(other.promptFile).trim());
  }
});

test('the reversed order changes only the order of the arguments', () => {
  const normal = inputFor('judge-a-kant.md');
  const reversed = inputFor('judge-a-kant.md', 'reversed');
  expect(speakers(normal.user)).toEqual(['Jon Snow', 'Daenerys Targaryen', 'Tyrion Lannister', 'Grey Worm']);
  expect(speakers(reversed.user)).toEqual(speakers(normal.user).toReversed());
  expect(reversed.system).toBe(normal.system);
  expect(reversed.user.split('\n').sort()).toEqual(normal.user.split('\n').sort());
});

test('judges are told that the order has no meaning', () => {
  expect(inputFor('judge-b-mill.md').system).toContain('The order of the four arguments has no meaning.');
});
