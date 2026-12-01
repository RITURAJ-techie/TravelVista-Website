import { randomInt } from 'node:crypto';

// No 0/O/1/I to keep references easy to read out loud
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomCode(length: number): string {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[randomInt(ALPHABET.length)];
  return out;
}

/** e.g. TV-7K3QH9PX. Uniqueness is also enforced by a UNIQUE constraint in PostgreSQL. */
export const bookingReference = () => `TV-${randomCode(8)}`;
/** e.g. PAY-9X2M4KQ7AB */
export const transactionReference = () => `PAY-${randomCode(10)}`;
