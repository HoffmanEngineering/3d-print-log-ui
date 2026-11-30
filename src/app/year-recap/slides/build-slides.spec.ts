import { community, fullStats, lightStats } from '../testing/recap-fixtures';
import { PERSONAS, personaTitle } from '../personas';
import { buildSlides } from './build-slides';

describe('buildSlides', () => {
  it('returns the full deck in order when every slide has data', () => {
    expect(buildSlides(fullStats(), community())).toEqual([
      'intro',
      'totals',
      'rhythm',
      'palette',
      'highlights',
      'failures',
      'badges',
      'persona',
      'community',
      'outro',
    ]);
  });

  it('drops the palette slide when there are no colors', () => {
    expect(buildSlides(fullStats({ palette: [] }), community())).not.toContain(
      'palette'
    );
  });

  it('drops the failures slide when there were none, or no failure data', () => {
    const none = fullStats({
      failures: {
        count: 0,
        failed: 0,
        cancelled: 0,
        partial: 0,
        worstPrinter: null,
      },
    });
    expect(buildSlides(none, community())).not.toContain('failures');
    expect(
      buildSlides(fullStats({ failures: null }), community())
    ).not.toContain('failures');
  });

  it('drops the badges slide when no badge was unlocked', () => {
    expect(buildSlides(fullStats({ badges: [] }), community())).not.toContain(
      'badges'
    );
  });

  it('drops the highlights slide without a top printer', () => {
    expect(
      buildSlides(fullStats({ topPrinter: null }), community())
    ).not.toContain('highlights');
  });

  it('drops the rhythm slide when no month has a print', () => {
    expect(
      buildSlides(fullStats({ printsByMonth: Array(12).fill(0) }), community())
    ).not.toContain('rhythm');
  });

  it('drops the community slide when there are no community totals', () => {
    const deck = buildSlides(fullStats(), null);
    expect(deck).not.toContain('community');
    expect(deck).toHaveLength(9);
  });

  it('gives a light user intro, totals, palette, persona, community, outro', () => {
    expect(buildSlides(lightStats(), community())).toEqual([
      'intro',
      'totals',
      'palette',
      'persona',
      'community',
      'outro',
    ]);
    expect(buildSlides(lightStats({ palette: [] }), null)).toEqual([
      'intro',
      'totals',
      'persona',
      'outro',
    ]);
  });
});

describe('personas', () => {
  it('builds the purist title from the top material', () => {
    expect(personaTitle('material-purist', 'PETG')).toBe('PETG Purist');
    expect(personaTitle('material-purist', null)).toBe('Material Purist');
  });

  // Production material type labels carry a description, as in "PLA (Polylactic Acid)".
  it('drops the material description from the purist title', () => {
    expect(personaTitle('material-purist', 'PLA (Polylactic Acid)')).toBe(
      'PLA Purist'
    );
    expect(
      personaTitle(
        'material-purist',
        '  PETG (Polyethylene Terephthalate Glycol)  '
      )
    ).toBe('PETG Purist');
    expect(personaTitle('material-purist', 'PLA+')).toBe('PLA+ Purist');
    expect(personaTitle('material-purist', '(Unnamed)')).toBe(
      '(Unnamed) Purist'
    );
  });

  it('titles every key and falls back to the maker', () => {
    expect(personaTitle('print-farm', null)).toBe('Print Farm Operator');
    expect(personaTitle('night-shift', 'PLA')).toBe('The Night Shift');
    expect(personaTitle('nonsense', null)).toBe('The Maker');
  });

  it('has art for all eight personas', () => {
    expect(Object.keys(PERSONAS).sort()).toEqual([
      'comeback-kid',
      'maker',
      'marathoner',
      'material-purist',
      'night-shift',
      'print-farm',
      'prototype-machine',
      'rainbow-maker',
    ]);
    for (const [key, persona] of Object.entries(PERSONAS)) {
      expect(persona.art).toBe(`assets/year-recap/personas/${key}.svg`);
      expect(persona.description.length).toBeGreaterThan(10);
    }
  });
});
