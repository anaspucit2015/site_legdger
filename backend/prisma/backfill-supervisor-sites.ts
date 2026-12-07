// One-time, manually-run script. NOT wired into `prisma db seed`, NOT run
// automatically on deploy, and NOT re-run against newly-created sites.
//
// Assigns every existing `site_supervisor` user to every existing `Site`, so
// nobody loses access when the new site-scoped mobile endpoints go live.
// Idempotent: safe to run more than once (skips assignments that already exist).
//
// Run manually: npx ts-node prisma/backfill-supervisor-sites.ts

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const [supervisors, sites] = await Promise.all([
    prisma.user.findMany({ where: { role: 'site_supervisor' } }),
    prisma.site.findMany(),
  ]);

  let created = 0;
  let skipped = 0;

  for (const supervisor of supervisors) {
    for (const site of sites) {
      const existing = await prisma.userSite.findUnique({
        where: { userId_siteId: { userId: supervisor.id, siteId: site.id } },
      });
      if (existing) {
        skipped++;
        continue;
      }
      await prisma.userSite.create({ data: { userId: supervisor.id, siteId: site.id } });
      created++;
    }
  }

  console.log(`Supervisors: ${supervisors.length}, Sites: ${sites.length}`);
  console.log(`Assignments created: ${created}, already existed: ${skipped}`);

  const unassigned = await prisma.user.findMany({
    where: { role: 'site_supervisor', siteAssignments: { none: {} } },
    select: { id: true, email: true },
  });
  if (unassigned.length > 0) {
    console.warn('WARNING: supervisors with zero site assignments after backfill:', unassigned);
  } else {
    console.log('Verified: every site_supervisor has at least one site assignment.');
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
