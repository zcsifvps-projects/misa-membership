/**
 * The money core for manual payments: turn a reported payment into a confirmed one, and a confirmed payment into
 * membership. It only talks to the database through the transaction object it is given, so the tests run it against
 * an in-memory fake (tests/paymentService.test.ts) and the server runs it inside a real Prisma transaction.
 */
import { randomUUID as uuidv4 } from 'crypto';
import type { Prisma } from '@prisma/client';
import { assessAmount, nextMemberNumber, nextReceiptNumber, registrationDates, renewalEndDate } from './paymentRules';

export class ApiError extends Error {
  constructor(public status: number, message: string, public code?: string) { super(message); }
}
export const assignMemberNumberTx = async (tx: Prisma.TransactionClient, userId: string, current: string | null): Promise<string> => {
  if (current) return current;
  const y = new Date().getFullYear();
  const issued = await tx.user.findMany({ where: { memberNumber: { startsWith: `MZ-${y}-` } }, select: { memberNumber: true } });
  const memberNumber = nextMemberNumber(y, issued.map((u) => u.memberNumber));
  await tx.user.update({ where: { id: userId }, data: { memberNumber } });
  return memberNumber;
};

export interface AppliedMembership { subscriptionId: string | null; endDate: Date | null; held: boolean; memberNumber: string | null }

// Turns a confirmed payment into membership. Registration starts on the date the money arrived; a renewal extends from
// max(current end date, payment date). A registration payment for an application that is not approved yet is HELD
// (the payment is completed, the membership starts when the administrator approves).
export const applyPaymentToMembership = async (
  tx: Prisma.TransactionClient,
  p: { id: string; amount: number; receivedAt: Date },
  user: { id: string; registrationStatus: string | null; membershipTier: string | null; memberNumber: string | null },
): Promise<AppliedMembership> => {
  if (user.registrationStatus !== 'approved') return { subscriptionId: null, endDate: null, held: true, memberNumber: user.memberNumber };
  const tier = user.membershipTier || 'bronze';
  const latest = await tx.subscription.findFirst({ where: { userId: user.id, status: { in: ['active', 'expired'] } }, orderBy: { endDate: 'desc' } });
  let endDate: Date;
  let subscriptionId: string;
  if (latest) {
    endDate = renewalEndDate(latest.endDate, p.receivedAt);
    await tx.subscription.update({
      where: { id: latest.id },
      data: { endDate, status: endDate.getTime() > Date.now() ? 'active' : 'expired', tier, amount: p.amount, renewalReminderStage: 0, updatedAt: new Date() },
    });
    subscriptionId = latest.id;
  } else {
    const r = registrationDates(p.receivedAt);
    endDate = r.end;
    subscriptionId = uuidv4();
    await tx.subscription.create({
      data: { id: subscriptionId, userId: user.id, tier, amount: p.amount, startDate: r.start, endDate, updatedAt: new Date(), status: endDate.getTime() > Date.now() ? 'active' : 'expired' },
    });
  }
  const memberNumber = await assignMemberNumberTx(tx, user.id, user.memberNumber);
  await tx.user.update({ where: { id: user.id }, data: { membershipStatus: endDate.getTime() > Date.now() ? 'active' : 'expired', membershipTier: tier } });
  await tx.payment.update({ where: { id: p.id }, data: { subscriptionId } });
  return { subscriptionId, endDate, held: false, memberNumber };
};

// Confirm one reported manual payment. Runs inside the caller's transaction. Idempotent: the first statement claims the
// row (only one caller can move it from "reported" to "completed"); a second confirm finds it done and changes nothing.
export const confirmInTx = async (tx: Prisma.TransactionClient, paymentId: string, actorId: string, due: number | null) => {
  const claimed = await tx.payment.updateMany({ where: { id: paymentId, status: 'reported', source: 'manual' }, data: { status: 'completed', confirmedById: actorId, confirmedAt: new Date() } });
  const p = await tx.payment.findUnique({ where: { id: paymentId }, include: { user: true } });
  if (!p) throw new ApiError(404, 'Payment not found');
  if (claimed.count === 0) {
    if (p.status === 'completed' && p.confirmedAt) return { payment: p, applied: null as AppliedMembership | null, already: true };
    throw new ApiError(409, p.source !== 'manual' ? 'Online payments are confirmed automatically.' : `This payment is ${p.status} and cannot be confirmed.`);
  }
  if (due === null) throw new ApiError(422, 'No fee is configured for this member\'s tier, so the payment cannot be checked. Ask an administrator to check the tier settings.');
  const assessment = assessAmount(p.amount, due);
  if (!assessment.accepted) {
    throw new ApiError(422, `The amount (ZMW ${p.amount.toFixed(2)}) is below the fee due (ZMW ${due.toFixed(2)}). It is short by ZMW ${assessment.shortfall.toFixed(2)}, so it cannot be confirmed.`, 'AMOUNT_BELOW_FEE');
  }
  const year = new Date().getFullYear();
  const issued = await tx.payment.findMany({ where: { receiptNumber: { startsWith: `RCT-${year}-` } }, select: { receiptNumber: true } });
  const receiptNumber = nextReceiptNumber(year, issued.map((r) => r.receiptNumber));
  const applied = await applyPaymentToMembership(tx, { id: p.id, amount: p.amount, receivedAt: p.receivedAt ?? new Date() }, p.user);
  const payment = await tx.payment.update({
    where: { id: p.id },
    data: { receiptNumber, feeDue: due, overpaidBy: assessment.overpaidBy > 0 ? assessment.overpaidBy : null, tier: p.user.membershipTier ?? p.tier },
    include: { user: true },
  });
  return { payment, applied, already: false };
};

