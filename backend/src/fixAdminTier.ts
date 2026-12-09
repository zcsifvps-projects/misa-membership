import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

// Repairs administrator accounts that were created with a default membership (tier "gold",
// category "individual") instead of being plain administrator accounts.
//
//   npm run fix-admin-tier             -> DRY RUN: lists the affected records and the proposed change, writes nothing
//   npm run fix-admin-tier -- --apply  -> applies the change
//
// An administrator who holds a genuine membership (a member number, a subscription or an approved
// application) is never touched: that membership keeps its recorded tier, category and status.
const apply = process.argv.includes('--apply');

async function main() {
  const admins = await prisma.user.findMany({
    where: { role: 'admin' },
    select: {
      id: true, email: true, firstName: true, lastName: true,
      membershipTier: true, membershipCategory: true, membershipStatus: true, memberNumber: true,
      _count: { select: { subscriptions: true } },
      applications: { where: { status: 'approved' }, select: { id: true } },
    },
  });

  const genuine = admins.filter((a) => a.memberNumber || a._count.subscriptions > 0 || a.applications.length > 0);
  const adminOnly = admins.filter((a) => !genuine.includes(a));
  const affected = adminOnly.filter((a) => a.membershipTier !== 'admin' || a.membershipCategory !== null);

  console.log(`Administrator accounts: ${admins.length}`);
  console.log(`  with a genuine membership (left unchanged): ${genuine.length}`);
  genuine.forEach((a) => console.log(`    ${a.email}  tier=${a.membershipTier} category=${a.membershipCategory} status=${a.membershipStatus} number=${a.memberNumber ?? '-'}`));
  console.log(`  administrator-only accounts needing correction: ${affected.length}`);
  affected.forEach((a) => console.log(`    ${a.email}  tier=${a.membershipTier} -> admin, category=${a.membershipCategory} -> (empty)`));

  if (affected.length === 0) { console.log('Nothing to change.'); return; }
  if (!apply) { console.log('\nDry run only. Review the list, then re-run with --apply to change these records.'); return; }

  const result = await prisma.user.updateMany({
    where: { id: { in: affected.map((a) => a.id) } },
    data: { membershipTier: 'admin', membershipCategory: null },
  });
  console.log(`\nUpdated ${result.count} account(s).`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
