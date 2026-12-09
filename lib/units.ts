// Unit conversions. Everything is stored in metric; imperial is for display and input only.
// No runtime imports, so `node --test` can load it directly (see units.test.ts).

export const KG_PER_LB = 0.45359237;
export const CM_PER_INCH = 2.54;

export function lbToKg(lb: number): number {
  return lb * KG_PER_LB;
}

export function kgToLb(kg: number): number {
  return kg / KG_PER_LB;
}

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * CM_PER_INCH;
}

/** Whole feet and inches, rounded to the nearest inch (so 5 ft 11.6 in becomes 6 ft 0 in). */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return { feet: Math.floor(totalInches / 12), inches: totalInches % 12 };
}

/** Rounds to one decimal place, for showing converted values in inputs. */
export function oneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}
