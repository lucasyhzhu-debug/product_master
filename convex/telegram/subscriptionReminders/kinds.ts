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

/** Roles whose reminders are switched off. Crons stay registered (and the
 *  cron tests keep guarding their schedules) but the sender + watchdog no-op.
 *  2026-12-04: both roles muted at owner request (all 6 subscription reminders).
 *  Remove "subscription-ops" to restore the 5 ops nudges, "founders" to restore
 *  the daily delivery-progress summary. */
const MUTED_ROLES: ReadonlySet<TelegramRole> = new Set<TelegramRole>(["subscription-ops", "founders"]);

export function isKindMuted(kind: ReminderKind): boolean {
  return MUTED_ROLES.has(roleForKind(kind));
}
