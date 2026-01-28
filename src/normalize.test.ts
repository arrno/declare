import { parse, InvalidRepoError } from './normalize';

describe('normalize', () => {
  test('parses owner/repo', () => {
    const slug = parse('arrno/bfast');
    expect(slug.owner).toBe('arrno');
    expect(slug.repo).toBe('bfast');
  });

  test('parses HTTPS URL', () => {
    const slug = parse('https://github.com/arrno/blazingly-fast.git');
    expect(slug.owner).toBe('arrno');
    expect(slug.repo).toBe('blazingly-fast');
  });

  test('parses SSH URL', () => {
    const slug = parse('git@github.com:arrno/bfast.git');
    expect(slug.owner).toBe('arrno');
    expect(slug.repo).toBe('bfast');
  });

  test('throws on invalid input', () => {
    expect(() => parse('not-a-repo')).toThrow(InvalidRepoError);
  });

  test('slug toString', () => {
    const slug = parse('arrno/bfast');
    expect(slug.toString()).toBe('arrno/bfast');
  });

  test('slug repoURL', () => {
    const slug = parse('arrno/bfast');
    expect(slug.repoURL()).toBe('https://github.com/arrno/bfast');
  });

  test('slug encoded', () => {
    const slug = parse('arrno/bfast');
    expect(slug.encoded()).toBe('arrno%2Fbfast');
  });
});
