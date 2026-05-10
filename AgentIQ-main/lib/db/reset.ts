import { db } from './src/index';
import { 
  accountsTable, contactsTable, dealsTable, flowsTable, 
  inboxMessagesTable, messagesTable, appointmentsTable, 
  reviewsTable, pulseEventsTable, flowStepsTable, 
  flowContactsTable, integrationsTable
} from './src/schema';

async function reset() {
  try {
    await db.delete(flowContactsTable);
    await db.delete(flowStepsTable);
    await db.delete(messagesTable);
    await db.delete(inboxMessagesTable);
    await db.delete(reviewsTable);
    await db.delete(appointmentsTable);
    await db.delete(dealsTable);
    await db.delete(flowsTable);
    await db.delete(contactsTable);
    await db.delete(pulseEventsTable);
    await db.delete(accountsTable);
    await db.delete(integrationsTable);
  } catch(e) { console.log('cleanup errors (ok):', (e as any).message); }

  await db.insert(accountsTable).values([
    { name: "Houston HVAC Co.", niche: "home_services", agencyBrand: "ApexPro", status: "active", mrr: 0, leadsThisMonth: 0, aiHandledPercent: 0 },
    { name: "Luminary Med Spa", niche: "med_spa", agencyBrand: "LuxeClinic", status: "active", mrr: 0, leadsThisMonth: 0, aiHandledPercent: 0 },
  ]);

  const accs = await db.select().from(accountsTable);
  console.log('Reset done. Accounts:', accs.map((a: any) => `${a.id}: ${a.name}`).join(', '));
  process.exit(0);
}
reset().catch((e: any) => { console.error(e); process.exit(1); });
