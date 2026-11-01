export const MINIMUM_REGISTRATION_AGE = 18;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

// Parses a YYYY-MM-DD string into a UTC-midnight Date, or null if it is not a real calendar date.
export function parseDateOnly(value: string): Date | null {
  const match = DATE_ONLY_PATTERN.exec(value);

  if (!match) {
    return null;
  }

  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

export function calculateAge(birthdate: Date, now: Date = new Date()): number {
  let age = now.getUTCFullYear() - birthdate.getUTCFullYear();
  const monthDifference = now.getUTCMonth() - birthdate.getUTCMonth();

  if (
    monthDifference < 0 ||
    (monthDifference === 0 && now.getUTCDate() < birthdate.getUTCDate())
  ) {
    age -= 1;
  }

  return age;
}
