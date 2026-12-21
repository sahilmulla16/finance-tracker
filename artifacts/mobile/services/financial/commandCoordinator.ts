export interface FinancialSnapshot {
  revision: string;
  values: Record<string, string>;
}
export interface FinancialBridge {
  version: number;
  enabled: boolean;
  initialize(): Promise<string>;
  snapshot(): Promise<string>;
  commit(command: string): Promise<string>;
  recoveryArchive(): Promise<string>;
}
type Scope = {
  base: FinancialSnapshot;
  values: Record<string, string>;
  states: Map<object, { value: unknown; publish: (value: any) => void }>;
  effects: Array<() => unknown>;
};
const COLLECTIONS = new Set(["transactions", "accounts", "savingsGoals", "recurring_payments"]);
const PREFIX = "@pocketflow/";
const REVISION = PREFIX + "storage_revision";

/** Commands build a private draft, then publish React state only after native commit.
 * The native revision check rejects stale render closures and concurrent native changes.
 * No React updater performs persistence. Nested domain calls share the outer command.
 */
export class FinancialCommandCoordinator {
  private scope?: Scope;
  private tail: Promise<unknown> = Promise.resolve();
  private pending = new Map<string, { command: string; value: unknown; scope: Scope }>();
  private latest?: FinancialSnapshot;
  constructor(readonly bridge: FinancialBridge | undefined, private readonly makeId: () => string) {}
  get enabled() { return this.bridge?.version === 1 && this.bridge.enabled === true; }
  get revision() { return this.latest?.revision ?? null; }
  get active() { return Boolean(this.scope); }

  private parse(value: string): FinancialSnapshot {
    const parsed = JSON.parse(value);
    if (typeof parsed.revision !== "string" || !parsed.values || typeof parsed.values !== "object") throw new Error("Invalid financial snapshot");
    return parsed;
  }
  state<T>(key: object, current: T, update: T | ((previous: T) => T), publish: (value: T) => void): void {
    if (!this.enabled || !this.scope) {
      publish(typeof update === "function" ? (update as (previous: T) => T)(current) : update);
      return;
    }
    const previous = this.scope.states.has(key) ? this.scope.states.get(key)!.value as T : current;
    const value = typeof update === "function" ? (update as (previous: T) => T)(previous) : update;
    this.scope.states.set(key, { value, publish });
  }
  effect(action: () => unknown): void {
    if (this.enabled && this.scope) this.scope.effects.push(action);
    else void action();
  }
  async getItem(key: string): Promise<string | null> {
    if (this.scope) return key === REVISION ? this.scope.base.revision : this.scope.values[key] ?? null;
    const snapshot = this.parse(await this.bridge!.snapshot());
    return key === REVISION ? snapshot.revision : snapshot.values[key] ?? null;
  }
  async setItem(key: string, value: string): Promise<void> {
    if (!this.scope) throw new Error("Financial writes require a command");
    if (key !== REVISION) this.scope.values[key] = value;
  }
  async removeItem(key: string): Promise<void> {
    if (!this.scope) throw new Error("Financial writes require a command");
    if (key !== REVISION) delete this.scope.values[key];
  }

  private compile(scope: Scope, operationId: string): string {
    const patches: object[] = [], documents: object[] = [];
    for (const key of new Set([...Object.keys(scope.base.values), ...Object.keys(scope.values)])) {
      const before = scope.base.values[key], after = scope.values[key];
      if (before === after || key === REVISION) continue;
      const kind = key.slice(PREFIX.length);
      if (COLLECTIONS.has(kind)) {
        const index = (raw?: string) => {
          const rows: unknown = JSON.parse(raw ?? "[]");
          if (!Array.isArray(rows)) throw new Error("Invalid financial collection");
          const result = new Map<string, string>();
          for (const row of rows) {
            if (!row || typeof row.id !== "string" || !row.id.trim() || result.has(row.id)) {
              throw new Error("Missing or duplicate financial record ID");
            }
            result.set(row.id, JSON.stringify(row));
          }
          return result;
        };
        const oldRows = index(before), newRows = index(after);
        for (const id of new Set([...oldRows.keys(), ...newRows.keys()])) {
          if (oldRows.get(id) !== newRows.get(id)) patches.push({ kind, id, expected: oldRows.get(id) ?? null, value: newRows.get(id) ?? null });
        }
      } else documents.push({ key, value: after ?? null });
    }
    return JSON.stringify({ operationId, expectedRevision: scope.base.revision, patches, documents });
  }

  run<T>(identity: string, renderedRevision: string | null, action: () => Promise<T>, hydrate = false): Promise<T> {
    if (!this.enabled) return action();
    const task = this.tail.then(async () => {
      const base = this.parse(await (hydrate ? this.bridge!.initialize() : this.bridge!.snapshot()));
      const retry = this.pending.get(identity);
      if (!hydrate && !retry && renderedRevision !== base.revision) throw new Error("Your financial records changed. Refresh and retry; nothing was saved.");
      const scope: Scope = { base, values: { ...base.values }, states: new Map(), effects: [] };
      this.scope = scope;
      try {
        const value = retry ? retry.value as T : await action();
        const command = retry?.command ?? this.compile(scope, this.makeId());
        this.pending.set(identity, retry ?? { command, value, scope });
        const result = this.parse(await this.bridge!.commit(command));
        this.latest = result;
        this.pending.delete(identity);
        this.scope = undefined;
        // Hydration by the caller uses the committed native snapshot after a retry.
        if (!retry) for (const state of scope.states.values()) state.publish(state.value);
        for (const effect of (retry?.scope ?? scope).effects) { try { await effect(); } catch { /* ancillary feedback cannot undo a durable commit */ } }
        return value;
      } catch (error) {
        // Native conflict/validation errors did not commit; transport errors keep the
        // original operation ID so retry cannot duplicate a successful native write.
        const code = (error as { code?: string })?.code;
        if (code === "FINANCIAL_CONFLICT" || code === "FINANCIAL_VALIDATION") this.pending.delete(identity);
        throw error;
      } finally { this.scope = undefined; }
    });
    this.tail = task.catch(() => undefined);
    return task;
  }
}
