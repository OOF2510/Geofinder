jest.mock('./leaderAuthUtils', () => ({
  geoApiClient: {},
}));

import { matchGuess, normalizeCountry } from './geoApiUtils';

describe('country guess normalization', () => {
  it('matches accented country names using common aliases', () => {
    const country = normalizeCountry('Côte d’Ivoire');
    const guess = normalizeCountry('Ivory Coast');

    expect(country).toBe('cote divoire');
    expect(matchGuess(guess, country, 'CI')).toBe(true);
  });
});
