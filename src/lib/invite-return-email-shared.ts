export const INVITE_RETURN_EMAIL_TEST_VERSION = "ja_invite_return_email_v1_20261210";
export type InviteReturnEmailArm = "prompt" | "control";

export function isValidFriendNotifyEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email);
}
