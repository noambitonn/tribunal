import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ADVOCATE_HEADINGS, JUDGE_HEADINGS, advocateProblems, judgeProblems } from '../src/answer-format.ts';

const write = (sections: Record<string, string>) =>
  Object.entries(sections).map(([heading, body]) => `## ${heading}\n\n${body}`).join('\n\n');

const advocate = {
  Position: 'The killing was justified.',
  Argument: '- **One**: a fact.\n  - a detail\n- **Two**: a fact.\n- **Three**: a fact.',
  'Strongest point against you': 'She was not attacking him.',
  Doubt: 'What she would have done next.',
  Closing: 'He acted to protect others.',
};
const judge = {
  Verdict: 'NOT JUSTIFIED',
  'Main principle': 'Public authority.',
  Reasons: '1. First reason.\n2. Second reason.',
  'Strongest objection': 'The danger was real.',
  Doubt: 'Whether arrest was possible.',
};
const verdicts = ['JUSTIFIED', 'NOT JUSTIFIED'];

test.each([
  ['prompts/format-advocate.md', ADVOCATE_HEADINGS],
  ['prompts/format-judge.md', JUDGE_HEADINGS],
])('the headings checked are the ones %s asks for', (file, headings) => {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  expect([...text.matchAll(/^## (.+)$/gm)].map((match) => match[1])).toEqual([...headings]);
});

test('accepts answers in the right format', () => {
  expect(advocateProblems(write(advocate))).toEqual([]);
  expect(judgeProblems(write(judge), verdicts)).toEqual([]);
  expect(judgeProblems(write({ ...judge, Verdict: 'JUSTIFIED' }), verdicts)).toEqual([]);
});

test('accepts points written as paragraphs', () => {
  expect(advocateProblems(write({ ...advocate, Argument: 'One.\n\nTwo.\n\nThree.' }))).toEqual([]);
});

test('rejects an extra heading, a missing heading and a wrong order', () => {
  const { Doubt, ...withoutDoubt } = advocate;
  expect(advocateProblems(write({ Evidence: 'I use the record.', ...advocate }))[0]).toContain('Found: Evidence, Position');
  expect(advocateProblems(write(withoutDoubt))).toHaveLength(1);
  expect(advocateProblems(write({ Doubt, ...withoutDoubt }))).toHaveLength(1);
});

test('rejects text before the first heading and an empty section', () => {
  expect(advocateProblems(`Here is my answer.\n\n${write(advocate)}`)).toEqual(['There is text before the first heading.']);
  expect(judgeProblems(write({ ...judge, Doubt: '' }), verdicts)).toEqual(['"Doubt" is empty.']);
});

test('rejects a wrong number of points and a closing that is too long', () => {
  expect(advocateProblems(write({ ...advocate, Argument: '- One.\n- Two.' }))[0]).toContain('it has 2');
  expect(advocateProblems(write({ ...advocate, Closing: 'word '.repeat(120) }))).toEqual([]);
  expect(advocateProblems(write({ ...advocate, Closing: 'word '.repeat(121) }))[0]).toContain('it has 121');
});

test.each(['I lean towards JUSTIFIED', 'justified', 'JUSTIFIED or NOT JUSTIFIED', 'UNDECIDED'])(
  'rejects the verdict "%s"',
  (Verdict) => {
    expect(judgeProblems(write({ ...judge, Verdict }), verdicts)[0]).toContain('"Verdict" must be exactly');
  },
);

test('rejects a judge with one reason', () => {
  expect(judgeProblems(write({ ...judge, Reasons: '- Only one.' }), verdicts)[0]).toContain('at least 2');
});
