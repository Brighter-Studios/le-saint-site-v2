/**
 * The one reward of the Pirate Chest: the Pirate Token, at Fortnite's authentic per-chest odds
 * (FortniteStatus, https://x.com/FortniteStatus/status/2119202610322227327). Nothing changes this number.
 */

export const TOKEN_ONE_IN = 137_500;

export const CHEST_IMAGE = '/token-hunt/chest.webp';
export const TOKEN_MODEL = '/token-hunt/pirate-token.glb';

/** The collection event the token hands to the Advent calendar (a secret item on the API). */
export const TOKEN_EVENT = 'pirate-token';

const buf = new Uint32Array(1);

/** Opens one chest, with the browser's cryptographic generator: true when it holds the token. */
export function openChest(): boolean {
  crypto.getRandomValues(buf);
  return buf[0] / 4294967296 < 1 / TOKEN_ONE_IN;
}

export const fmt = (n: number) => n.toLocaleString('en-US');
