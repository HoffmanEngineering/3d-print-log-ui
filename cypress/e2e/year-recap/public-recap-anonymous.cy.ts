// A logged-out visitor opening someone's public year recap at /recap/:year/:slug must see it
// render, not get bounced to / (the #66 failure mode). Modeled on public-print-anonymous.cy.ts:
// the dev-only anonymous simulation (?devUserId=anonymous) and deliberately no cy.login().
//
// The recap is stubbed, so the assertions about what is absent (cost, printer names) are about
// the page never inventing them; the API test suite proves the public DTO never carries them.

const SLUG = 'abc123def4';

describe('Anonymous public year recap', () => {
  beforeEach(() => {
    cy.clearLocalStorage();
  });

  it('renders a public recap for a logged-out visitor', () => {
    cy.intercept('GET', `**/api/YearRecaps/public/${SLUG}`, {
      fixture: 'year-recap/public-recap.json',
    }).as('recap');

    cy.visit(`/recap/2026/${SLUG}?devUserId=anonymous`);
    // The request leaves without credentials. The allow-anonymous-request sentinel is internal:
    // AuthInterceptorService strips it before dispatch, so it never reaches the wire.
    // One callback, not chained not.have.property: Chai moves the subject to the (missing)
    // property's value, so a second link would assert on undefined.
    cy.wait('@recap')
      .its('request.headers')
      .should((headers) => {
        expect(headers).not.to.have.property('authorization');
        expect(headers).not.to.have.property('x-dev-user-id');
        expect(headers).not.to.have.property('allow-anonymous-request');
      });

    cy.location('pathname').should('eq', `/recap/2026/${SLUG}`);
    cy.contains('h1', "Ada Maker's 2026, sliced").should('be.visible');
    cy.contains('Print Farm Operator').should('be.visible');
    cy.get('app-recap-palette-slide').should('contain', 'Galaxy Blue');
    cy.get('[data-cy="recap-public-featured"]').should('not.exist');
    cy.get('[data-cy="recap-public-cta"]')
      .should('contain', 'Log your prints, free')
      .and('have.attr', 'href', '/welcome');

    cy.get('body').should('not.contain', '$').and('not.contain', 'Bambu Lab');
  });

  it('shows the not-found page for a recap that is private or gone', () => {
    cy.intercept('GET', `**/api/YearRecaps/public/${SLUG}`, {
      statusCode: 404,
      body: { title: 'Not Found', status: 404 },
    });
    cy.visit(`/recap/2026/${SLUG}?devUserId=anonymous`);
    cy.location('pathname').should('eq', `/recap/2026/${SLUG}`);
    cy.contains('Page not found').should('be.visible');
  });
});
