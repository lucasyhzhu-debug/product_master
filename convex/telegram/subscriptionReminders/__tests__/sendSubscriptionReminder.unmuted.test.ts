import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { convexTest } from "convex-test";
import schema from "../../../schema";
import { internal } from "../../../_generated/api";

// Re-enable path: force every kind un-muted (as if MUTED_REMINDER_ROLES were emptied)
// and prove the sender still sends and records a receipt. Guards against a broken or
// inverted mute guard that would otherwise ship once the mute suite skips.
vi.mock("../kinds", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../kinds")>();
  return { ...actual, isKindMuted: () => false };
});

const modules = import.meta.glob("/convex/**/*.ts");
const fns = internal.telegram.subscriptionReminders.sendSubscriptionReminder;

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("TELEGRAM_BOT_TOKEN", "test-token");
  vi.stubEnv("TELEGRAM_FALLBACK_ROLE", undefined);
  vi.stubEnv("TELEGRAM_CHAT_ID", undefined);
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }), { status: 200 }),
  );
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("un-muted subscription reminders (re-enable path)", () => {
  it.each([
    ["today-deliveries", "subscription-ops"],
    ["weekly-delivery-progress", "founders"],
  ] as const)("%s sends to the %s chat and records a receipt", async (kind, role) => {
    const t = convexTest(schema, modules);
    await t.run(async (ctx) => {
      await ctx.db.insert("telegramChats", {
        chatId: "-777", chatType: "supergroup", title: role,
        role, registeredAt: 0, lastSeenAt: 0,
      });
    });

    await expect(t.action(fns.sendSubscriptionReminder, { kind })).resolves.toEqual({ sent: true });

    expect(fetchMock).toHaveBeenCalled();
    const body = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(body.chat_id).toBe("-777");
    const receipts = await t.run((ctx) => ctx.db.query("telegramDeliveries").collect());
    expect(receipts).toHaveLength(1);
    expect(receipts[0].slotKey).toContain(`sub:${kind}:`);
  });
});
