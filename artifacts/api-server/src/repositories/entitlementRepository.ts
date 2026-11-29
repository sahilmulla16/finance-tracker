import { eq, and, sql } from "drizzle-orm";
import {
  userEntitlementsTable,
  rewardClaimsTable,
  waitlistTable,
  UserEntitlementRecord,
  InsertUserEntitlementRecord,
  RewardClaim,
  InsertRewardClaim,
  WaitlistEntry,
  InsertWaitlistEntry,
} from "@workspace/db/schema";
import { db } from "@workspace/db";
import { logger } from "../lib/logger";

export interface IEntitlementRepository {
  getUserEntitlements(userId: string): Promise<UserEntitlementRecord[]>;
  createUserEntitlement(data: InsertUserEntitlementRecord): Promise<UserEntitlementRecord>;
  getUserRewardClaims(userId: string): Promise<RewardClaim[]>;
  createRewardClaim(data: InsertRewardClaim): Promise<RewardClaim>;
  findWaitlistByNormalizedEmail(emailNormalized: string): Promise<WaitlistEntry | null>;
  claimWaitlistEntry(id: string, userId: string): Promise<boolean>;
  addWaitlistEntry(data: InsertWaitlistEntry): Promise<WaitlistEntry>;
}

/**
 * PostgreSQL / Drizzle implementation of Entitlement Repository.
 */
export class DrizzleEntitlementRepository implements IEntitlementRepository {
  async getUserEntitlements(userId: string): Promise<UserEntitlementRecord[]> {
    return await db
      .select()
      .from(userEntitlementsTable)
      .where(eq(userEntitlementsTable.userId, userId));
  }

  async createUserEntitlement(
    data: InsertUserEntitlementRecord
  ): Promise<UserEntitlementRecord> {
    const [inserted] = await db
      .insert(userEntitlementsTable)
      .values(data)
      .returning();
    return inserted;
  }

  async getUserRewardClaims(userId: string): Promise<RewardClaim[]> {
    return await db
      .select()
      .from(rewardClaimsTable)
      .where(eq(rewardClaimsTable.userId, userId));
  }

  async createRewardClaim(data: InsertRewardClaim): Promise<RewardClaim> {
    const [inserted] = await db
      .insert(rewardClaimsTable)
      .values(data)
      .returning();
    return inserted;
  }

  async findWaitlistByNormalizedEmail(
    emailNormalized: string
  ): Promise<WaitlistEntry | null> {
    const [entry] = await db
      .select()
      .from(waitlistTable)
      .where(eq(waitlistTable.emailNormalized, emailNormalized))
      .limit(1);
    return entry || null;
  }

  async claimWaitlistEntry(id: string, userId: string): Promise<boolean> {
    const result = await db
      .update(waitlistTable)
      .set({
        status: "claimed",
        claimedBy: userId,
        claimedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(and(eq(waitlistTable.id, id), eq(waitlistTable.status, "registered")));
    
    // Result contains count of updated rows in node-postgres
    return ((result as any).rowCount ?? 1) > 0;
  }

  async addWaitlistEntry(data: InsertWaitlistEntry): Promise<WaitlistEntry> {
    const [entry] = await db
      .insert(waitlistTable)
      .values(data)
      .returning();
    return entry;
  }
}

/**
 * In-Memory Entitlement Repository for deterministic, ultra-fast automated unit testing
 * and offline development without an active PostgreSQL instance.
 */
export class InMemoryEntitlementRepository implements IEntitlementRepository {
  private entitlements: UserEntitlementRecord[] = [];
  private claims: RewardClaim[] = [];
  private waitlist: WaitlistEntry[] = [];

  async getUserEntitlements(userId: string): Promise<UserEntitlementRecord[]> {
    return this.entitlements.filter((e) => e.userId === userId);
  }

  async createUserEntitlement(
    data: InsertUserEntitlementRecord
  ): Promise<UserEntitlementRecord> {
    const record: UserEntitlementRecord = {
      id: data.id || crypto.randomUUID(),
      userId: data.userId,
      email: data.email,
      entitlementKey: data.entitlementKey || "premium",
      source: data.source || "welcome_trial",
      status: data.status || "active",
      startsAt: data.startsAt ? new Date(data.startsAt) : new Date(),
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      tier: data.tier || "free",
      isActive: data.isActive ?? true,
      grantedReason: data.grantedReason || null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.entitlements.push(record);
    return record;
  }

  async getUserRewardClaims(userId: string): Promise<RewardClaim[]> {
    return this.claims.filter((c) => c.userId === userId);
  }

  async createRewardClaim(data: InsertRewardClaim): Promise<RewardClaim> {
    // Enforce UNIQUE (userId, rewardKey)
    const existing = this.claims.find(
      (c) => c.userId === data.userId && c.rewardKey === data.rewardKey
    );
    if (existing) {
      const err: any = new Error("Unique constraint violation: duplicate reward claim");
      err.code = "23505";
      throw err;
    }

    const record: RewardClaim = {
      id: data.id || crypto.randomUUID(),
      userId: data.userId,
      rewardKey: data.rewardKey,
      claimedAt: data.claimedAt ? new Date(data.claimedAt) : new Date(),
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      metadata: data.metadata || {},
      createdAt: new Date(),
    };
    this.claims.push(record);
    return record;
  }

  async findWaitlistByNormalizedEmail(
    emailNormalized: string
  ): Promise<WaitlistEntry | null> {
    return (
      this.waitlist.find((w) => w.emailNormalized === emailNormalized) || null
    );
  }

  async claimWaitlistEntry(id: string, userId: string): Promise<boolean> {
    const index = this.waitlist.findIndex(
      (w) => w.id === id && w.status === "registered"
    );
    if (index === -1) return false;

    this.waitlist[index] = {
      ...this.waitlist[index],
      status: "claimed",
      claimedBy: userId,
      claimedAt: new Date(),
      updatedAt: new Date(),
    };
    return true;
  }

  async addWaitlistEntry(data: InsertWaitlistEntry): Promise<WaitlistEntry> {
    const existing = this.waitlist.find(
      (w) => w.emailNormalized === data.emailNormalized
    );
    if (existing) {
      const err: any = new Error("Unique constraint violation: duplicate waitlist email");
      err.code = "23505";
      throw err;
    }

    const entry: WaitlistEntry = {
      id: data.id || crypto.randomUUID(),
      email: data.email,
      emailNormalized: data.emailNormalized,
      status: data.status || "registered",
      registeredAt: data.registeredAt ? new Date(data.registeredAt) : new Date(),
      claimedBy: data.claimedBy || null,
      claimedAt: data.claimedAt ? new Date(data.claimedAt) : null,
      metadata: data.metadata || {},
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.waitlist.push(entry);
    return entry;
  }

  // Test helper to clear state
  clear() {
    this.entitlements = [];
    this.claims = [];
    this.waitlist = [];
  }
}

let activeRepository: IEntitlementRepository | null = null;

export function getEntitlementRepository(): IEntitlementRepository {
  if (!activeRepository) {
    if (process.env.DATABASE_URL) {
      activeRepository = new DrizzleEntitlementRepository();
    } else if (process.env.NODE_ENV !== "production" && process.env.ENTITLEMENT_STORAGE === "memory") {
      activeRepository = new InMemoryEntitlementRepository();
    } else {
      throw new Error("DATABASE_URL is required; development memory storage requires ENTITLEMENT_STORAGE=memory.");
    }
  }
  return activeRepository;
}

export function setEntitlementRepository(repo: IEntitlementRepository): void {
  activeRepository = repo;
}

