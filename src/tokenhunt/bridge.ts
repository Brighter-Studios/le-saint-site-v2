/**
 * The only thing the chest shares with the rest of the site: whether a Pirate Token was found on this device.
 * The Advent menu reads it without loading the chest page.
 */

export const TOKEN_STATUS_KEY = 'th-token-status';

export interface TokenHuntStatus {
  found: boolean;
  tokens: number;
  updatedAt: number;
}

export function readTokenHuntStatus(): TokenHuntStatus | null {
  try {
    const raw = localStorage.getItem(TOKEN_STATUS_KEY);
    return raw ? (JSON.parse(raw) as TokenHuntStatus) : null;
  } catch {
    return null;
  }
}

export function writeTokenHuntStatus(tokens: number) {
  try {
    const prev = readTokenHuntStatus();
    const next: TokenHuntStatus = { found: (prev?.found ?? false) || tokens > 0, tokens: Math.max(tokens, prev?.tokens ?? 0), updatedAt: Date.now() };
    localStorage.setItem(TOKEN_STATUS_KEY, JSON.stringify(next));
  } catch {
    /* private mode */
  }
}
