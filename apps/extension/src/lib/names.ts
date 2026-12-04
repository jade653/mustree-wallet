import type { Messages } from '@/i18n';
import type { Account } from '@mustree/wallet-core';

/** User label, or the localized default name ("계정 1" / "Account 1"). */
export function accountName(m: Messages, account: Account): string {
  return account.label ?? m.common.accountName(account.index);
}
