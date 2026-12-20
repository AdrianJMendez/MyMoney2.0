import { ulid } from '@/core/domain';

const zeros = new Uint8Array(10);
const ones = new Uint8Array(10).fill(0xff);

function value(result: ReturnType<typeof ulid>): string {
  if (!result.ok) throw new Error(`unexpected error: ${result.error}`);
  return result.value;
}

describe('ulid', () => {
  it('encodes the time in the first 10 characters, as in the ULID spec', () => {
    expect(value(ulid(1469918176385, zeros)).slice(0, 10)).toBe('01ARYZ6S41');
  });

  it('encodes 80 random bits in the last 16 characters', () => {
    expect(value(ulid(0, zeros))).toBe('00000000000000000000000000');
    expect(value(ulid(0, ones)).slice(10)).toBe('ZZZZZZZZZZZZZZZZ');
  });

  it('uses Crockford base32, without I, L, O or U', () => {
    const id = value(
      ulid(Date.UTC(2026, 10, 17), Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])),
    );

    expect(id).toHaveLength(26);
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it('sorts by creation time', () => {
    const earlier = value(ulid(Date.UTC(2026, 10, 16), ones));
    const later = value(ulid(Date.UTC(2026, 10, 17), zeros));

    expect(earlier < later).toBe(true);
  });

  it('keeps the largest time it can encode', () => {
    expect(value(ulid(2 ** 48 - 1, zeros)).slice(0, 10)).toBe('7ZZZZZZZZZ');
  });

  it('rejects times outside 0..2^48-1 and random input that is not 10 bytes', () => {
    expect(ulid(-1, zeros)).toEqual({ ok: false, error: 'invalid-time' });
    expect(ulid(2 ** 48, zeros)).toEqual({ ok: false, error: 'invalid-time' });
    expect(ulid(1.5, zeros)).toEqual({ ok: false, error: 'invalid-time' });
    expect(ulid(0, new Uint8Array(9))).toEqual({ ok: false, error: 'invalid-random' });
  });
});
