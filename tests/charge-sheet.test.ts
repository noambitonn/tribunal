import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { parseChargeSheet } from '../src/charge-sheet.ts';

const text = readFileSync(new URL('../cases/TRB-JS-001.md', import.meta.url), 'utf8');

const withoutSection = (name: string) =>
  text.replace(new RegExp(`## ${name}\\n[\\s\\S]*?(?=\\n## )`), '');
const withEmptySection = (name: string) =>
  text.replace(new RegExp(`(## ${name}\\n)[\\s\\S]*?(?=\\n## )`), '$1');

test('reads the real charge sheet', () => {
  const sheet = parseChargeSheet(text);
  expect(sheet.caseId).toBe('TRB-JS-001');
  expect(sheet.question).toMatch(/^Was Jon Snow justified in killing Daenerys Targaryen on purpose\?/);
  expect(sheet.allowedVerdicts).toEqual(['JUSTIFIED', 'NOT JUSTIFIED']);
  expect(sheet.text).toBe(text);
});

test('reads a file with Windows line endings', () => {
  const sheet = parseChargeSheet(text.replaceAll('\n', '\r\n'));
  expect(sheet.caseId).toBe('TRB-JS-001');
  expect(sheet.allowedVerdicts).toEqual(['JUSTIFIED', 'NOT JUSTIFIED']);
});

test.each(['Case ID', 'Question', 'Allowed verdicts'])('stops when "%s" is missing', (name) => {
  expect(() => parseChargeSheet(withoutSection(name))).toThrow(`no "${name}" field`);
});

test.each(['Case ID', 'Question', 'Allowed verdicts'])('stops when "%s" is empty', (name) => {
  expect(() => parseChargeSheet(withEmptySection(name))).toThrow(`no "${name}" field`);
});

test('stops on an empty file', () => {
  expect(() => parseChargeSheet('')).toThrow('no "Case ID" field');
});
