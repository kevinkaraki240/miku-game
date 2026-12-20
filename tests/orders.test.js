import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = {
    cartItem: { findMany: vi.fn(), deleteMany: vi.fn() },
    coupon: { findUnique: vi.fn() },
    order: { create: vi.fn(), update: vi.fn() },
    orderItem: { create: vi.fn() },
    gameKey: { findMany: vi.fn(), updateMany: vi.fn() },
    payment: { updateMany: vi.fn() },
  };
  const prisma = { order: { findMany: vi.fn() }, $transaction: vi.fn() };
  return { tx, prisma };
});

vi.mock('../lib/db', () => ({ prisma: mocks.prisma }));
vi.mock('../lib/config', () => ({ ORDER_TTL_MINUTES: 15 }));
// pricing đã có test riêng: ở đây chỉ cần giá cố định và mã giảm 10.000đ
vi.mock('../lib/pricing', () => ({
  effectivePrice: (edition) => edition.unit,
  applyCoupon: (coupon) => (coupon ? 10_000 : 0),
}));

import { createOrderFromCart, expireStaleOrders, failOrder } from '../lib/orders';
import { HttpError } from '../lib/http';

const { tx, prisma } = mocks;
const NOW = new Date('2026-06-01T00:00:00.000Z');
const user = { id: 1 };

function cartLine(over = {}) {
  return {
    editionId: 7,
    quantity: 2,
    edition: { unit: 100_000, platform: 'STEAM', game: { title: 'Elden Ring', releaseDate: null } },
    ...over,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(NOW);

  prisma.$transaction.mockImplementation((fn) => fn(tx));
  prisma.order.findMany.mockResolvedValue([]);
  tx.cartItem.findMany.mockResolvedValue([cartLine()]);
  tx.cartItem.deleteMany.mockResolvedValue({ count: 1 });
  tx.coupon.findUnique.mockResolvedValue(null);
  tx.order.create.mockResolvedValue({ id: 50 });
  tx.orderItem.create.mockResolvedValue({ id: 99 });
  tx.gameKey.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
  tx.gameKey.updateMany.mockResolvedValue({ count: 2 });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('failOrder', () => {
  it('trả key đang giữ về kho và đổi trạng thái đơn', async () => {
    await failOrder(tx, 5, 'EXPIRED');
    expect(tx.gameKey.updateMany).toHaveBeenCalledWith({
      where: { orderItem: { orderId: 5 }, status: 'RESERVED' },
      data: { status: 'AVAILABLE', orderItemId: null },
    });
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { status: 'EXPIRED' } });
  });

  it('đơn hết hạn thì thanh toán chưa xong chuyển sang EXPIRED', async () => {
    await failOrder(tx, 5, 'EXPIRED');
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 5, status: { in: ['INITIATED', 'AWAITING_CONFIRM'] } },
      data: { status: 'EXPIRED' },
    });
  });

  it('đơn bị hủy vì lý do khác thì thanh toán chuyển sang FAILED', async () => {
    await failOrder(tx, 5, 'FAILED');
    expect(tx.payment.updateMany).toHaveBeenCalledWith({
      where: { orderId: 5, status: { in: ['INITIATED', 'AWAITING_CONFIRM'] } },
      data: { status: 'FAILED' },
    });
  });
});

describe('expireStaleOrders', () => {
  it('chỉ tìm đơn PENDING đã quá hạn', async () => {
    await expireStaleOrders();
    expect(prisma.order.findMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', expiresAt: { lt: NOW } },
      select: { id: true },
    });
  });

  it('không làm gì khi không có đơn quá hạn', async () => {
    await expireStaleOrders();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('hủy từng đơn quá hạn trong transaction riêng', async () => {
    prisma.order.findMany.mockResolvedValue([{ id: 1 }, { id: 2 }]);
    await expireStaleOrders();
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 1 }, data: { status: 'EXPIRED' } });
    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 2 }, data: { status: 'EXPIRED' } });
  });
});

describe('createOrderFromCart', () => {
  it('báo lỗi khi giỏ hàng trống', async () => {
    tx.cartItem.findMany.mockResolvedValue([]);
    const err = await createOrderFromCart(user).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.message).toBe('Giỏ hàng trống');
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('chặn mua game chưa phát hành', async () => {
    tx.cartItem.findMany.mockResolvedValue([
      cartLine({
        edition: {
          unit: 100_000,
          platform: 'STEAM',
          game: { title: 'Game Mới', releaseDate: new Date('2026-12-01T00:00:00Z') },
        },
      }),
    ]);
    const err = await createOrderFromCart(user).catch((e) => e);
    expect(err).toBeInstanceOf(HttpError);
    expect(err.message).toContain('Game Mới chưa phát hành');
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('tạo đơn với tổng tiền, hạn thanh toán và giữ key', async () => {
    const order = await createOrderFromCart(user);

    expect(order).toEqual({ id: 50 });
    expect(tx.order.create).toHaveBeenCalledWith({
      data: {
        userId: 1,
        subtotalVnd: 200_000,
        discountVnd: 0,
        totalVnd: 200_000,
        couponCode: null,
        expiresAt: new Date(NOW.getTime() + 15 * 60_000),
      },
    });
    expect(tx.gameKey.findMany).toHaveBeenCalledWith({
      where: { editionId: 7, status: 'AVAILABLE' },
      take: 2,
      select: { id: true },
    });
    expect(tx.gameKey.updateMany).toHaveBeenCalledWith({
      where: { id: { in: [1, 2] }, status: 'AVAILABLE' },
      data: { status: 'RESERVED', orderItemId: 99 },
    });
    expect(tx.cartItem.deleteMany).toHaveBeenCalledWith({ where: { userId: 1 } });
  });

  it('cộng đúng nhiều dòng trong giỏ và giữ key cho từng dòng', async () => {
    tx.cartItem.findMany.mockResolvedValue([
      cartLine(),
      cartLine({
        editionId: 8,
        quantity: 1,
        edition: { unit: 50_000, platform: 'PS5', game: { title: 'GTA V', releaseDate: null } },
      }),
    ]);
    tx.gameKey.findMany.mockResolvedValueOnce([{ id: 1 }, { id: 2 }]).mockResolvedValueOnce([{ id: 3 }]);
    tx.gameKey.updateMany.mockResolvedValueOnce({ count: 2 }).mockResolvedValueOnce({ count: 1 });

    await createOrderFromCart(user);

    expect(tx.order.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ subtotalVnd: 250_000, totalVnd: 250_000 }) }),
    );
    expect(tx.orderItem.create).toHaveBeenCalledTimes(2);
    expect(tx.gameKey.updateMany).toHaveBeenCalledTimes(2);
  });

  it('chuẩn hóa mã giảm giá và trừ vào tổng tiền', async () => {
    tx.coupon.findUnique.mockResolvedValue({ code: 'MIKU10' });

    await createOrderFromCart(user, '  miku10 ');

    expect(tx.coupon.findUnique).toHaveBeenCalledWith({ where: { code: 'MIKU10' } });
    expect(tx.order.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ discountVnd: 10_000, totalVnd: 190_000, couponCode: 'MIKU10' }),
    });
  });

  it('báo 409 khi kho không đủ key và không xóa giỏ hàng', async () => {
    tx.gameKey.findMany.mockResolvedValue([{ id: 1 }]);

    const err = await createOrderFromCart(user).catch((e) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect(err.message).toMatch(/không đủ key/);
    expect(tx.gameKey.updateMany).not.toHaveBeenCalled();
    expect(tx.cartItem.deleteMany).not.toHaveBeenCalled();
  });

  it('báo lỗi khi key vừa bị người khác giữ mất (race condition)', async () => {
    tx.gameKey.updateMany.mockResolvedValue({ count: 1 });

    const err = await createOrderFromCart(user).catch((e) => e);

    expect(err).toBeInstanceOf(HttpError);
    expect(err.message).toMatch(/vừa được người khác mua/);
    expect(tx.cartItem.deleteMany).not.toHaveBeenCalled();
  });

  it('dọn các đơn quá hạn trước khi giữ key mới', async () => {
    prisma.order.findMany.mockResolvedValue([{ id: 5 }]);

    await createOrderFromCart(user);

    expect(tx.order.update).toHaveBeenCalledWith({ where: { id: 5 }, data: { status: 'EXPIRED' } });
    expect(tx.order.update.mock.invocationCallOrder[0]).toBeLessThan(
      tx.order.create.mock.invocationCallOrder[0],
    );
  });
});