import { PAISE_PER_RUPEE } from '@app/shared';

/** The admin form takes rupees; the API takes integer paise. Rounding absorbs float noise. */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * PAISE_PER_RUPEE);
}

export function paiseToRupees(paise: number): number {
  return paise / PAISE_PER_RUPEE;
}

/** True when a rupee amount has at most two decimal places. */
export function hasWholePaise(rupees: number): boolean {
  const paise = rupees * PAISE_PER_RUPEE;
  return Math.abs(paise - Math.round(paise)) < 1e-6;
}
