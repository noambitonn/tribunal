export interface ChargeSheet {
  readonly caseId: string;
  readonly question: string;
  readonly allowedVerdicts: readonly string[];
  /** The whole file, sent to every agent as it is. */
  readonly text: string;
}

/** Reads a charge sheet. Throws when a field the run depends on is missing or empty. */
export function parseChargeSheet(text: string): ChargeSheet {
  const fields = readFields(text);
  const required = (name: string): string => {
    const value = fields.get(name);
    if (!value) throw new Error(`The charge sheet has no "${name}" field.`);
    return value;
  };
  return {
    caseId: required('Case ID'),
    question: required('Question'),
    allowedVerdicts: required('Allowed verdicts').split(' or ').map((verdict) => verdict.trim()),
    text,
  };
}

/** Maps each "## Heading" to the text below it. */
function readFields(text: string): Map<string, string> {
  const [, ...sections] = `\n${text.replaceAll('\r\n', '\n')}`.split('\n## ');
  return new Map(
    sections.map((section) => {
      const [heading = '', ...body] = section.split('\n');
      return [heading.trim(), body.join('\n').trim()];
    }),
  );
}
