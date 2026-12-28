import { describe, expect, it } from 'vitest';
import { checkPasswordPolicy } from './passwordPolicy';

describe('Password Policy', () => {
  it('rejects weak passwords and accepts compliant strong passwords', () => {
    expect(checkPasswordPolicy('short1!A').isValid).toBe(false);
    expect(checkPasswordPolicy('alllowercase123!').isValid).toBe(false);
    expect(checkPasswordPolicy('ALLUPPERCASE123!').isValid).toBe(false);
    expect(checkPasswordPolicy('NoNumbersHere!!').isValid).toBe(false);
    expect(checkPasswordPolicy('NoSpecialChar123').isValid).toBe(false);
    expect(checkPasswordPolicy('StrongPass123!').isValid).toBe(true);
  });
});
