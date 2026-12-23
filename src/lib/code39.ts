export const CODE39_PATTERNS: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  '*': 'nwnnwnwnn',
};

export interface Code39Bar {
  x: number;
  w: number;
}

export function encodeCode39(value: string): {
  sanitized: string;
  bars: Code39Bar[];
  totalWidth: number;
} {
  const sanitized = value
    .toUpperCase()
    .replace(/[^0-9A-Z\-.\s]/g, '-')
    .trim();
  const encoded = `*${sanitized || 'MSC-0001'}*`;

  const narrow = 1.6;
  const wide = 3.8;
  const gap = 1.6;

  const bars: Code39Bar[] = [];
  let cursor = 0;

  for (let i = 0; i < encoded.length; i++) {
    const ch = encoded[i];
    const pattern = CODE39_PATTERNS[ch] || CODE39_PATTERNS['-'];
    for (let j = 0; j < pattern.length; j++) {
      const width = pattern[j] === 'w' ? wide : narrow;
      if (j % 2 === 0) {
        bars.push({ x: cursor, w: width });
      }
      cursor += width;
    }
    cursor += gap;
  }

  return { sanitized, bars, totalWidth: cursor };
}
