"use client";

/**
 * The private test alert (Figma 10, 19 and 35): a message the host writes once and can play over their own preview
 * from the Control Room's Quick actions, to check how an alert lands. It's the host's alone: kept on this device,
 * never sent to the room, and there's no API behind it.
 */

const KEY = "xtream:creator:test-alert";
export const TEST_ALERT_MAX = 80;
export const TEST_ALERT_DEFAULT = "Thanks for following!";

export function readTestAlert(): string {
  try {
    const v = localStorage.getItem(KEY);
    return v && v.trim() ? v.slice(0, TEST_ALERT_MAX) : TEST_ALERT_DEFAULT;
  } catch {
    return TEST_ALERT_DEFAULT;
  }
}

export function saveTestAlert(message: string) {
  try {
    localStorage.setItem(KEY, message.slice(0, TEST_ALERT_MAX));
  } catch {
    // Not remembered this time.
  }
}
