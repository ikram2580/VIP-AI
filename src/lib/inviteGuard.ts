/**
 * Default referral code pre-filled on registration.
 * Fixed-code restriction has been removed: users may keep this code or change it to any code.
 */
export const DEFAULT_INVITE_CODE = 'YJBB5BN';

export function isAuthorizedInviteCode(_raw?: string | null): boolean {
  return true;
}
