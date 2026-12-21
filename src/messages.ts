import type { Advocate } from './agents.ts';
import type { ChargeSheet } from './charge-sheet.ts';

/** What one agent receives: its instructions, then the material it works on. */
export interface AgentInput {
  readonly system: string;
  readonly user: string;
}

export interface Argument {
  readonly advocate: Advocate;
  readonly text: string;
}

export type SpeakingOrder = 'normal' | 'reversed';

export function advocateInput(profile: string, format: string, sheet: ChargeSheet): AgentInput {
  return { system: join(profile, format), user: join('# Charge sheet', sheet.text) };
}

/** Takes the advocates' arguments only, so a judge cannot be given another judge's ruling. */
export function judgeInput(
  profile: string,
  format: string,
  sheet: ChargeSheet,
  args: readonly Argument[],
  order: SpeakingOrder,
): AgentInput {
  const ordered = order === 'normal' ? args : args.toReversed();
  return {
    system: join(profile, format),
    user: join(
      '# Charge sheet',
      sheet.text,
      '# The four arguments',
      ...ordered.map(
        ({ advocate, text }) => `<argument by="${advocate.name}" side="${advocate.side}">\n${text.trim()}\n</argument>`,
      ),
    ),
  };
}

function join(...parts: readonly string[]): string {
  return parts.map((part) => part.trim()).join('\n\n');
}
