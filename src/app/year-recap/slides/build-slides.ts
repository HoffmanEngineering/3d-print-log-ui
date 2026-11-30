import {
  YearRecapCommunityStats,
  YearRecapStats,
} from '../../core/types/year-recap';

export type SlideKind =
  | 'intro'
  | 'totals'
  | 'rhythm'
  | 'palette'
  | 'highlights'
  | 'failures'
  | 'badges'
  | 'persona'
  | 'community'
  | 'outro';

/**
 * The story's slides, in order. A slide whose data is absent is left out, so the progress bar
 * only counts slides that will show. Light users (1–4 prints) get a short deck: the monthly
 * rhythm, highlights, failures and badges say little about three prints.
 */
export function buildSlides(
  stats: YearRecapStats,
  community: YearRecapCommunityStats | null
): SlideKind[] {
  const hasPalette = (stats.palette?.length ?? 0) > 0;
  const hasCommunity = community !== null;

  if (stats.isLight) {
    return [
      'intro',
      'totals',
      ...(hasPalette ? (['palette'] as const) : []),
      'persona',
      ...(hasCommunity ? (['community'] as const) : []),
      'outro',
    ];
  }

  const deck: SlideKind[] = ['intro', 'totals'];
  if ((stats.printsByMonth ?? []).some((n) => n > 0)) deck.push('rhythm');
  if (hasPalette) deck.push('palette');
  if (stats.topPrinter) deck.push('highlights');
  if ((stats.failures?.count ?? 0) > 0) deck.push('failures');
  if ((stats.badges?.length ?? 0) > 0) deck.push('badges');
  deck.push('persona');
  if (hasCommunity) deck.push('community');
  deck.push('outro');
  return deck;
}
