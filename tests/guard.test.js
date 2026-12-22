import { describe, it, expect, vi } from 'vitest';
import { SignJWT } from 'jose';

const mocks = vi.hoisted(() => ({ token: undefined }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name) => (mocks.token ? { name, value: mocks.token } : undefined),
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (url) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock('../lib/db', () => ({ prisma: {} }));

import { requirePageUser } from '../lib/guard';

process.env.JWT_SECRET = 'test-secret-test-secret-test-secret';

const sign = (role, secret = process.env.JWT_SECRET) =>
  new SignJWT({ role })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('1')
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(secret));

describe('requirePageUser', () => {
  it('chuyển khách chưa đăng nhập tới /login kèm next', async () => {
    mocks.token = undefined;
    await expect(requirePageUser('/cart')).rejects.toThrow('REDIRECT:/login?next=%2Fcart');
  });

  it('không có nextPath thì chỉ chuyển tới /login', async () => {
    mocks.token = undefined;
    await expect(requirePageUser()).rejects.toThrow('REDIRECT:/login');
  });

  it('token rác bị coi như chưa đăng nhập', async () => {
    mocks.token = 'khong-phai-jwt';
    await expect(requirePageUser('/cart')).rejects.toThrow('REDIRECT:/login?next=%2Fcart');
  });

  it('token ký bằng khóa khác bị từ chối', async () => {
    mocks.token = await sign('ADMIN', 'mot-khoa-bi-mat-khac-hoan-toan-1234');
    await expect(requirePageUser('/admin', { admin: true })).rejects.toThrow('REDIRECT:/login');
  });

  it('người dùng hợp lệ đi qua', async () => {
    mocks.token = await sign('USER');
    const payload = await requirePageUser('/cart');
    expect(payload.role).toBe('USER');
  });

  it('người dùng thường bị đưa về trang chủ khi vào khu admin', async () => {
    mocks.token = await sign('USER');
    await expect(requirePageUser('/admin', { admin: true })).rejects.toThrow('REDIRECT:/');
  });

  it('ADMIN vào được khu admin', async () => {
    mocks.token = await sign('ADMIN');
    const payload = await requirePageUser('/admin', { admin: true });
    expect(payload.role).toBe('ADMIN');
  });
});