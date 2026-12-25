import { describe, it, expect, vi, beforeEach } from 'vitest';

const { prisma, tx, sendOrderEmail, failOrder } = vi.hoisted(() => {
  const mk = () => ({ findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() });
  return {
    tx: { order: mk(), payment: mk(), gameKey: mk(), user: mk(), coupon: mk() },
    prisma: { $transaction: vi.fn() },
    sendOrderEmail: vi.fn(),
    failOrder: vi.fn(),
  };
});

vi.mock('../lib/db', () => ({ prisma }));
vi.mock('../lib/mailer', () => ({ sendOrderEmail }));
vi.mock('../lib/orders', () => ({ expireStaleOrders: vi.fn(), failOrder }));

import { approveTransfer, rejectTransfer, refundOrder } from '../lib/payments';
import { POINTS_PER_VND } from '../lib/config';

const TOTAL = POINTS_PER_VND * 10 + 1; // -> 10 points

beforeEach(() => {
  vi.resetAllMocks();
  prisma.$transaction.mockImplementation((fn) => fn(tx));
});

describe('approveTransfer', () => {
  it('404 when the order does not exist', async () => {
    tx.order.findUnique.mockResolvedValue(null);
    await expect(approveTransfer(5)).rejects.toMatchObject({ status: 404 });
    expect(sendOrderEmail).not.toHaveBeenCalled();
  });

  it.each(['PENDING', 'PAID', 'FAILED', 'REFUNDED'])('409 when status is %s (no double processing)', async (status) => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status, payment: { id: 9 } });
    await expect(approveTransfer(5)).rejects.toMatchObject({ status: 409 });
    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.gameKey.updateMany).not.toHaveBeenCalled();
    expect(sendOrderEmail).not.toHaveBeenCalled();
  });

  it('409 when the order has no payment record', async () => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status: 'AWAITING_CONFIRM', payment: null });
    await expect(approveTransfer(5)).rejects.toMatchObject({ status: 409 });
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('marks paid: keys RESERVED -> SOLD, points added, coupon counted, email sent', async () => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status: 'AWAITING_CONFIRM', payment: { id: 9 } });
    tx.order.update.mockResolvedValue({ id: 5, userId: 7, totalVnd: TOTAL, couponCode: 'SALE10' });

    const res = await approveTransfer(5);

    expect(res).toEqual({ orderId: 5, status: 'PAID' });
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { status: 'PAID' } });
    expect(tx.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 9 }, data: expect.objectContaining({ status: 'SUCCEEDED' }) })
    );
    expect(tx.gameKey.updateMany).toHaveBeenCalledWith({
      where: { orderItem: { orderId: 5 }, status: 'RESERVED' },
      data: { status: 'SOLD' },
    });
    expect(tx.user.update).toHaveBeenCalledWith({ where: { id: 7 }, data: { points: { increment: 10 } } });
    expect(tx.coupon.update).toHaveBeenCalledWith({
      where: { code: 'SALE10' },
      data: { usedCount: { increment: 1 } },
    });
    expect(sendOrderEmail).toHaveBeenCalledWith(5);
  });

  it('does not touch coupons when the order has none', async () => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status: 'AWAITING_CONFIRM', payment: { id: 9 } });
    tx.order.update.mockResolvedValue({ id: 5, userId: 7, totalVnd: TOTAL, couponCode: null });
    await approveTransfer(5);
    expect(tx.coupon.update).not.toHaveBeenCalled();
  });
});

describe('rejectTransfer', () => {
  it('404 when the order does not exist', async () => {
    tx.order.findUnique.mockResolvedValue(null);
    await expect(rejectTransfer(5)).rejects.toMatchObject({ status: 404 });
    expect(failOrder).not.toHaveBeenCalled();
  });

  it.each(['PENDING', 'PAID', 'FAILED', 'REFUNDED'])('409 when status is %s', async (status) => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status });
    await expect(rejectTransfer(5)).rejects.toMatchObject({ status: 409 });
    expect(failOrder).not.toHaveBeenCalled();
  });

  it('fails the order through failOrder (keys go back to the shelf)', async () => {
    tx.order.findUnique.mockResolvedValue({ id: 5, status: 'AWAITING_CONFIRM' });
    const res = await rejectTransfer(5);
    expect(res).toEqual({ orderId: 5, status: 'FAILED' });
    expect(failOrder).toHaveBeenCalledWith(tx, 5, 'FAILED');
    expect(sendOrderEmail).not.toHaveBeenCalled();
  });
});

describe('refundOrder', () => {
  const paid = { id: 5, status: 'PAID', userId: 7, totalVnd: TOTAL, couponCode: 'SALE10' };

  it('404 when the order does not exist', async () => {
    tx.order.findUnique.mockResolvedValue(null);
    await expect(refundOrder(5)).rejects.toMatchObject({ status: 404 });
  });

  it.each(['PENDING', 'AWAITING_CONFIRM', 'FAILED', 'REFUNDED'])('409 when status is %s (only PAID can be refunded)', async (status) => {
    tx.order.findUnique.mockResolvedValue({ ...paid, status });
    await expect(refundOrder(5)).rejects.toMatchObject({ status: 409 });
    expect(tx.order.update).not.toHaveBeenCalled();
    expect(tx.gameKey.updateMany).not.toHaveBeenCalled();
    expect(tx.user.update).not.toHaveBeenCalled();
  });

  it('refunds: order REFUNDED, keys REVOKED, payment REFUNDED, wallet credited, points taken back, coupon released', async () => {
    tx.order.findUnique.mockResolvedValue(paid);
    tx.user.findUnique.mockResolvedValue({ id: 7, points: 100 });

    const res = await refundOrder(5);

    expect(res).toEqual({ ok: true });
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { status: 'REFUNDED' } });
    expect(tx.gameKey.updateMany).toHaveBeenCalledWith({
      where: { orderItem: { orderId: 5 } },
      data: { status: 'REVOKED' },
    });
    expect(tx.payment.update).toHaveBeenCalledWith({ where: { orderId: 5 }, data: { status: 'REFUNDED' } });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { walletBalance: { increment: TOTAL }, points: { decrement: 10 } },
    });
    expect(tx.coupon.updateMany).toHaveBeenCalledWith({
      where: { code: 'SALE10', usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    });
  });

  it('never takes back more points than the user has (no negative balance)', async () => {
    tx.order.findUnique.mockResolvedValue(paid);
    tx.user.findUnique.mockResolvedValue({ id: 7, points: 3 });
    await refundOrder(5);
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 7 },
      data: { walletBalance: { increment: TOTAL }, points: { decrement: 3 } },
    });
  });

  it('does not touch coupons when the order has none', async () => {
    tx.order.findUnique.mockResolvedValue({ ...paid, couponCode: null });
    tx.user.findUnique.mockResolvedValue({ id: 7, points: 100 });
    await refundOrder(5);
    expect(tx.coupon.updateMany).not.toHaveBeenCalled();
  });
});
