/**
 * Zeno Finance — Efficient Transaction Grouping & Memoized Caching Utility
 *
 * Groups period-filtered transactions in a single O(N) pass:
 * - DAILY:   un-grouped (renders individual virtualized rows)
 * - WEEKLY:  grouped by calendar day (reverse chronological, latest expanded)
 * - MONTHLY: grouped by date (reverse chronological, latest expanded)
 * - YEARLY:  grouped by calendar month (reverse chronological, all collapsed)
 */

import type { Transaction } from '@/context/FinanceContext';
import type { SpendingPeriod } from './dailySpend';

export interface TransactionGroup {
  id: string;
  label: string;
  sublabel: string;
  transactionCount: number;
  totalSpending: number;
  transactionIds: string[];
  transactions: Transaction[];
}

export interface GroupedSpendingResult {
  groups: TransactionGroup[];
  defaultExpandedGroupId: string | null;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const WEEKDAYS = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

function formatDateLabel(
  isoDate: string,
  period: SpendingPeriod,
  todayStr: string,
  yesterdayStr: string,
): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0])) return isoDate;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);

  if (period === 'WEEKLY') {
    const weekday = WEEKDAYS[dt.getDay()] || '';
    const base = `${weekday}, ${d} ${SHORT_MONTHS[m - 1] || ''}`;
    if (isoDate === todayStr) return `${base} · Today`;
    if (isoDate === yesterdayStr) return `${base} · Yesterday`;
    return base;
  }

  // MONTHLY
  const base = `${d} ${MONTH_NAMES[m - 1] || ''}`;
  if (isoDate === todayStr) return `${base} · Today`;
  if (isoDate === yesterdayStr) return `${base} · Yesterday`;
  return base;
}

function getYesterdayIso(todayStr: string): string {
  const parts = todayStr.split('-').map(Number);
  if (parts.length !== 3 || isNaN(parts[0])) return '';
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Lightweight LRU-1 cache keyed by period + transaction signature
let _lastGroupCacheKey = '';
let _lastGroupCacheResult: GroupedSpendingResult | null = null;

export function invalidateSpendingGroupCache(): void {
  _lastGroupCacheKey = '';
  _lastGroupCacheResult = null;
}

export function groupSpendingTransactions(
  transactions: Transaction[],
  period: SpendingPeriod,
  todayStr: string,
): GroupedSpendingResult {
  if (period === 'DAILY' || transactions.length === 0) {
    return { groups: [], defaultExpandedGroupId: null };
  }

  const firstId = transactions[0]?.id || '';
  const lastId = transactions[transactions.length - 1]?.id || '';
  const cacheKey = `${period}|${todayStr}|${transactions.length}|${firstId}|${lastId}`;
  if (_lastGroupCacheResult && _lastGroupCacheKey === cacheKey) {
    return _lastGroupCacheResult;
  }

  const yesterdayStr = getYesterdayIso(todayStr);
  const groupMap = new Map<string, TransactionGroup>();

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const iso = (tx.date || tx.createdAt || '').slice(0, 10);
    if (!iso || iso.length < 7) continue;

    const amt = Math.abs(Number(tx.amount)) || 0;
    const key = period === 'YEARLY' ? iso.slice(0, 7) : iso;

    let group = groupMap.get(key);
    if (!group) {
      let label = key;
      if (period === 'YEARLY') {
        const [y, m] = key.split('-').map(Number);
        label = MONTH_NAMES[(m || 1) - 1] || key;
      } else {
        label = formatDateLabel(key, period, todayStr, yesterdayStr);
      }

      group = {
        id: key,
        label,
        sublabel: '0 transactions',
        transactionCount: 0,
        totalSpending: 0,
        transactionIds: [],
        transactions: [],
      };
      groupMap.set(key, group);
    }

    group.transactionCount += 1;
    group.totalSpending += amt;
    group.transactionIds.push(tx.id);
    group.transactions.push(tx);
  }

  const groups = Array.from(groupMap.values()).sort((a, b) => b.id.localeCompare(a.id));
  for (const g of groups) {
    g.sublabel = `${g.transactionCount} ${g.transactionCount === 1 ? 'transaction' : 'transactions'}`;
  }

  const defaultExpandedGroupId =
    period === 'YEARLY' ? null : groups.length > 0 ? groups[0].id : null;

  const result: GroupedSpendingResult = { groups, defaultExpandedGroupId };
  _lastGroupCacheKey = cacheKey;
  _lastGroupCacheResult = result;
  return result;
}
