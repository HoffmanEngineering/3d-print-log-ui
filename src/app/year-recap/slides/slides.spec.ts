import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';

import { AchievementService } from '../../core/services/achievement.service';
import { AchievementCategory } from '../../core/types/achievement';
import { YearRecap } from '../../core/types/year-recap';
import { PERSONAS, PersonaKey } from '../personas';
import { fullStats, lightStats, recap } from '../testing/recap-fixtures';
import { BadgesSlideComponent } from './badges-slide/badges-slide.component';
import { CommunitySlideComponent } from './community-slide/community-slide.component';
import { FailuresSlideComponent } from './failures-slide/failures-slide.component';
import { HighlightsSlideComponent } from './highlights-slide/highlights-slide.component';
import { IntroSlideComponent } from './intro-slide/intro-slide.component';
import { PaletteSlideComponent } from './palette-slide/palette-slide.component';
import { PersonaSlideComponent } from './persona-slide/persona-slide.component';
import { comparisonLine, hourLabel, mass } from './recap-format';
import { RhythmSlideComponent } from './rhythm-slide/rhythm-slide.component';
import { TotalsSlideComponent } from './totals-slide/totals-slide.component';

const CATALOG = {
  version: 1,
  hiddenCount: 1,
  families: [
    {
      key: 'prints-logged',
      category: AchievementCategory.Milestones,
      glyph: 'numeral',
      title: 'Prints logged',
      hintOrder: 1,
      tiers: [10, 25, 50].map((threshold, i) => ({
        tier: i + 1,
        threshold,
        description: '',
        rarityPercent: null,
      })),
    },
  ],
};

function render<T>(type: Type<T>, value: YearRecap, layout?: 'page') {
  TestBed.configureTestingModule({
    imports: [type],
    providers: [
      { provide: AchievementService, useValue: { catalog: () => of(CATALOG) } },
    ],
  });
  const fixture = TestBed.createComponent(type);
  fixture.componentRef.setInput('recap', value);
  if (layout) fixture.componentRef.setInput('layout', layout);
  fixture.detectChanges();
  const el = fixture.nativeElement as HTMLElement;
  return { el, text: el.textContent!.replace(/\s+/g, ' ') };
}

describe('recap slides', () => {
  it('intro names the year', () => {
    expect(render(IntroSlideComponent, recap()).text).toContain(
      'Your year in prints'
    );
  });

  it('totals compares the filament to a landmark', () => {
    const { text } = render(TotalsSlideComponent, recap());
    expect(text).toContain('142');
    expect(text).toContain("That's 2.2 Golden Gate Bridges of filament.");
    expect(text).toContain('18.3 kg');
    expect(text).toContain('6,020 m');
  });

  it('totals shows resin and no comparison for a resin-only year', () => {
    const { text } = render(
      TotalsSlideComponent,
      recap({
        stats: fullStats({
          filamentGrams: 0,
          filamentMeters: 0,
          filamentMl: 950,
        }),
      })
    );
    expect(text).toContain('950 mL');
    expect(text).not.toContain('of filament');
  });

  it('rhythm names the busiest month and hour, and draws twelve bars', () => {
    const { el, text } = render(RhythmSlideComponent, recap());
    expect(text).toContain('November was your busiest month.');
    expect(text).toContain('around 9 p.m.');
    expect(el.querySelectorAll('.bar').length).toBe(12);
    expect(el.querySelector('.bar--busiest .initial')?.textContent).toBe('N');
  });

  it('palette paints each color from its hex', () => {
    const { el, text } = render(PaletteSlideComponent, recap());
    expect(text).toContain('9');
    const bands = el.querySelectorAll<HTMLElement>('.band');
    expect(bands.length).toBe(8);
    expect(bands[0].style.backgroundColor).toBe('rgb(31, 111, 235)');
    expect(text).toContain('Galaxy Blue');
  });

  it('highlights wraps a 60-character printer name instead of overflowing', () => {
    const name = 'A'.repeat(60);
    const { el } = render(
      HighlightsSlideComponent,
      recap({
        stats: fullStats({ topPrinter: { name, prints: 3, hours: 2 } }),
      })
    );
    el.style.inlineSize = '320px';
    const lead = el.querySelector('.lead') as HTMLElement;
    expect(lead.textContent).toContain(name);
    expect(getComputedStyle(el).overflowWrap).toBe('anywhere');
    expect(lead.scrollWidth).toBeLessThanOrEqual(el.clientWidth);
  });

  it('failures: "{count} failures, 0 surrendered" and the half-year line', () => {
    const { text } = render(FailuresSlideComponent, recap());
    expect(text).toContain('11');
    expect(text).toContain('failures, 0 surrendered');
    expect(text).toContain(
      'went from 88% in the first half of the year to 95%'
    );
    expect(text).toContain('Ender 3 V3');
  });

  it('failures leaves out the half-year line when a half has too few prints', () => {
    const { text } = render(
      FailuresSlideComponent,
      recap({ stats: fullStats({ successRateH1: null }) })
    );
    expect(text).not.toContain('success rate');
  });

  it('badges resolve from the catalog, unknown keys show as hidden', () => {
    const { el, text } = render(BadgesSlideComponent, recap());
    expect(el.querySelectorAll('app-achievement-badge').length).toBe(2);
    expect(text).toContain('Prints logged');
    expect(text).toContain('Hidden badge');
  });

  it('badges wait for the catalog instead of showing every badge as hidden', () => {
    const catalog = new Subject<typeof CATALOG>();
    TestBed.configureTestingModule({
      imports: [BadgesSlideComponent],
      providers: [
        { provide: AchievementService, useValue: { catalog: () => catalog } },
      ],
    });
    const fixture = TestBed.createComponent(BadgesSlideComponent);
    fixture.componentRef.setInput('recap', recap());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-achievement-badge').length).toBe(0);
    expect(el.textContent).not.toContain('Hidden badge');
    expect(el.textContent).toContain('earned this year');

    catalog.next(CATALOG);
    fixture.detectChanges();
    expect(el.querySelectorAll('app-achievement-badge').length).toBe(2);
  });

  it('badges leave out the list when the catalog fails to load', () => {
    TestBed.configureTestingModule({
      imports: [BadgesSlideComponent],
      providers: [
        {
          provide: AchievementService,
          useValue: { catalog: () => throwError(() => new Error('offline')) },
        },
      ],
    });
    const fixture = TestBed.createComponent(BadgesSlideComponent);
    fixture.componentRef.setInput('recap', recap());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('app-achievement-badge').length).toBe(0);
    expect(el.textContent).toContain('earned this year');
  });

  it('persona shows the purist title and its art', () => {
    const { el, text } = render(PersonaSlideComponent, recap());
    expect(text).toContain('PETG Purist');
    expect(el.querySelector('img')?.getAttribute('src')).toContain(
      'assets/year-recap/personas/material-purist.svg'
    );
  });

  it('persona speaks about the maker, not to them, on the public page', () => {
    for (const key of Object.keys(PERSONAS)) {
      TestBed.resetTestingModule();
      const { text } = render(
        PersonaSlideComponent,
        recap({ persona: key }),
        'page'
      );
      expect(text, key).not.toMatch(/you(r)?/i);
      expect(text, key).toContain(PERSONAS[key as PersonaKey].pageDescription);
    }
    TestBed.resetTestingModule();
    const story = render(
      PersonaSlideComponent,
      recap({ persona: 'marathoner' })
    );
    expect(story.text).toContain(PERSONAS.marathoner.description);
  });

  it('community: together line and percentiles only when present', () => {
    const { text } = render(CommunitySlideComponent, recap());
    expect(text).toContain('Together, 4,210 makers printed 61,400 kg.');
    expect(text).toContain('top 5% by print hours');
    expect(text).toContain('top 10% by prints logged');

    TestBed.resetTestingModule();
    const light = render(
      CommunitySlideComponent,
      recap({ stats: lightStats() }),
      'page'
    );
    expect(light.text).not.toContain('top');
    expect(light.el.classList).toContain('slide--page');
  });
});

describe('recap formatting', () => {
  it('describes a short year as a share of a football field', () => {
    expect(comparisonLine({ label: 'football field', multiple: 0.44 })).toBe(
      "That's 44% of a football field of filament."
    );
    expect(comparisonLine({ label: 'marathon', multiple: 1 })).toBe(
      "That's one marathon of filament."
    );
    expect(comparisonLine(null)).toBeNull();
  });

  it('labels hours and masses', () => {
    expect(hourLabel(0)).toBe('midnight');
    expect(hourLabel(12)).toBe('noon');
    expect(hourLabel(7)).toBe('7 a.m.');
    expect(hourLabel(null)).toBeNull();
    expect(mass(120)).toBe('120 g');
  });
});
