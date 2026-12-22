import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseChargeSheet } from './charge-sheet.ts';
import { createOpenRouterClient } from './model-client.ts';
import { budgetJson, promptsLogJson, protocolMarkdown } from './run-files.ts';
import { runTribunal, TribunalStopped } from './tribunal.ts';

interface Config {
  readonly model: string;
  readonly costLimitUsd: number;
  readonly timeoutSeconds: number;
}

const casePath = process.argv[2];
if (!casePath) {
  console.error('Usage: npm run tribunal -- cases/TRB-JS-001.md');
  process.exit(1);
}

try {
  const sheet = parseChargeSheet(readFileSync(casePath, 'utf8'));
  const config = JSON.parse(readFileSync('tribunal.config.json', 'utf8')) as Config;
  const prompt = (file: string) => readFileSync(join('prompts', file), 'utf8');
  const client = createOpenRouterClient({
    apiKey: process.env.OPENROUTER_API_KEY,
    model: config.model,
    timeoutMs: config.timeoutSeconds * 1000,
  });

  console.log(`Case ${sheet.caseId}: asking 4 advocates, then 3 judges, with ${config.model}.`);
  const result = await runTribunal({
    sheet,
    client,
    costLimitUsd: config.costLimitUsd,
    prompts: { advocateFormat: prompt('format-advocate.md'), judgeFormat: prompt('format-judge.md'), profile: prompt },
  });

  const folder = newRunFolder('');
  writeFileSync(join(folder, 'protocol.md'), protocolMarkdown(result));
  writeFileSync(join(folder, 'budget.json'), budgetJson(result));
  writeFileSync(join(folder, 'prompts.log.json'), promptsLogJson(result));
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
