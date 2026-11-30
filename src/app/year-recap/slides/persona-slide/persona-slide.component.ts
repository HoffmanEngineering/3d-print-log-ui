import { NgOptimizedImage } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed } from '@angular/core';

import { persona, personaTitle } from '../../personas';
import { RecapSlideBase } from '../recap-slide-base';

@Component({
  selector: 'app-recap-persona-slide',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgOptimizedImage],
  styleUrl: '../slide.scss',
  styles: `
    .art {
      inline-size: clamp(9rem, 45cqi, 15rem);
      block-size: auto;
      aspect-ratio: 1;
    }
  `,
  template: `
    <p class="context">
      {{ isPage() ? '' : 'Your ' }}{{ recap().year }} persona
    </p>
    <img
      class="art"
      [ngSrc]="'/' + art().art"
      width="240"
      height="240"
      alt=""
      data-cy="recap-persona-art"
    />
    <h2 class="lead">{{ title() }}</h2>
    <p class="body">
      {{ isPage() ? art().pageDescription : art().description }}
    </p>
  `,
})
export class PersonaSlideComponent extends RecapSlideBase {
  protected readonly art = computed(() => persona(this.recap().persona));
  protected readonly title = computed(() =>
    personaTitle(this.recap().persona, this.stats().topMaterial?.label ?? null)
  );
}
