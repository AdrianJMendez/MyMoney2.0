import { normalize, normalizeText, tokenize, tokenizeText } from '@/core/nlu/normalize';

describe('normalize', () => {
  it('lowercases, strips accents and collapses whitespace', () => {
    expect(normalizeText('  Compré   UNA  Baleada  ')).toBe('compre una baleada');
    expect(normalizeText('cumpleaños en Atlántida')).toBe('cumpleanos en atlantida');
  });

  it('handles accents written as separate combining marks', () => {
    expect(normalizeText('envió')).toBe('envio');
  });

  it('keeps a map back to the original offsets', () => {
    const original = '  Gasté   L. 130';
    const { text, map } = normalize(original);

    expect(text).toBe('gaste l. 130');
    expect(original.slice(map[0], map[4] + 1)).toBe('Gasté');
    expect(original.charAt(map[text.indexOf('1')])).toBe('1');
    expect(map[text.length]).toBe(original.length);
  });
});

describe('tokenize', () => {
  it('splits words, numbers and symbols', () => {
    const tokens = tokenizeText('L130, $20 y 1,059.89 con 2k');

    expect(tokens.map((token) => token.text)).toEqual([
      'l',
      '130',
      ',',
      '$',
      '20',
      'y',
      '1,059.89',
      'con',
      '2',
      'k',
    ]);
    expect(tokens.map((token) => token.kind)).toEqual([
      'word',
      'number',
      'symbol',
      'symbol',
      'number',
      'word',
      'number',
      'word',
      'number',
      'word',
    ]);
  });

  it('does not glue a trailing comma or period to a number', () => {
    expect(tokenizeText('130, luego 50.').map((token) => token.text)).toEqual([
      '130',
      ',',
      'luego',
      '50',
      '.',
    ]);
  });

  it('reports the span of each token in the original text', () => {
    const original = 'Pagué  1,200 en ATLÁNTIDA';
    const tokens = tokenize(normalize(original));

    expect(tokens.map((token) => original.slice(token.start, token.end))).toEqual([
      'Pagué',
      '1,200',
      'en',
      'ATLÁNTIDA',
    ]);
  });
});
