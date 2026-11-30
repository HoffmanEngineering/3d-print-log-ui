/**
 * The eight personas the API's `PersonaRules` chooses from (spec §6). The API sends only the key;
 * titles, descriptions and art live here. The email uses PNG exports of the same art
 * (`assets/email/v1/personas/<key>.png`, from `npm run email-assets`).
 */
export interface Persona {
  title: string;
  /** To the maker, in their story. */
  description: string;
  /** About the maker, on their public page, read by someone else. */
  pageDescription: string;
  /** Relative to the site root, without a leading slash. */
  art: string;
}

export type PersonaKey =
  | 'print-farm'
  | 'night-shift'
  | 'marathoner'
  | 'prototype-machine'
  | 'material-purist'
  | 'rainbow-maker'
  | 'comeback-kid'
  | 'maker';

const art = (key: PersonaKey) => `assets/year-recap/personas/${key}.svg`;

export const PERSONAS: Record<PersonaKey, Persona> = {
  'print-farm': {
    title: 'Print Farm Operator',
    description:
      'Three or more printers ran this year, and you kept them all busy.',
    pageDescription:
      'Three or more printers ran this year, and all of them stayed busy.',
    art: art('print-farm'),
  },
  'night-shift': {
    title: 'The Night Shift',
    description:
      'Half your prints started after 10 p.m. The printers never sleep.',
    pageDescription:
      'Half the prints started after 10 p.m. The printers never sleep.',
    art: art('night-shift'),
  },
  marathoner: {
    title: 'Marathoner',
    description:
      'Your average print ran longer than six hours. Patience is a skill.',
    pageDescription:
      'The average print ran longer than six hours. Patience is a skill.',
    art: art('marathoner'),
  },
  'prototype-machine': {
    title: 'Prototype Machine',
    description:
      'A hundred prints or more, most under an hour. Iterate, iterate, iterate.',
    pageDescription:
      'A hundred prints or more, most under an hour. Iterate, iterate, iterate.',
    art: art('prototype-machine'),
  },
  'material-purist': {
    title: 'Material Purist',
    description:
      'You found your material and stuck with it for most of the year.',
    pageDescription: 'One material, and loyal to it for most of the year.',
    art: art('material-purist'),
  },
  'rainbow-maker': {
    title: 'Rainbow Maker',
    description: 'Eight or more colors went through your printers this year.',
    pageDescription:
      'Eight or more colors went through the printers this year.',
    art: art('rainbow-maker'),
  },
  'comeback-kid': {
    title: 'Comeback Kid',
    description:
      'Your success rate climbed ten points or more from spring to fall.',
    pageDescription:
      'The success rate climbed ten points or more from spring to fall.',
    art: art('comeback-kid'),
  },
  maker: {
    title: 'The Maker',
    description: 'You turned ideas into objects, one layer at a time.',
    pageDescription: 'Ideas turned into objects, one layer at a time.',
    art: art('maker'),
  },
};

export function persona(key: string): Persona {
  return PERSONAS[key as PersonaKey] ?? PERSONAS.maker;
}

/** The persona's title; the purist is named for the material, as in "PETG Purist". */
export function personaTitle(key: string, topMaterial: string | null): string {
  if (key === 'material-purist') {
    const material = topMaterial ? shortMaterial(topMaterial) : '';
    return material ? `${material} Purist` : PERSONAS['material-purist'].title;
  }
  return persona(key).title;
}

/**
 * A material type label without its trailing description: "PLA (Polylactic Acid)" becomes
 * "PLA". A label that is nothing but a parenthetical is kept whole. Matches the API's
 * `PersonaRules.Title`, which titles the email and the share images.
 */
function shortMaterial(material: string): string {
  const label = material.trim();
  const open = label.indexOf(' (');
  return open > 0 && label.endsWith(')')
    ? label.slice(0, open).trimEnd()
    : label;
}
