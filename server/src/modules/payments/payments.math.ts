/**
 * Pure money math for payments (integer USD cents). Kept free of Nest/Mongo so it can be unit tested.
 */

/** Platform commission on `gross` at `bps` basis points, rounded half-up to the cent. */
export function platformFee(gross: number, bps: number): number {
  if (!Number.isInteger(gross) || gross < 0) throw new RangeError('gross must be a non-negative integer (cents)');
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) throw new RangeError('bps must be an integer between 0 and 10000');
  return Math.round((gross * bps) / 10_000);
}

export interface PayoutSplit {
  organizationId: string;
  gross: number;
  fee: number;
  net: number;
}

/** Fee and net payout per organization. */
export function splitPayouts(payouts: { organizationId: string; gross: number }[], bpsFor: (organizationId: string) => number): PayoutSplit[] {
  return payouts.map(({ organizationId, gross }) => {
    const fee = platformFee(gross, bpsFor(organizationId));
    return { organizationId, gross, fee, net: gross - fee };
  });
}

/**
 * Checks a checkout's totals: at least one line, positive integer amounts, one payout per
 * organization, and sum(lines) === sum(payouts.gross). Returns the total, or an error message.
 */
export function checkoutTotal(
  lines: { unitAmount: number; quantity: number }[],
  payouts: { organizationId: string; gross: number }[],
): { total: number } | { error: string } {
  if (!lines.length) return { error: 'A checkout needs at least one line' };
  if (!payouts.length) return { error: 'A checkout needs at least one payout' };
  for (const l of lines) {
    if (!Number.isInteger(l.unitAmount) || l.unitAmount < 0) return { error: 'Line amounts must be non-negative integer cents' };
    if (!Number.isInteger(l.quantity) || l.quantity < 1) return { error: 'Line quantities must be positive integers' };
  }
  const orgs = new Set<string>();
  for (const p of payouts) {
    if (!Number.isInteger(p.gross) || p.gross < 0) return { error: 'Payout amounts must be non-negative integer cents' };
    if (orgs.has(p.organizationId)) return { error: 'Each organization may appear only once in payouts' };
    orgs.add(p.organizationId);
  }
  const total = lines.reduce((s, l) => s + l.unitAmount * l.quantity, 0);
  const gross = payouts.reduce((s, p) => s + p.gross, 0);
  if (total <= 0) return { error: 'Checkout total must be greater than zero' };
  if (total !== gross) return { error: `Payouts (${gross}) must add up to the line total (${total})` };
  return { total };
}

/** What can still be refunded: on the whole payment, and for one organization's share of it. */
export function refundableRemainder(input: {
  amount: number;
  refundedAmount: number;
  org?: { gross: number; refunded: number };
}): number {
  const payment = Math.max(0, input.amount - input.refundedAmount);
  if (!input.org) return payment;
  return Math.min(payment, Math.max(0, input.org.gross - input.org.refunded));
}

/**
 * How much of an organization's transfer to reverse for a refund. Computed cumulatively
 * (target after − target before) so rounding never drifts: refunding the whole gross in any
 * number of steps reverses exactly the whole net.
 */
export function transferReversal(input: { gross: number; net: number; refundedBefore: number; refundAmount: number }): number {
  const { gross, net, refundedBefore, refundAmount } = input;
  if (gross <= 0 || net <= 0) return 0;
  const target = (refunded: number) => Math.round((Math.min(refunded, gross) * net) / gross);
  return Math.max(0, target(refundedBefore + refundAmount) - target(refundedBefore));
}
