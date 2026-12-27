import { describe, it, expect, vi, beforeEach } from 'vitest';

const { prisma } = vi.hoisted(() => ({
  prisma: { game: { findMany: vi.fn(), findUnique: vi.fn(), count: vi.fn() } },
}));

vi.mock('../lib/db', () => ({ prisma }));
vi.mock('../lib/serialize', () => ({ editionsInclude: {}, serializeGame: (g) => g }));

import { searchGames, getGenres } from '../lib/games';
import { getGameDetail } from '../lib/gameDetail';
import { getHomeData } from '../lib/home';
import sitemap from '../app/sitemap';

beforeEach(() => {
  vi.resetAllMocks();
  prisma.game.findMany.mockResolvedValue([]);
  prisma.game.count.mockResolvedValue(0);
});

describe('hidden games are excluded', () => {
  it('searchGames filters hidden games in the list and in the count', async () => {
    await searchGames({});
    expect(prisma.game.count.mock.calls[0][0].where.hidden).toBe(false);
    expect(prisma.game.findMany.mock.calls[0][0].where.hidden).toBe(false);
  });

  it('searchGames keeps the filter when a search term is given', async () => {
    await searchGames({ q: 'zelda', genre: 'RPG' });
    expect(prisma.game.findMany.mock.calls[0][0].where).toMatchObject({ hidden: false });
  });

  it('genre list ignores hidden games', async () => {
    await getGenres();
    expect(prisma.game.findMany.mock.calls[0][0].where).toEqual({ hidden: false });
  });

  it('game detail returns null for a hidden game and does not look for related games', async () => {
    prisma.game.findUnique.mockResolvedValue({ id: 1, hidden: true, genres: 'Action' });
    expect(await getGameDetail('secret')).toBeNull();
    expect(prisma.game.findMany).not.toHaveBeenCalled();
  });

  it('game detail never lists hidden games as related', async () => {
    prisma.game.findUnique.mockResolvedValue({ id: 1, hidden: false, genres: 'Action,RPG' });
    await getGameDetail('visible');
    expect(prisma.game.findMany.mock.calls[0][0].where).toMatchObject({ hidden: false, NOT: { id: 1 } });
  });

  it('every home page section filters hidden games', async () => {
    await getHomeData();
    expect(prisma.game.findMany).toHaveBeenCalledTimes(4);
    for (const [arg] of prisma.game.findMany.mock.calls) {
      expect(arg.where.hidden).toBe(false);
    }
  });

  it('sitemap does not list hidden games', async () => {
    await sitemap();
    expect(prisma.game.findMany.mock.calls[0][0].where).toEqual({ hidden: false });
  });
});
