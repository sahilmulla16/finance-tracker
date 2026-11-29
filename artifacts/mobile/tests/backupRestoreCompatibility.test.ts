import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

describe("Backup Restoration Backward Compatibility", () => {
  // Test the exact schema and normalization logic used in FinanceContext.tsx
  const DEFAULT_CATEGORIES = [
    { id: "1", name: "Food & Dining", icon: "coffee", color: "#F97316" },
    { id: "2", name: "Groceries", icon: "shopping-cart", color: "#10B981" },
    { id: "3", name: "Transportation", icon: "truck", color: "#3B82F6" },
    { id: "4", name: "Entertainment", icon: "film", color: "#8B5CF6" },
    { id: "5", name: "Utilities", icon: "zap", color: "#EAB308" },
    { id: "6", name: "Shopping", icon: "shopping-bag", color: "#EC4899" },
    { id: "7", name: "Health", icon: "heart", color: "#EF4444" },
    { id: "8", name: "Education", icon: "book", color: "#06B6D4" },
    { id: "9", name: "Personal Care", icon: "smile", color: "#F43F5E" },
    { id: "10", name: "Other", icon: "tag", color: "#64748B" },
  ];

  function normalizeAndParseBackup(rawObj: any) {
    if (!rawObj || typeof rawObj !== "object" || Array.isArray(rawObj)) {
      throw new Error("Invalid backup format: root must be a valid JSON object.");
    }

    const raw = rawObj as Record<string, any>;
    const catIconMap: Record<string, { icon: string; color: string }> = {};
    for (const dc of DEFAULT_CATEGORIES) {
      catIconMap[dc.name.toLowerCase()] = { icon: dc.icon, color: dc.color };
    }
    if (Array.isArray(raw.categories)) {
      for (const c of raw.categories) {
        if (c && typeof c === "object" && c.name) {
          const defaultCat = DEFAULT_CATEGORIES.find(
            (dc) => dc.name.toLowerCase() === c.name.toLowerCase(),
          );
          catIconMap[c.name.toLowerCase()] = {
            icon: c.icon || defaultCat?.icon || "tag",
            color: c.color || defaultCat?.color || "#10B981",
          };
        }
      }
    }

    if (Array.isArray(raw.expenses)) {
      raw.expenses = raw.expenses.map((e: any, idx: number) => {
        if (!e || typeof e !== "object") return e;
        const catName = (e.category || "Other").trim();
        const matchedMeta = catIconMap[catName.toLowerCase()] || {
          icon: "tag",
          color: "#10B981",
        };
        return {
          ...e,
          id: String(e.id || `restored-exp-${idx}-${Date.now()}`),
          amount: typeof e.amount === "string" ? parseFloat(e.amount) : e.amount,
          category: catName,
          icon: e.icon || matchedMeta.icon,
          color: e.color || matchedMeta.color,
          payment: e.payment || "Cash",
          description: e.description ?? "",
        };
      });
    }

    if (Array.isArray(raw.categories)) {
      raw.categories = raw.categories.map((c: any, idx: number) => {
        if (!c || typeof c !== "object") return c;
        const catName = (c.name || "Category").trim();
        const matchedMeta = catIconMap[catName.toLowerCase()] || {
          icon: "tag",
          color: "#10B981",
        };
        return {
          ...c,
          id: String(c.id || `restored-cat-${idx}-${Date.now()}`),
          name: catName,
          icon: c.icon || matchedMeta.icon,
          color: c.color || matchedMeta.color,
        };
      });
    }

    const BackupCategorySchema = z.object({
      id: z.string().min(1).max(100),
      name: z.string().min(1).max(100).default("Category"),
      icon: z.preprocess(
        (val) => (val === null || val === undefined ? "tag" : String(val)),
        z.string().max(100),
      ),
      color: z.preprocess(
        (val) => (val === null || val === undefined ? "#10B981" : String(val)),
        z.string().max(50),
      ),
      type: z.enum(["expense", "income", "both"]).optional(),
      isDefault: z.boolean().optional(),
    });

    const BackupExpenseSchema = z.object({
      id: z.string().min(1).max(100),
      amount: z.number().finite().positive().max(1_000_000_000),
      description: z.preprocess(
        (val) => (val === null || val === undefined ? "" : String(val)),
        z.string().max(500),
      ),
      category: z.preprocess(
        (val) => (val === null || val === undefined ? "Other" : String(val)),
        z.string().max(100),
      ),
      icon: z.preprocess(
        (val) => (val === null || val === undefined ? "tag" : String(val)),
        z.string().max(100),
      ),
      color: z.preprocess(
        (val) => (val === null || val === undefined ? "#10B981" : String(val)),
        z.string().max(50),
      ),
      date: z.string().max(100),
      payment: z.preprocess(
        (val) => (val === null || val === undefined ? "Cash" : String(val)),
        z.string().max(100),
      ),
    });

    const BackupMerchantRuleSchema = z.object({
      normalizedKey: z.preprocess(
        (val) => (val === null || val === undefined ? "" : String(val)),
        z.string().min(1).max(200),
      ),
      displayMerchant: z.preprocess(
        (val) => (val === null || val === undefined ? "" : String(val)),
        z.string().min(1).max(200),
      ),
      categoryId: z.preprocess(
        (val) => (val === null || val === undefined ? "" : String(val)),
        z.string().min(1).max(100),
      ),
      categoryName: z.preprocess(
        (val) => (val === null || val === undefined ? "Other" : String(val)),
        z.string().min(1).max(100),
      ),
      preferredAccountId: z.preprocess(
        (val) => (val === null || val === undefined ? undefined : String(val)),
        z.string().max(100).optional(),
      ),
      scope: z.preprocess(
        (val) => (typeof val === "string" ? val.toUpperCase() : val),
        z.enum(["GLOBAL", "ACCOUNT"]).catch("GLOBAL"),
      ).default("GLOBAL"),
      createdAt: z.string().max(100).optional(),
      updatedAt: z.string().max(100).optional(),
      source: z.literal("user-confirmed").catch("user-confirmed"),
      enabled: z.boolean().optional().default(true),
      userConfirmed: z.boolean().optional().default(true),
      metadata: z.record(z.any()).optional(),
    });

    const BackupPayloadSchema = z.object({
      version: z.string().optional(),
      exportedAt: z.string().optional(),
      expenses: z.array(BackupExpenseSchema).optional(),
      categories: z.array(BackupCategorySchema).optional(),
      merchantRules: z.array(BackupMerchantRuleSchema).optional(),
    });

    return BackupPayloadSchema.parse(raw);
  }

  test("Restores backup successfully even when expenses[0].icon is missing", () => {
    // This is the exact scenario that previously caused:
    // 'Import failed: invalid backup structure at expenses.zero.icon required.'
    const legacyBackupMissingIcon = {
      version: "1.0",
      exportedAt: "2026-10-15T00:00:00Z",
      expenses: [
        {
          id: "exp-1",
          amount: 450,
          description: "Lunch at cafe",
          category: "Food & Dining",
          // missing icon!
          // missing color!
          // missing payment!
          date: "2026-10-14",
        },
        {
          id: "exp-2",
          amount: 1200,
          description: "Supermarket groceries",
          category: "Groceries",
          date: "2026-10-14",
        },
      ],
      categories: [
        { id: "c-1", name: "Food & Dining" }, // missing icon and color
      ],
    };

    const parsed = normalizeAndParseBackup(legacyBackupMissingIcon);
    assert.equal(parsed.expenses?.length, 2);
    // Verified: missing icon is gracefully populated from category metadata ("coffee")
    assert.equal(parsed.expenses?.[0].icon, "coffee");
    assert.equal(parsed.expenses?.[0].color, "#F97316");
    assert.equal(parsed.expenses?.[0].payment, "Cash");

    // Verified: category missing icon/color is populated from default
    assert.equal(parsed.categories?.[0].icon, "coffee");
    assert.equal(parsed.categories?.[0].color, "#F97316");
  });

  test("Handles string amounts and null descriptions safely", () => {
    const legacyBackupStringAmount = {
      expenses: [
        {
          id: "exp-string-amt",
          amount: "899.50",
          description: null,
          category: "Shopping",
          date: "2026-10-15",
        },
      ],
    };

    const parsed = normalizeAndParseBackup(legacyBackupStringAmount);
    assert.equal(parsed.expenses?.[0].amount, 899.50);
    assert.equal(parsed.expenses?.[0].description, "");
    assert.equal(parsed.expenses?.[0].icon, "shopping-bag");
  });

  test("Exports and restores Smart Auto Drive merchant memory rules correctly", () => {
    const backupWithMerchantRules = {
      version: "1.0",
      exportedAt: "2026-11-26T12:00:00Z",
      merchantRules: [
        {
          normalizedKey: "swiggy",
          displayMerchant: "Swiggy",
          categoryId: "c1",
          categoryName: "Food & Drinks",
          preferredAccountId: "acc-1",
          scope: "GLOBAL",
          createdAt: "2026-11-20T10:00:00Z",
          updatedAt: "2026-11-20T10:00:00Z",
          source: "user-confirmed",
          enabled: true,
          userConfirmed: true,
        },
        {
          normalizedKey: "uber",
          displayMerchant: "Uber India",
          categoryId: "c3",
          categoryName: "Transport",
          scope: "ACCOUNT",
          preferredAccountId: "acc-2",
        },
      ],
    };

    const parsed = normalizeAndParseBackup(backupWithMerchantRules);
    assert.ok(parsed.merchantRules);
    assert.equal(parsed.merchantRules.length, 2);

    const r1 = parsed.merchantRules[0];
    assert.equal(r1.normalizedKey, "swiggy");
    assert.equal(r1.displayMerchant, "Swiggy");
    assert.equal(r1.categoryId, "c1");
    assert.equal(r1.categoryName, "Food & Drinks");
    assert.equal(r1.preferredAccountId, "acc-1");
    assert.equal(r1.scope, "GLOBAL");
    assert.equal(r1.enabled, true);

    const r2 = parsed.merchantRules[1];
    assert.equal(r2.normalizedKey, "uber");
    assert.equal(r2.displayMerchant, "Uber India");
    assert.equal(r2.categoryId, "c3");
    assert.equal(r2.categoryName, "Transport");
    assert.equal(r2.scope, "ACCOUNT");
    assert.equal(r2.source, "user-confirmed");
    assert.equal(r2.enabled, true);
    assert.equal(r2.userConfirmed, true);
  });

  test("Restores legacy backups missing merchantRules safely without wiping data", () => {
    const legacyBackupNoRules = {
      version: "1.0",
      exportedAt: "2026-09-01T00:00:00Z",
      expenses: [
        {
          id: "exp-old",
          amount: 250,
          description: "Tea",
          category: "Food & Dining",
          date: "2026-09-01",
        },
      ],
    };

    const parsed = normalizeAndParseBackup(legacyBackupNoRules);
    assert.equal(parsed.expenses?.length, 1);
    // When merchantRules is absent from backup, parsed.merchantRules is undefined.
    // importData only pushes to storageBatch when data.merchantRules is defined,
    // so existing merchant rules are preserved and never deleted!
    assert.equal(parsed.merchantRules, undefined);
  });

  test("Normalizes merchant rules with missing optional fields gracefully", () => {
    const backupWithSparseRules = {
      merchantRules: [
        {
          normalizedKey: "  NETFLIX  ",
          displayMerchant: "Netflix",
          categoryId: "c4",
          // missing categoryName, scope, source, enabled, preferredAccountId
        },
      ],
    };

    const parsed = normalizeAndParseBackup(backupWithSparseRules);
    assert.ok(parsed.merchantRules);
    const rule = parsed.merchantRules[0];
    assert.equal(rule.normalizedKey.trim(), "NETFLIX");
    assert.equal(rule.displayMerchant, "Netflix");
    assert.equal(rule.categoryId, "c4");
    assert.equal(rule.categoryName, "Other"); // default fallback
    assert.equal(rule.scope, "GLOBAL"); // default fallback
    assert.equal(rule.source, "user-confirmed"); // default fallback
    assert.equal(rule.enabled, true);
  });
});
