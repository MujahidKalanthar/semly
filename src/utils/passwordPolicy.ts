export interface PasswordRuleResult {
  id: string;
  label: string;
  met: boolean;
}

export interface PasswordPolicyCheck {
  rules: PasswordRuleResult[];
  isValid: boolean;
}

export function checkPasswordPolicy(password: string): PasswordPolicyCheck {
  const rules: PasswordRuleResult[] = [
    { id: 'length', label: 'At least 12 characters', met: password.length >= 12 },
    { id: 'upper', label: 'One uppercase letter (A–Z)', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'One lowercase letter (a–z)', met: /[a-z]/.test(password) },
    { id: 'number', label: 'One number (0–9)', met: /\d/.test(password) },
    {
      id: 'special',
      label: 'One special character (!@#$...)',
      met: /[^A-Za-z0-9]/.test(password),
    },
  ];
  return {
    rules,
    isValid: rules.every((r) => r.met),
  };
}
