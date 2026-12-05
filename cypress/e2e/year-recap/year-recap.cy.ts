// The year recap story against fixtures: the recap endpoints are stubbed, so this runs whether
// or not the API has a snapshot for the test user. Arrows through every slide to the outro, sets
// a goal and makes the recap public.

const PUBLIC_URL = 'https://www.3dprintlog.com/recap/2026/abc123def4';

describe('Sliced: the year recap story', () => {
  beforeEach(() => {
    cy.login();
    cy.intercept('GET', '**/api/YearRecaps/2026', {
      fixture: 'year-recap/recap-2026.json',
    }).as('recap');
    cy.intercept('GET', '**/api/PrintGoals/2027', []).as('goals');
    cy.intercept('PUT', '**/api/PrintGoals/2027', (req) =>
      req.reply({ ...req.body, current: 0 })
    ).as('saveGoal');
    cy.intercept('PUT', '**/api/YearRecaps/2026/visibility', {
      publicUrl: PUBLIC_URL,
    }).as('visibility');
  });

  it('arrows through to the outro, sets a goal and makes the recap public', () => {
    cy.viewport(390, 844);
    cy.visit('/year/2026');
    cy.wait('@recap');

    cy.get('[data-cy="recap-slide"]').should('have.attr', 'data-kind', 'intro');
    cy.get('.progress__segment').should('have.length', 10);
    cy.get('[data-cy="recap-so-far"]').should('contain', 'updated nightly');

    for (const kind of [
      'totals',
      'rhythm',
      'palette',
      'highlights',
      'failures',
      'badges',
      'persona',
      'community',
      'outro',
    ]) {
      cy.get('body').type('{rightArrow}');
      cy.get('[data-cy="recap-slide"]').should('have.attr', 'data-kind', kind);
    }

    // Prefilled with this year + 10%: 142 prints → 157.
    cy.get('input[formControlName="prints"]').should('have.value', '157');
    cy.get('[data-cy="recap-goals-save"]').click();
    cy.wait('@saveGoal');
    cy.contains('[role="status"]', 'Saved').should('be.visible');

    cy.get('[data-cy="recap-public-toggle"] button').click();
    cy.wait('@visibility')
      .its('request.body')
      .should('deep.equal', { isPublic: true });
    cy.get('[data-cy="recap-public-url"]').should('contain', PUBLIC_URL);
    cy.get('[data-cy="recap-copy-link"]').should('be.visible');

    cy.get('body').type('{esc}');
    cy.location('pathname').should('eq', '/prints');
  });

  it('shows the empty state for a year with no prints', () => {
    cy.intercept('GET', '**/api/YearRecaps/2026', {
      statusCode: 404,
      body: { title: 'Not Found', status: 404 },
    });
    cy.visit('/year/2026');
    cy.get('[data-cy="recap-empty"]')
      .should('contain', 'No prints logged this year yet')
      .find('a[href="/prints/new/edit"]')
      .should('exist');
  });
});
