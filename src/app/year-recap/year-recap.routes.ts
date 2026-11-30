import { Routes } from '@angular/router';

import { provideSectionProviders } from '../shared/section-providers';

/** `/year/:year`: the signed-in user's year in prints, as a story. */
export const YEAR_RECAP_ROUTES: Routes = [
  {
    path: '',
    providers: provideSectionProviders(),
    children: [
      {
        path: ':year',
        loadComponent: () =>
          import('./story/year-recap-story.component').then(
            (m) => m.YearRecapStoryComponent
          ),
      },
    ],
  },
];
