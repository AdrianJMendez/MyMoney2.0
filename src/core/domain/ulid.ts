import { err, ok, type Result } from './result';

// Crockford base32: no I, L, O or U, so ids are easy to read aloud and copy.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const TIME_LENGTH = 10;
const RANDOM_BYTES = 10;
const MAX_TIME = 2 ** 48 - 1;

export type UlidError = 'invalid-time' | 'invalid-random';

/**
 * A ULID: 48 bits of milliseconds followed by 80 random bits. Ids sort by creation
 * time and two devices practically never collide, so backups can be merged.
 * Pure on purpose: the caller supplies the clock and the randomness.
 */
export function ulid(timeMs: number, random: Uint8Array): Result<string, UlidError> {
  if (!Number.isInteger(timeMs) || timeMs < 0 || timeMs > MAX_TIME) return err('invalid-time');
  if (random.length !== RANDOM_BYTES) return err('invalid-random');

  let time = timeMs;
  const timeChars = new Array<string>(TIME_LENGTH);
  for (let index = TIME_LENGTH - 1; index >= 0; index--) {
    timeChars[index] = ALPHABET[time % 32];
    time = Math.floor(time / 32);
  }

  let randomChars = '';
  let buffer = 0;
  let bits = 0;
  for (const byte of random) {
    buffer = (buffer << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      bits -= 5;
      randomChars += ALPHABET[(buffer >> bits) & 31];
    }
    buffer &= (1 << bits) - 1;
  }

  return ok(timeChars.join('') + randomChars);
}
