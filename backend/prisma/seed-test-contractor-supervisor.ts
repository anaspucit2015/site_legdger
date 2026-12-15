// One-time, manually-run script. NOT wired into `prisma db seed`, NOT run
// automatically on deploy.
//
// Creates two TEST accounts for manually testing the Phase 3 mobile forms and
// site-scoping, against whichever DATABASE_URL is in backend/.env at the time:
//   - a TEST contractor, assigned to the first TWO existing sites
//   - a TEST supervisor, assigned to only the FIRST of those two sites
// So: both accounts share one site (test the on-behalf-of / approval overlap
// there), and the contractor has a second site the supervisor is NOT assigned
// to (test that the supervisor cannot see requests on that site).
//
// Idempotent: safe to run more than once — skips any account whose email
// already exists and just re-prints its details.
//
// Run manually: npx ts-node prisma/seed-test-contractor-supervisor.ts
// Delete afterwards: see the printed cleanup instructions at the end.

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const TEST_PASSWORD = 'TestPass123!';
const CONTRACTOR_EMAIL = 'test.contractor@siteledger.test';
const SUPERVISOR_EMAIL = 'test.supervisor2@siteledger.test';

async function main() {
  const sites = await prisma.site.findMany({ orderBy: { createdAt: 'asc' }, take: 2 });
  if (sites.length < 2) {
    throw new Error(
      `Need at least 2 existing sites to seed this test data (found ${sites.length}). Create another Site first.`,
    );
  }
  const [siteA, siteB] = sites;
  const hashed = await bcrypt.hash(TEST_PASSWORD, 10);

  // ─── TEST contractor — assigned to BOTH sites ────────────────────────────
  let contractorUser = await prisma.user.findUnique({ where: { email: CONTRACTOR_EMAIL } });
  if (contractorUser) {
    console.log(`Already exists, skipping: ${CONTRACTOR_EMAIL}`);
  } else {
    contractorUser = await prisma.$transaction(async (tx) => {
      const contractor = await tx.contractor.create({ data: { name: 'TEST Contractor (Phase 3 QA)' } });
      const user = await tx.user.create({
        data: {
          name: 'TEST Contractor (Phase 3 QA)',
          email: CONTRACTOR_EMAIL,
          password: hashed,
          role: 'contractor',
          contractorId: contractor.id,
        },
      });
      await tx.userSite.createMany({
        data: [siteA, siteB].map((site) => ({ userId: user.id, siteId: site.id })),
      });
      return user;
    });
    console.log(`Created: ${CONTRACTOR_EMAIL} — assigned to "${siteA.name}" and "${siteB.name}"`);
  }

  // ─── TEST supervisor — assigned to siteA ONLY ────────────────────────────
  let supervisorUser = await prisma.user.findUnique({ where: { email: SUPERVISOR_EMAIL } });
  if (supervisorUser) {
    console.log(`Already exists, skipping: ${SUPERVISOR_EMAIL}`);
  } else {
    supervisorUser = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: 'TEST Supervisor 2 (Phase 3 QA)',
          email: SUPERVISOR_EMAIL,
          password: hashed,
          role: 'site_supervisor',
        },
      });
      await tx.userSite.create({ data: { userId: user.id, siteId: siteA.id } });
      return user;
    });
    console.log(`Created: ${SUPERVISOR_EMAIL} — assigned to "${siteA.name}" only`);
  }

  console.log('\n--- Login credentials (TEST data, same password for both) ---');
  console.log(`Contractor : ${CONTRACTOR_EMAIL} / ${TEST_PASSWORD}  (sites: "${siteA.name}", "${siteB.name}")`);
  console.log(`Supervisor : ${SUPERVISOR_EMAIL} / ${TEST_PASSWORD}  (site: "${siteA.name}" only)`);
  console.log('\nWhat to test with these two accounts:');
  console.log(`  - Log in as the contractor, submit a Work Done / Demand / GRN request on "${siteA.name}"`);
  console.log(`    -> the TEST supervisor (shares that site) should see and be able to act on it.`);
  console.log(`  - Submit another request on "${siteB.name}"`);
  console.log(`    -> the TEST supervisor must NOT see it (not assigned to that site) — this is the`);
  console.log(`       site-scoping behaviour from Phase 1, now exercised through the mobile forms.`);
  console.log('\nTo remove this TEST data afterwards (run in order, via psql or Prisma Studio):');
  console.log(`  1. Delete any WorkDoneRequest / DemandRequest / GoodsReceipt created by these two test users.`);
  console.log(`  2. DELETE FROM "UserSite" WHERE "userId" IN (SELECT id FROM "User" WHERE email IN ('${CONTRACTOR_EMAIL}', '${SUPERVISOR_EMAIL}'));`);
  console.log(`  3. DELETE FROM "User" WHERE email IN ('${CONTRACTOR_EMAIL}', '${SUPERVISOR_EMAIL}');`);
  console.log(`  4. DELETE FROM "Contractor" WHERE name = 'TEST Contractor (Phase 3 QA)';`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
