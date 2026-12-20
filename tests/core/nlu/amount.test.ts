import { findAmountCandidates, selectAmounts } from '@/core/nlu/extractors/amount';
import { tokenizeText } from '@/core/nlu/normalize';

const none = () => false;

function amounts(text: string) {
  const tokens = tokenizeText(text);
  return selectAmounts(findAmountCandidates(tokens, none), tokens, none);
}

function single(text: string) {
  const found = amounts(text);
  expect(found).toHaveLength(1);
  return found[0];
}

describe('amount extraction', () => {
  it.each(['130', '130 lempiras', 'L130', 'L. 130', '130 lps', '130 varos'])(
    'reads "%s" as L 130.00',
    (text) => {
      expect(single(text).cents).toBe(13000);
    },
  );

  it.each(['1059 con 89 centavos', '1059.89', '1,059.89', '1059 lempiras con 89 centavos'])(
    'reads "%s" as L 1,059.89',
    (text) => {
      expect(single(text).cents).toBe(105989);
    },
  );

  it.each([
    ['quince lempiras', 1500],
    ['diez mil', 1000000],
    ['mil quinientos', 150000],
    ['2k', 200000],
    ['24 mil', 2400000],
    ['50 centavos', 50],
  ])('reads "%s" as %i cents', (text, expected) => {
    expect(single(text).cents).toBe(expected);
  });

  it.each(['$20', '20 dólares', '20 usd'])('reads "%s" as 20 dollars', (text) => {
    expect(single(text)).toMatchObject({ cents: 2000, currency: 'USD' });
  });

  it('marks lempiras only when the phrase names the currency', () => {
    expect(single('130 lempiras').currency).toBe('HNL');
    expect(single('gaste 130 en comida').currency).toBeUndefined();
  });

  it('does not read "con" plus a word as centavos', () => {
    expect(single('una pizza de 200 con envio incluido').cents).toBe(20000);
  });

  it('ignores quantities when the phrase has a real amount', () => {
    expect(single('compre dos boletas por total de 1059 con 89 centavos').cents).toBe(105989);
    expect(single('compre 3 cocas por 45').cents).toBe(4500);
  });

  it('keeps every amount of a multi-part phrase', () => {
    expect(amounts('gaste 100 en bebidas y 100 en baleadas').map((a) => a.cents)).toEqual([
      10000, 10000,
    ]);
    expect(amounts('50 en baleadas y 30 de bus').map((a) => a.cents)).toEqual([5000, 3000]);
  });

  it('finds no amount in a phrase that only has a quantity', () => {
    expect(amounts('compre 2 cocas')).toEqual([]);
    expect(amounts('compre dos cervezas')).toEqual([]);
    expect(amounts('compre baleadas')).toEqual([]);
  });

  it('accepts a lone number followed by something already claimed', () => {
    const tokens = tokenizeText('pague 8 efectivo');
    const claimed = (index: number) => index === 2;

    expect(
      selectAmounts(findAmountCandidates(tokens, none), tokens, claimed).map((a) => a.cents),
    ).toEqual([800]);
  });

  it('skips tokens reserved by another extractor', () => {
    const tokens = tokenizeText('gaste 200 el 15');
    const reserved = (index: number) => index >= 2;

    expect(findAmountCandidates(tokens, reserved).map((a) => a.cents)).toEqual([20000]);
  });

  it('reports the tokens it used', () => {
    expect(single('gaste 1059 con 89 centavos hoy')).toMatchObject({ tokenStart: 1, tokenEnd: 5 });
  });

  it('carries the suspicious flag of odd number formats', () => {
    expect(single('gaste 1.059 en comida').suspicious).toBe(true);
    expect(single('gaste 1,059 en comida').suspicious).toBe(false);
  });
});
