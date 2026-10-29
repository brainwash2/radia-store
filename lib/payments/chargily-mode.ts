export type ChargilyMode = 'test' | 'live';
export function getChargilyMode(): ChargilyMode {
  return process.env.CHARGILY_MODE === 'live' ? 'live' : 'test';
}
