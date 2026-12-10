import { describe, expect, it } from 'vitest';
import { accountLinks } from './AccountMenu';

describe('accountLinks', () => {
  it('gives a learner their dashboard and courses', () => {
    expect(accountLinks(false).map((link) => link.to)).toEqual(['/profile', '/profile/courses']);
  });

  it('gives an admin only the admin area', () => {
    expect(accountLinks(true).map((link) => link.to)).toEqual(['/admin']);
  });
});
