// Usage: node scripts/hide-game.js <id|slug> [--apply] [--show]
// Default is a dry run. --apply writes. --show un-hides the game instead of hiding it.
// Hiding keeps the game row, so old orders still show what was bought.
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2);
  const apply = args.includes('--apply');
  const target = args.find((a) => !a.startsWith('--'));
  if (!target) throw new Error('Usage: node scripts/hide-game.js <id|slug> [--apply] [--show]');
  const wantHidden = !args.includes('--show');

  const where = /^\d+$/.test(target) ? { id: Number(target) } : { slug: target };
  const game = await prisma.game.findUnique({
    where,
    select: { id: true, slug: true, title: true, hidden: true, _count: { select: { editions: true } } },
  });
  if (!game) throw new Error('Game not found: ' + target);

  console.log(`#${game.id} ${game.title} (${game.slug}), ${game._count.editions} editions`);
  console.log(`hidden: ${game.hidden} -> ${wantHidden}`);
  if (game.hidden === wantHidden) {
    console.log('Nothing to change.');
    return;
  }
  if (!apply) {
    console.log('DRY RUN. Add --apply to write.');
    return;
  }
  await prisma.game.update({ where: { id: game.id }, data: { hidden: wantHidden } });
  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
