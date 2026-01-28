import { normalize, random, InvalidBlurbError } from './blurb';

describe('blurb', () => {
  test('normalizes and trims', () => {
    const result = normalize('  speedy  ');
    expect(result).toBe('speedy');
  });

  test('rejects long blurb', () => {
    const long = 'a'.repeat(129);
    expect(() => normalize(long)).toThrow(InvalidBlurbError);
  });

  test('rejects empty blurb', () => {
    expect(() => normalize('')).toThrow(InvalidBlurbError);
    expect(() => normalize('   ')).toThrow(InvalidBlurbError);
  });

  test('random returns defaults', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 10; i++) {
      seen.add(random());
    }
    expect(seen.size).toBeGreaterThan(0);
  });
});
