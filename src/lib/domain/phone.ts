/** CoDi push needs exactly 10 Mexican digits. */
export function toPhone10(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10) return digits;
  if (digits.length === 12 && digits.startsWith("52")) return digits.slice(2);
  if (digits.length === 13 && digits.startsWith("521")) return digits.slice(3);
  return null;
}

export function formatPhone(phone10: string): string {
  if (phone10.length !== 10) return phone10;
  return `${phone10.slice(0, 2)} ${phone10.slice(2, 6)} ${phone10.slice(6)}`;
}
