import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  groupSpendingTransactions,
  invalidateSpendingGroupCache,
} from '../utils/spendingGrouping';
import type { Transaction } from '../context/FinanceContext';

function makeSyntheticTransactions(count: number): Transaction[] {
  const txs: Transaction[] = [];
  const months = ['07', '08', '09', '10', '11'];
  for (let i = 0; i < count; i++) {
    const m = months[i % months.length];
    const day = String((i % 28) + 1).padStart(2, '0');
    txs.push({
      id: `syn-${i}`,
      type: 'EXPENSE',
      amount: 100 + (i % 500),
      description: `Merchant ${i % 15}`,
      category: 'Food',
      date: `2026-${m}-${day}`,
      time: '12:00 PM',
      accountId: 'acc-1',
      createdAt: `2026-${m}-${day}T12:00:00Z`,
      updatedAt: `2026-${m}-${day}T12:00:00Z`,
    });
  }
  return txs;
}

describe('Zeno Finance — Spending Grouping, Lazy Rendering & Performance', () => {
  it('1. YEARLY groups by month in reverse chronological order with all collapsed by default', () => {
    invalidateSpendingGroupCache();
    const txs = makeSyntheticTransactions(133);
    const res = groupSpendingTransactions(txs, 'YEARLY', '2026-11-29');

    assert.equal(res.defaultExpandedGroupId, null);
    assert.equal(res.groups.length, 5);
    assert.equal(res.groups[0].id, '2026-11');
    assert.equal(res.groups[0].label, 'November');
    assert.equal(res.groups[4].id, '2026-07');

    const totalCount = res.groups.reduce((s, g) => s + g.transactionCount, 0);
    const totalSum = res.groups.reduce((s, g) => s + g.totalSpending, 0);
    const expectedSum = txs.reduce((s, t) => s + t.amount, 0);
    assert.equal(totalCount, 133);
    assert.equal(totalSum, expectedSum);
  });

  it('2. MONTHLY groups by date with Today/Yesterday labels and expands latest date by default', () => {
    invalidateSpendingGroupCache();
    const txs: Transaction[] = [
      { id: 'm1', type: 'EXPENSE', amount: 666, description: 'Mobile Plan', category: 'Internet', date: '2026-11-29', time: '10:00 AM', accountId: 'a1', createdAt: '', updatedAt: '' },
      { id: 'm2', type: 'EXPENSE', amount: 1000, description: 'Goal', category: 'Goals', date: '2026-11-28', time: '11:00 AM', accountId: 'a1', createdAt: '', updatedAt: '' },
      { id: 'm3', type: 'EXPENSE', amount: 450, description: 'Swiggy', category: 'Food', date: '2026-11-27', time: '08:00 PM', accountId: 'a1', createdAt: '', updatedAt: '' },
    ];
    const res = groupSpendingTransactions(txs, 'MONTHLY', '2026-11-29');
    assert.equal(res.groups.length, 3);
    assert.equal(res.defaultExpandedGroupId, '2026-11-29');
    assert.ok(res.groups[0].label.includes('Today'));
    assert.ok(res.groups[1].label.includes('Yesterday'));
  });

  it('3. WEEKLY groups by weekday + date and expands latest day by default', () => {
    invalidateSpendingGroupCache();
    const txs: Transaction[] = [
      { id: 'w1', type: 'EXPENSE', amount: 666, description: 'Mobile Plan', category: 'Internet', date: '2026-11-29', time: '10:00 AM', accountId: 'a1', createdAt: '', updatedAt: '' },
      { id: 'w2', type: 'EXPENSE', amount: 500, description: 'Fuel', category: 'Transport', date: '2026-11-27', time: '09:00 AM', accountId: 'a1', createdAt: '', updatedAt: '' },
    ];
    const res = groupSpendingTransactions(txs, 'WEEKLY', '2026-11-29');
    assert.equal(res.groups.length, 2);
    assert.equal(res.defaultExpandedGroupId, '2026-11-29');
    assert.ok(res.groups[0].label.startsWith('Sunday, 29 Nov'));
  });

  it('4. DAILY returns empty groups for flat virtualized rendering', () => {
    const txs = makeSyntheticTransactions(20);
    const res = groupSpendingTransactions(txs, 'DAILY', '2026-11-29');
    assert.equal(res.groups.length, 0);
    assert.equal(res.defaultExpandedGroupId, null);
  });

  it('5. Scales smoothly across 133, 500, 1,000, 5,000, and 10,000 synthetic transactions', () => {
    const sizes = [133, 500, 1000, 5000, 10000];
    for (const n of sizes) {
      invalidateSpendingGroupCache();
      const txs = makeSyntheticTransactions(n);
      const t0 = performance.now();
      const res = groupSpendingTransactions(txs, 'YEARLY', '2026-11-29');
      const elapsedMs = performance.now() - t0;

      // Collapsed YEARLY renders only 5 group headers regardless of N!
      assert.equal(res.groups.length, 5);
      assert.equal(res.defaultExpandedGroupId, null);
      assert.ok(elapsedMs < 150, `Grouping ${n} txs took ${elapsedMs.toFixed(2)}ms`);

      // Cached second call should be near-instant (<1ms)
      const c0 = performance.now();
      groupSpendingTransactions(txs, 'YEARLY', '2026-11-29');
      const cachedMs = performance.now() - c0;
      assert.ok(cachedMs < 2, `Cached grouping ${n} txs took ${cachedMs.toFixed(2)}ms`);
    }
  });
});
