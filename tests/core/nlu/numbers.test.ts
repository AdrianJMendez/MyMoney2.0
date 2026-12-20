import { tokenizeText } from '@/core/nlu/normalize';
import { matchNumber, parseMoneyInput, parseNumericText } from '@/core/nlu/numbers';

function cents(text: string): number | undefined {
  const result = parseNumericText(text);
  return result.ok ? result.value.cents : undefined;
}

function firstNumber(text: string) {
  return matchNumber(tokenizeText(text), 0);
}

describe('parseNumericText', () => {
  it.each([
    ['130', 13000],
    ['1059.89', 105989],
    ['1,059.89', 105989],
    ['1,059', 105900],
    ['24000', 2400000],
    ['0.05', 5],
    ['0.5', 50],
    ['12,50', 1250],
    ['1,234,567.8', 123456780],
  ])('reads %s as %i cents', (text, expected) => {
    expect(cents(text)).toBe(expected);
  });

  it('keeps cents exact where floats would not', () => {
    expect(cents('0.29')).toBe(29);
    expect(cents('1.15')).toBe(115);
    expect(cents('4.35')).toBe(435);
  });

  it('flags formats that could be read two ways', () => {
    const dotThousands = parseNumericText('1.059');
    expect(dotThousands).toEqual({ ok: true, value: { cents: 105900, suspicious: true } });

    const extraDecimals = parseNumericText('0.055');
    expect(extraDecimals).toEqual({ ok: true, value: { cents: 6, suspicious: true } });
  });

  it('rejects malformed numbers', () => {
    expect(parseNumericText('1,2,3').ok).toBe(false);
    expect(parseNumericText('12,3456').ok).toBe(false);
  });
});

describe('matchNumber', () => {
  it.each([
    ['quince', 1500, 1],
    ['diez mil', 1000000, 2],
    ['mil quinientos', 150000, 2],
    ['dos mil veinticinco', 202500, 3],
    ['treinta y cinco', 3500, 3],
    ['ciento cinco', 10500, 2],
    ['un millon', 100000000, 2],
    ['2k', 200000, 2],
    ['24 mil', 2400000, 2],
    ['24 mil quinientos', 2450000, 3],
    ['1,059.89', 105989, 1],
  ])('reads "%s" as %i cents using %i tokens', (text, expected, length) => {
    expect(firstNumber(text)).toMatchObject({ cents: expected, length });
  });

  it('marks numbers written in words', () => {
    expect(firstNumber('quince')?.fromWords).toBe(true);
    expect(firstNumber('15')?.fromWords).toBe(false);
  });

  it('does not treat a lone article as a number', () => {
    expect(firstNumber('un taxi')).toBeNull();
    expect(firstNumber('una pizza')).toBeNull();
  });

  it('only joins "y" between tens and units', () => {
    expect(firstNumber('cien y cinco')).toMatchObject({ cents: 10000, length: 1 });
    expect(firstNumber('100 y 50')).toMatchObject({ cents: 10000, length: 1 });
  });

  it('needs the k to be attached to the number', () => {
    expect(firstNumber('2 k')).toMatchObject({ cents: 200, length: 1 });
  });

  it('returns null for anything that is not a number', () => {
    expect(firstNumber('baleadas')).toBeNull();
    expect(firstNumber(', 30')).toBeNull();
  });
});

describe('parseMoneyInput', () => {
  function cents(text: string): number | string {
    const result = parseMoneyInput(text);
    return result.ok ? result.value : result.error;
  }

  it.each([
    ['1500', 150000],
    ['1,500.50', 150050],
    ['  L 1,059.89 ', 105989],
    ['L.200', 20000],
    ['$20', 2000],
    ['0', 0],
    ['0.05', 5],
  ])('reads "%s" as %i cents', (text, expected) => {
    expect(cents(text)).toBe(expected);
  });

  it('reads an empty field as zero', () => {
    expect(cents('')).toBe(0);
    expect(cents('   ')).toBe(0);
  });

  it('accepts a negative balance, as on a credit card', () => {
    expect(cents('-900.50')).toBe(-90050);
    expect(cents('- L 900')).toBe(-90000);
  });

  it('rejects anything that is not a plain amount', () => {
    expect(cents('mil')).toBe('invalid-amount');
    expect(cents('12abc')).toBe('invalid-amount');
    expect(cents('1.059')).toBe('invalid-amount');
    expect(cents('--5')).toBe('invalid-amount');
  });
});
