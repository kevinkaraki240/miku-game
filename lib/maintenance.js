import { prisma } from './db';
import { expireStaleOrders } from './orders';
import { renewFlashSale } from './flashSale';

// Daily housekeeping run by Vercel Cron. Each task is isolated so one failure does not block the other.
export async function runMaintenance(now = new Date()) {
  const result = { expiredOrders: false, flashSale: null, errors: [] };
  try {
    await expireStaleOrders();
    result.expiredOrders = true;
  } catch (e) {
    console.error('maintenance: expireStaleOrders failed', e);
    result.errors.push('expireStaleOrders');
  }
  try {
    result.flashSale = await renewFlashSale(prisma, now);
  } catch (e) {
    console.error('maintenance: renewFlashSale failed', e);
    result.errors.push('renewFlashSale');
  }
  return result;
}
