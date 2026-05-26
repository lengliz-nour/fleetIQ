const PricingService = require('../services/pricingService');

describe('PricingService', () => {
  test('calcule le total de reservation avec frais one-way', () => {
    const result = PricingService.calculateReservationPrice(100, 3, {
      fraisOneWay: 25,
    });

    expect(result.tarifJournalier).toBe(100);
    expect(result.prixBase).toBe(300);
    expect(result.prixTotal).toBe(325);
  });
});
