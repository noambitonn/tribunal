import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ADVOCATES } from '../src/agents.ts';
import { parseChargeSheet } from '../src/charge-sheet.ts';
import { judgeInput } from '../src/messages.ts';
import type { ModelClient } from '../src/model-client.ts';
import { protocolMarkdown } from '../src/run-files.ts';
import { savedArguments } from '../src/saved-run.ts';
import { runTribunal } from '../src/tribunal.ts';

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const sheet = parseChargeSheet(read('cases/TRB-JS-001.md'));
const args = ADVOCATES.map((advocate) => ({ advocate, text: `## Position\n\nThe view of ${advocate.name}.\n\n## Closing\n\nEnd.` }));
const logOf = (order: 'normal' | 'reversed') =>
  JSON.stringify([
    { agent: 'Jon Snow', user: 'Charge sheet only.' },
    { agent: 'Judge A', user: judgeInput('profile', 'format', sheet, args, order).user },
  ]);

test.each(['normal', 'reversed'] as const)('takes back the exact arguments from a %s run, in speaking order', (order) => {
  expect(savedArguments(logOf(order))).toEqual(args);
});

test('reads the arguments of the kept real run', () => {
  const saved = savedArguments(read('runs/2026-12-22T10-44-43/prompts.log.json'));
  expect(saved.map((a) => a.advocate.name)).toEqual(ADVOCATES.map((a) => a.name));
  expect(saved.every((a) => a.text.startsWith('## Position'))).toBe(true);
});

test('stops when an argument is missing', () => {
  const log = JSON.stringify([{ agent: 'Judge A', user: '<argument by="Jon Snow" side="Defense">\nOnly one.\n</argument>' }]);
  expect(() => savedArguments(log)).toThrow('no argument by Daenerys Targaryen');
});

test('with saved arguments only the 3 judges are asked, and the protocol says where the arguments came from', async () => {
  const asked: string[] = [];
  const client: ModelClient = async (input) => {
    asked.push(input.system.split('\n')[0]!);
    const text = `## Verdict\n\nJUSTIFIED\n\n## Main principle\n\nP.\n\n## Reasons\n\n- One.\n- Two.\n\n## Strongest objection\n\nO.\n\n## Doubt\n\nD.`;
    return { text, model: 'fake/model', tokensIn: 1, tokensOut: 1, costUsd: 0, seconds: 0 };
  };
  const prompts = { advocateFormat: '', judgeFormat: read('prompts/format-judge.md'), profile: (f: string) => read(`prompts/${f}`) };
  const result = await runTribunal({
    sheet,
    prompts,
    client,
    costLimitUsd: 0,
    order: 'reversed',
    savedArguments: { from: 'runs/earlier', arguments: args },
  });
  expect(asked.every((line) => line.startsWith('# Judge'))).toBe(true);
  expect(result.calls).toHaveLength(3);
  expect(result.calls[0]!.input.user.indexOf('by="Grey Worm"')).toBeLessThan(result.calls[0]!.input.user.indexOf('by="Jon Snow"'));
  expect(protocolMarkdown(result)).toContain('**Arguments:** reused from `runs/earlier`. Only the judges were asked in this run.');
});
