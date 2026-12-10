/** Banxico check digit: (digit * weight) mod 10, weights 3, 7, 1. */
export function clabeCheckDigit(first17: string): number {
  const weights = [3, 7, 1];
  let sum = 0;
  for (let i = 0; i < 17; i++) {
    sum += (Number(first17[i]) * weights[i % 3]) % 10;
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidClabe(input: string): boolean {
  const digits = input.replace(/\s/g, "");
  if (!/^[0-9]{18}$/.test(digits)) return false;
  return clabeCheckDigit(digits.slice(0, 17)) === Number(digits[17]);
}

export function clabeDigits(input: string): string {
  return input.replace(/\D/g, "");
}

/** Shown when the field has more than 18 digits. Null means the length is still allowed. */
export function clabeLengthError(input: string): string | null {
  if (clabeDigits(input).length > 18) return "La CLABE no puede tener más de 18 dígitos.";
  return null;
}

export function normalizeClabe(input: string): string | null {
  const digits = input.replace(/\s/g, "");
  return isValidClabe(digits) ? digits : null;
}

export function clabeLast4(clabe: string): string {
  return clabe.slice(-4);
}
