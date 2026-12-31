import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseChargeSheet } from './charge-sheet.ts';
import type { SpeakingOrder } from './messages.ts';
import { checkFacts, savedAnswers } from './fact-check.ts';
import { createModelClient, isProvider, keyName } from './model-client.ts';
import { budgetJson, factsMarkdown, promptsLogJson, protocolMarkdown } from './run-files.ts';
import { savedArguments } from './saved-run.ts';
import { runTribunal, TribunalStopped } from './tribunal.ts';

interface Config {
  readonly provider?: string;
  readonly model: string;
  readonly costLimitUsd: number;
  readonly timeoutSeconds: number;
  readonly temperature?: number;
  /** The model for the fact check, from the same provider. The model of the run when left out. */
  readonly factCheckModel?: string;
}

const USAGE = [
  'Usage: npm run tribunal -- cases/TRB-JS-001.md [--order normal|reversed] [--arguments-from runs/<folder>] [--check-facts runs/<folder>]',
  '  --order           the order in which the judges read the arguments (normal by default)',
  '  --arguments-from  reuse the arguments of an earlier run and ask only the judges',
  '  --check-facts     only check the facts in the answers of an earlier run',
].join('\n');

const [casePath, ...flags] = process.argv.slice(2);
const flag = (name: string) => {
  const index = flags.indexOf(name);
  return index === -1 ? undefined : flags[index + 1];
};
const order = (flag('--order') ?? 'normal') as SpeakingOrder;
const argumentsFrom = flag('--arguments-from');
const factsOf = flag('--check-facts');
const known = new Set(['--order', '--arguments-from', '--check-facts']);
const badFlag = flags.some((value, index) => index % 2 === 0 && !known.has(value)) || flags.length % 2 === 1;
if (!casePath || casePath.startsWith('--') || badFlag || !['normal', 'reversed'].includes(order) || (factsOf && (argumentsFrom || flag('--order')))) {
  console.error(USAGE);
  process.exit(1);
}

try {
  const sheet = parseChargeSheet(readFileSync(casePath, 'utf8'));
  const config = JSON.parse(readFileSync('tribunal.config.json', 'utf8')) as Config;
  const prompt = (file: string) => readFileSync(join('prompts', file), 'utf8');
  const provider = config.provider ?? 'openrouter';
  if (!isProvider(provider)) throw new Error(`Unknown provider "${provider}" in tribunal.config.json. Use openrouter or gemini.`);
  const clientFor = (model: string) =>
    createModelClient({
      provider,
      apiKey: process.env[keyName(provider)],
      model,
      timeoutMs: config.timeoutSeconds * 1000,
      temperature: config.temperature,
    });
  const client = clientFor(config.model);
  const factCheckModel = config.factCheckModel ?? config.model;
  const factCheckClient = clientFor(factCheckModel);

  const factCheck = (answers: Parameters<typeof checkFacts>[0]['answers'], spentUsd = 0) =>
    checkFacts({ answers, sheet, prompt: prompt('fact-check.md'), client: factCheckClient, costLimitUsd: config.costLimitUsd, spentUsd });

  if (factsOf) {
    console.log(`Case ${sheet.caseId}: checking the facts in the answers of ${factsOf}, with ${factCheckModel}.`);
    const facts = await factCheck(savedAnswers(readFileSync(join(factsOf, 'prompts.log.json'), 'utf8')));
    const folder = newRunFolder('-facts');
    writeFileSync(join(folder, 'facts.md'), factsMarkdown(sheet.caseId, facts.notes, factsOf));
    writeFileSync(join(folder, 'budget.json'), budgetJson(facts));
    writeFileSync(join(folder, 'prompts.log.json'), promptsLogJson(facts));
    console.log(`Done: ${folder}/facts.md`);
    process.exit(0);
  }

  const saved = argumentsFrom
    ? { from: argumentsFrom, arguments: savedArguments(readFileSync(join(argumentsFrom, 'prompts.log.json'), 'utf8')) }
    : undefined;

  const who = saved ? `3 judges on the arguments of ${argumentsFrom}` : '4 advocates, then 3 judges';
  console.log(`Case ${sheet.caseId}: asking ${who}, in ${order} order, with ${config.model}, temperature ${config.temperature ?? 'default'}.`);
  console.log('This usually takes several minutes. Nothing is printed until it ends.');
  const result = await runTribunal({
    sheet,
    client,
    order,
    savedArguments: saved,
    costLimitUsd: config.costLimitUsd,
    prompts: { advocateFormat: prompt('format-advocate.md'), judgeFormat: prompt('format-judge.md'), profile: prompt },
  });

  const answers = [
    ...result.arguments.map(({ advocate, text }) => ({ agent: advocate.name, text })),
    ...result.verdicts.map(({ judge, text }) => ({ agent: judge.name, text })),
  ];
  const spent = result.calls.reduce((total, call) => total + call.reply.costUsd, 0);
  const facts = await factCheck(answers, spent);
  const calls = { calls: [...result.calls, ...facts.calls] };

  const folder = newRunFolder('');
  writeFileSync(join(folder, 'protocol.md'), protocolMarkdown(result, { factCheck: true }));
  writeFileSync(join(folder, 'facts.md'), factsMarkdown(sheet.caseId, facts.notes));
  writeFileSync(join(folder, 'budget.json'), budgetJson(calls));
  writeFileSync(join(folder, 'prompts.log.json'), promptsLogJson(calls));
  console.log(`Done: ${folder}/protocol.md`);
} catch (error) {
  console.error(`The run stopped: ${(error as Error).message}`);
  if (error instanceof TribunalStopped && error.calls.length > 0) {
    const folder = newRunFolder('-stopped');
    writeFileSync(join(folder, 'budget.json'), budgetJson(error));
    writeFileSync(join(folder, 'prompts.log.json'), promptsLogJson(error));
    console.error(`The calls made so far are in ${folder}`);
  }
  process.exit(1);
}

function newRunFolder(suffix: string): string {
  const folder = join('runs', new Date().toISOString().slice(0, 19).replaceAll(':', '-') + suffix);
  mkdirSync(folder, { recursive: true });
  return folder;
}
