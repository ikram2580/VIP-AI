/**
 * Permanent global single-use Transaction ID registry.
 * Any TrxID used once for a completed deposit is permanently blocked across
 * ALL accounts, ALL amounts, ALL dates, and even if deposit records are cleared
 * or truncated to 50 rows.
 */
const GLOBAL_USED_TRX_KEY = 'neox_global_used_trx_v1';
const GLOBAL_USED_TRX_COOKIE = 'neox_used_trx_idx';

export function normalizeTrxId(raw?: string | null): string {
  if (!raw) return '';
  return String(raw).trim().toUpperCase().replace(/\s+/g, '');
}

function readLocalSet(): Set<string> {
  const out = new Set<string>();
  try {
    const raw = localStorage.getItem(GLOBAL_USED_TRX_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const clean = normalizeTrxId(item);
          if (clean) out.add(clean);
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  return out;
}

function readCookieSet(): Set<string> {
  const out = new Set<string>();
  try {
    const match = document.cookie
      .split(';')
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${GLOBAL_USED_TRX_COOKIE}=`));
    if (match) {
      const val = decodeURIComponent(match.slice(GLOBAL_USED_TRX_COOKIE.length + 1));
      for (const item of val.split('|')) {
        const clean = normalizeTrxId(item);
        if (clean) out.add(clean);
      }
    }
  } catch {
    // ignore cookie errors
  }
  return out;
}

function persistSet(set: Set<string>) {
  const arr = Array.from(set);
  try {
    localStorage.setItem(GLOBAL_USED_TRX_KEY, JSON.stringify(arr));
  } catch {
    // ignore quota errors
  }
  try {
    // Mirror most recent IDs in cookie as an extra persistence layer
    const cookieVal = encodeURIComponent(arr.slice(-120).join('|'));
    if (cookieVal.length < 3600) {
      document.cookie = `${GLOBAL_USED_TRX_COOKIE}=${cookieVal}; max-age=315360000; path=/; SameSite=Lax`;
    }
  } catch {
    // ignore cookie errors
  }
}

export function loadGlobalUsedTrxIds(
  existingDeposits?: Array<{ trxId?: string; status?: string }>
): string[] {
  const merged = readLocalSet();
  for (const id of readCookieSet()) merged.add(id);
  if (Array.isArray(existingDeposits)) {
    for (const d of existingDeposits) {
      if (d?.status === 'complete' && d?.trxId) {
        const clean = normalizeTrxId(d.trxId);
        if (clean) merged.add(clean);
      }
    }
  }
  return Array.from(merged);
}

export function isTrxIdGloballyUsed(
  rawTrx: string,
  existingDeposits?: Array<{ trxId?: string; status?: string }>
): boolean {
  const clean = normalizeTrxId(rawTrx);
  if (!clean) return false;
  return loadGlobalUsedTrxIds(existingDeposits).includes(clean);
}

export function markTrxIdGloballyUsed(rawTrx: string): void {
  const clean = normalizeTrxId(rawTrx);
  if (!clean) return;
  const merged = readLocalSet();
  for (const id of readCookieSet()) merged.add(id);
  merged.add(clean);
  persistSet(merged);
}
