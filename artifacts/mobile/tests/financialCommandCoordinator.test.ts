import test from 'node:test';
import assert from 'node:assert/strict';
import { FinancialCommandCoordinator, type FinancialBridge } from '../services/financial/commandCoordinator';

function fixture() {
  const snapshot = { revision: '1', values: { '@pocketflow/transactions': '[]', '@pocketflow/savingsGoals': '[]' } };
  const calls: any[] = [];
  const bridge: FinancialBridge = {
    version: 1, enabled: true,
    initialize: async () => JSON.stringify(snapshot), snapshot: async () => JSON.stringify(snapshot),
    recoveryArchive: async () => '{}',
    commit: async raw => { calls.push(JSON.parse(raw)); return JSON.stringify({ ...snapshot, revision: '2' }); },
  };
  const coordinator = new FinancialCommandCoordinator(bridge, () => 'operation-1');
  return { bridge, calls, coordinator };
}

test('financial command commits goal and transaction together before state and success feedback', async () => {
  const { bridge, calls, coordinator } = fixture();
  let published = false, success = false;
  const commit = bridge.commit;
  bridge.commit = async raw => { assert.equal(published, false); assert.equal(success, false); return commit(raw); };
  await coordinator.run('contribution', '1', async () => {
    await coordinator.setItem('@pocketflow/transactions', JSON.stringify([{ id: 'tx', amount: 20 }]));
    await coordinator.setItem('@pocketflow/savingsGoals', JSON.stringify([{ id: 'goal', savedAmount: 20 }]));
    coordinator.state({}, 0, 20, () => { published = true; });
    coordinator.effect(() => { success = true; });
  });
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].patches.map((p: any) => p.kind).sort(), ['savingsGoals', 'transactions']);
  assert.equal(published, true); assert.equal(success, true);
});

test('failed persistence publishes no state or success and retries the same operation', async () => {
  const { bridge, coordinator } = fixture();
  const attempts: string[] = []; let actions = 0, success = 0;
  bridge.commit = async raw => { attempts.push(raw); if (attempts.length === 1) throw new Error('transport lost'); return JSON.stringify({ revision: '2', values: {} }); };
  const action = async () => {
    actions++;
    await coordinator.setItem('@pocketflow/transactions', '[{"id":"tx"}]');
    coordinator.state({}, 0, 1, () => assert.fail('uncertain draft must not publish'));
    coordinator.effect(() => { success++; });
    return 'saved';
  };
  await assert.rejects(coordinator.run('save', '1', action), /transport/);
  assert.equal(success, 0);
  assert.equal(await coordinator.run('save', '1', action), 'saved');
  assert.equal(actions, 1); assert.equal(success, 1); assert.equal(attempts[0], attempts[1]);
});

test('stale render and duplicate IDs fail before persistence', async () => {
  const { calls, coordinator } = fixture();
  await assert.rejects(coordinator.run('stale', '0', async () => assert.fail('stale action ran')), /changed/);
  await assert.rejects(coordinator.run('duplicate', '1', async () => {
    await coordinator.setItem('@pocketflow/transactions', '[{"id":"same"},{"id":"same"}]');
  }), /duplicate/);
  assert.equal(calls.length, 0);
});
