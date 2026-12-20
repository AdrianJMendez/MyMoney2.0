import { extractDate } from '@/core/nlu/extractors/date';
import { tokenizeText } from '@/core/nlu/normalize';

// 2026-11-13 is a Friday.
const TODAY = '2026-11-13';

function dateOf(text: string, today = TODAY): string | undefined {
  return extractDate(tokenizeText(text), today)?.date;
}

describe('extractDate', () => {
  it('returns nothing when the phrase has no date', () => {
    expect(extractDate(tokenizeText('gaste 100 en baleadas'), TODAY)).toBeNull();
  });

  it.each([
    ['hoy gaste 100', '2026-11-13'],
    ['ayer gaste 100', '2026-11-12'],
    ['anteayer gaste 100', '2026-11-11'],
    ['antier gaste 100', '2026-11-11'],
    ['gaste 100 antes de ayer', '2026-11-11'],
  ])('reads "%s" as %s', (text, expected) => {
    expect(dateOf(text)).toBe(expected);
  });

  it.each([
    ['el lunes pague 50', '2026-11-09'],
    ['pague 50 el jueves', '2026-11-12'],
    ['el sabado compre pan', '2026-11-07'],
    ['el domingo pasado compre pan', '2026-11-08'],
  ])('reads the weekday in "%s" as the most recent one', (text, expected) => {
    expect(dateOf(text)).toBe(expected);
  });

  it('reads the weekday of today as last week', () => {
    expect(dateOf('el viernes pague 50')).toBe('2026-11-06');
  });

  it('reads a day of the month as the most recent one', () => {
    expect(dateOf('pague la luz el 10')).toBe('2026-11-10');
    expect(dateOf('pague la luz el 13')).toBe('2026-11-13');
    expect(dateOf('pague la luz el 15')).toBe('2026-10-15');
    expect(dateOf('pague la luz el dia 5')).toBe('2026-11-05');
  });

  it('goes back to a month that has that day', () => {
    expect(dateOf('pague la luz el 31', '2026-12-01')).toBe('2026-10-31');
  });

  it('reads a day and month, falling back a year when it would be in the future', () => {
    expect(dateOf('pague 300 el 3 de noviembre')).toBe('2026-11-03');
    expect(dateOf('pague 300 el 24 de diciembre')).toBe('2025-12-24');
    expect(dateOf('pague 300 el 2 de enero de 2026')).toBe('2026-01-02');
  });

  it('crosses month and year boundaries', () => {
    expect(dateOf('ayer gaste 100', '2026-03-01')).toBe('2026-02-28');
    expect(dateOf('anteayer gaste 100', '2027-01-01')).toBe('2026-12-30');
  });

  it('does not take an amount for a day of the month', () => {
    expect(extractDate(tokenizeText('me costo el 15 lempiras'), TODAY)).toBeNull();
    expect(extractDate(tokenizeText('pague el 40 de luz'), TODAY)).toBeNull();
  });

  it('reports the tokens it used', () => {
    expect(extractDate(tokenizeText('gaste 200 el 3 de noviembre en comida'), TODAY)).toMatchObject(
      {
        tokenStart: 2,
        tokenEnd: 6,
      },
    );
    expect(extractDate(tokenizeText('ayer gaste 200'), TODAY)).toMatchObject({
      tokenStart: 0,
      tokenEnd: 1,
    });
  });
});
