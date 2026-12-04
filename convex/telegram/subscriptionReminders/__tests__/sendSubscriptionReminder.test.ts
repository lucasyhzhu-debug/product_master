import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convexTest } from "convex-test";
import schema from "../../../schema";
import { internal } from "../../../_generated/api";
import { REMINDER_KINDS, isKindMuted, roleForKind } from "../kinds";

const modules = import.meta.glob("/convex/**/*.ts");
const fns = internal.telegram.subscriptionReminders.sendSubscriptionReminder;
const MUTED = REMINDER_KINDS.filter(isKindMuted);

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env.TELEGRAM_BOT_TOKEN = "test-token";
  delete process.env.TELEGRAM_FALLBACK_ROLE;
  delete process.env.TELEGRAM_CHAT_ID;
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 }),
  );
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  vi.restoreAllMocks();
  delete process.env.TELEGRAM_BOT_TOKEN;
});

/** Seed an assigned chat for every muted role, so a missing guard would actually send. */
async function seedChats(t: ReturnType<typeof convexTest>) {
  const roles = new Set(MUTED.map(roleForKind));
  await t.run(async (ctx) => {
    let i = 0;
    for (const role of roles) {
      await ctx.db.insert("telegramChats", {
        chatId: `-${100 + i++}`, chatType: "supergroup", title: role,
        role, registeredAt: 0, lastSeenAt: 0,
      });
    }
  });
}

// Skips cleanly once nothing is muted — un-muting needs no test edit.
describe.skipIf(MUTED.length === 0)("muted subscription reminders", () => {
  it.each(MUTED)("sender returns { sent: false } for %s without sending or recording a receipt", async (kind) => {
    const t = convexTest(schema, modules);
    await seedChats(t);
    await expect(t.action(fns.sendSubscriptionReminder, { kind })).resolves.toEqual({ sent: false });
    expect(fetchMock).not.toHaveBeenCalled();
    const receipts = await t.run((ctx) => ctx.db.query("telegramDeliveries").collect());
    expect(receipts).toHaveLength(0);
  });

  it.each(MUTED)("sender skips %s even with no token and no chat assigned", async (kind) => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    const t = convexTest(schema, modules);
    await expect(t.action(fns.sendSubscriptionReminder, { kind })).resolves.toEqual({ sent: false });
  });

  it.each(MUTED)("resilient wrapper and watchdog no-op for %s", async (kind) => {
    const t = convexTest(schema, modules);
    await seedChats(t);
    await t.action(fns.sendSubscriptionReminderResilient, { kind });
    await t.action(fns.watchdogSubscriptionReminder, { kind });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
