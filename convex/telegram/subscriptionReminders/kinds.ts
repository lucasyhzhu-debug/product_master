import type { TelegramRole } from "../config";

export const REMINDER_KINDS = [
  "confirm-next-week",
  "invoice-due",
  "today-deliveries",
  "change-cutoff",
  "reconcile",
  "weekly-delivery-progress",
] as const;

export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** Kind → destination Telegram role. The 5 ops nudges → subscription-ops; the
 *  founders delivery-progress summary → founders. A `Record` (not a ternary) so a
 *  new kind added to REMINDER_KINDS is a compile error here until it's routed. */
const ROLE_FOR_KIND: Record<ReminderKind, TelegramRole> = {
  "confirm-next-week": "subscription-ops",
  "invoice-due": "subscription-ops",
  "today-deliveries": "subscription-ops",
  "change-cutoff": "subscription-ops",
  "reconcile": "subscription-ops",
  "weekly-delivery-progress": "founders",
};

export function roleForKind(kind: ReminderKind): TelegramRole {
  return ROLE_FOR_KIND[kind];
}

/** Roles whose SUBSCRIPTION REMINDERS are switched off. Scope: only the kinds in
 *  REMINDER_KINDS — other sends to these chats (e.g. manual announcements) are
 *  unaffected. Any new kind routed to a muted role is muted from day one (the
 *  sender logs "muted" so it's discoverable). Crons stay registered and the
 *  resilient wrapper, sender and watchdog all no-op for a muted kind.
 *  2026-12-04: both roles muted at owner request (all 6 subscription reminders).
 *  To re-enable, remove "subscription-ops" (5 ops nudges) and/or "founders"
 *  (daily delivery-progress summary). Deploy outside the 15 min after a reminder
 *  slot, or that slot's watchdog finds no receipt and posts it late. */
export const MUTED_REMINDER_ROLES: ReadonlySet<TelegramRole> = new Set<TelegramRole>([
  "subscription-ops",
  "founders",
]);

export function isKindMuted(kind: ReminderKind): boolean {
  return MUTED_REMINDER_ROLES.has(roleForKind(kind));
}
