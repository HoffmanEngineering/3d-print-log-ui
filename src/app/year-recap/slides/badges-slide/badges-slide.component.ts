import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { AchievementService } from '../../../core/services/achievement.service';
import {
  AchievementCatalog,
  AchievementCategory,
  TIER_NAMES,
} from '../../../core/types/achievement';
import { AchievementBadgeComponent } from '../../../shared/achievements/achievement-badge.component';
import { RecapSlideBase } from '../recap-slide-base';

/** More than this and the slide shows the first ones and a count of the rest. */
const MAX_SHOWN = 12;

interface ShownBadge {
  key: string;
  title: string;
  glyph: string;
  category: AchievementCategory;
  tier: number;
  oneTime: boolean;
  numeral: number | undefined;
  hidden: boolean;
}

@Component({
  selector: 'app-recap-badges-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [AchievementBadgeComponent],
  styleUrl: '../slide.scss',
  styles: `
    .badges {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(6.5rem, 1fr));
      gap: 1rem 0.75rem;
      margin: 0.5rem 0 0;
      padding: 0;
      list-style: none;
    }
    .badge {
      display: grid;
      justify-items: center;
      gap: 0.375rem;
      text-align: center;
      font-size: 0.875rem;
      line-height: 1.25;
    }
    .tier {
      display: block;
      color: var(--app-recap-muted);
      font-size: 0.8125rem;
    }
  `,
  template: `
    <p class="context">Badges unlocked</p>
    <p class="hero">{{ whole(badges().length) }}</p>
    <h2 class="lead">
      {{ badges().length === 1 ? 'badge' : 'badges' }} earned this year
    </h2>
    <ul class="badges">
      @for (badge of shown(); track badge.key) {
        <li class="badge">
          <app-achievement-badge
            [glyph]="badge.glyph"
            [category]="badge.category"
            [tier]="badge.tier"
            [oneTime]="badge.oneTime"
            [numeral]="badge.numeral"
            [hidden]="badge.hidden"
            [label]="badge.title"
            size="md"
          />
          <span
            >{{ badge.title }}
            @if (!badge.oneTime && !badge.hidden) {
              <span class="tier">{{ tierName(badge.tier) }}</span>
            }
          </span>
        </li>
      }
    </ul>
    @if (shown().length && badges().length > shown().length) {
      <p class="body">And {{ badges().length - shown().length }} more.</p>
    }
  `,
})
export class BadgesSlideComponent extends RecapSlideBase {
  // Public catalog only: the public page has no signed-in user to reveal hidden badges, and the
  // story shows a hidden badge's art without its name either way. Undefined until it answers, and
  // null if it fails: the list waits for it rather than showing every badge as hidden.
  private readonly catalog = toSignal(
    inject(AchievementService)
      .catalog()
      .pipe(catchError(() => of<AchievementCatalog | null>(null))),
    { initialValue: undefined }
  );

  protected readonly badges = computed(() => this.stats().badges ?? []);

  protected readonly shown = computed<ShownBadge[]>(() => {
    const catalog = this.catalog();
    if (!catalog) return [];
    const families = catalog.families;
    return this.badges()
      .slice(0, MAX_SHOWN)
      .map((ref) => {
        const family = families.find((f) => f.key === ref.key);
        if (!family) {
          return {
            key: ref.key,
            title: 'Hidden badge',
            glyph: 'question',
            category: AchievementCategory.Hidden,
            tier: 1,
            oneTime: true,
            numeral: undefined,
            hidden: true,
          };
        }
        const tier = Math.min(Math.max(ref.tier, 1), family.tiers.length);
        return {
          key: ref.key,
          title: family.title,
          glyph: family.glyph,
          category: family.category,
          tier,
          oneTime: family.tiers.length === 1,
          numeral: family.tiers[tier - 1]?.threshold,
          hidden: false,
        };
      });
  });

  protected tierName(tier: number): string {
    return TIER_NAMES[tier - 1] ?? '';
  }
}
