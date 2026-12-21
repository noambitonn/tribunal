export interface Advocate {
  readonly name: string;
  readonly side: 'Defense' | 'Prosecution';
  readonly promptFile: string;
}

export interface Judge {
  readonly name: string;
  readonly promptFile: string;
}

/** In speaking order: the sides alternate. */
export const ADVOCATES: readonly Advocate[] = [
  { name: 'Jon Snow', side: 'Defense', promptFile: 'advocate-jon-snow.md' },
  { name: 'Daenerys Targaryen', side: 'Prosecution', promptFile: 'advocate-daenerys-targaryen.md' },
  { name: 'Tyrion Lannister', side: 'Defense', promptFile: 'advocate-tyrion-lannister.md' },
  { name: 'Grey Worm', side: 'Prosecution', promptFile: 'advocate-grey-worm.md' },
];

export const JUDGES: readonly Judge[] = [
  { name: 'Judge A', promptFile: 'judge-a-kant.md' },
  { name: 'Judge B', promptFile: 'judge-b-mill.md' },
  { name: 'Judge C', promptFile: 'judge-c-arendt.md' },
];
