export const ADVOCATE_HEADINGS = ['Position', 'Argument', 'Strongest point against you', 'Doubt', 'Closing'] as const;
export const JUDGE_HEADINGS = ['Verdict', 'Main principle', 'Reasons', 'Strongest objection', 'Doubt'] as const;

const ARGUMENT_POINTS = 3;
const MIN_REASONS = 2;
const MAX_CLOSING_WORDS = 120;

/** Returns what is wrong with an advocate's answer. An empty list means the format is right. */
export function advocateProblems(answer: string): string[] {
  const { sections, problems } = readSections(answer, ADVOCATE_HEADINGS);
  if (problems.length > 0) return problems;

  const points = countPoints(sections.get('Argument')!);
  if (points !== ARGUMENT_POINTS) {
    problems.push(`"Argument" must have exactly ${ARGUMENT_POINTS} points, but it has ${points}.`);
  }
  const words = sections.get('Closing')!.split(/\s+/).length;
  if (words > MAX_CLOSING_WORDS) {
    problems.push(`"Closing" must have ${MAX_CLOSING_WORDS} words or fewer, but it has ${words}.`);
  }
  return problems;
}

/** Returns what is wrong with a judge's answer. An empty list means the format is right. */
export function judgeProblems(answer: string, allowedVerdicts: readonly string[]): string[] {
  const { sections, problems } = readSections(answer, JUDGE_HEADINGS);
  if (problems.length > 0) return problems;

  if (!allowedVerdicts.includes(sections.get('Verdict')!)) {
    problems.push(`"Verdict" must be exactly ${allowedVerdicts.join(' or ')}, and nothing else.`);
  }
  const reasons = countPoints(sections.get('Reasons')!);
  if (reasons < MIN_REASONS) {
    problems.push(`"Reasons" must have at least ${MIN_REASONS} reasons, but it has ${reasons}.`);
  }
  return problems;
}

function readSections(answer: string, expected: readonly string[]) {
  const [before = '', ...parts] = `\n${answer.replaceAll('\r\n', '\n')}`.split(/\n## /);
  const found = parts.map((part) => {
    const [heading = '', ...body] = part.split('\n');
    return [heading.trim(), body.join('\n').trim()] as const;
  });
  const sections = new Map(found);
  const problems: string[] = [];

  if (before.trim()) problems.push('There is text before the first heading.');
  const headings = found.map(([heading]) => heading);
  if (headings.join('\n') !== expected.join('\n')) {
    problems.push(`The headings must be exactly: ${expected.join(', ')}. Found: ${headings.join(', ') || 'none'}.`);
  } else {
    for (const [heading, body] of found) if (!body) problems.push(`"${heading}" is empty.`);
  }
  return { sections, problems };
}

/** Counts list items or, in a section without a list, paragraphs. */
function countPoints(body: string): number {
  const items = body.match(/^(?:[-*+]|\d+[.)])\s+/gm);
  return items ? items.length : body.split(/\n\s*\n/).length;
}
