import type { Currency } from "@/context/FinanceContext";

export interface CurrencyBudgetPresetConfig {
  presets: readonly [number, number, number];
  defaultAmount: number;
  swipeStep: number;
  maxAmount: number;
  decimals: number;
}

export const CURRENCY_BUDGET_CONFIGS: Record<
  Currency,
  CurrencyBudgetPresetConfig
> = {
  INR: {
    presets: [10000, 25000, 50000],
    defaultAmount: 25000,
    swipeStep: 500,
    maxAmount: 10_000_000,
    decimals: 0,
  },
  USD: {
    presets: [1000, 2500, 5000],
    defaultAmount: 2500,
    swipeStep: 50,
    maxAmount: 1_000_000,
    decimals: 2,
  },
  EUR: {
    presets: [1000, 2000, 4000],
    defaultAmount: 2000,
    swipeStep: 50,
    maxAmount: 1_000_000,
    decimals: 2,
  },
  GBP: {
    presets: [1000, 2000, 3000],
    defaultAmount: 2000,
    swipeStep: 25,
    maxAmount: 1_000_000,
    decimals: 2,
  },
  AED: {
    presets: [2000, 5000, 10000],
    defaultAmount: 5000,
    swipeStep: 100,
    maxAmount: 2_000_000,
    decimals: 2,
  },
  CAD: {
    presets: [1000, 2500, 5000],
    defaultAmount: 2500,
    swipeStep: 50,
    maxAmount: 1_000_000,
    decimals: 2,
  },
  AUD: {
    presets: [1000, 2500, 5000],
    defaultAmount: 2500,
    swipeStep: 50,
    maxAmount: 1_000_000,
    decimals: 2,
  },
  JPY: {
    presets: [100000, 250000, 500000],
    defaultAmount: 250000,
    swipeStep: 5000,
    maxAmount: 100_000_000,
    decimals: 0,
  },
};

export function getCurrencyBudgetConfig(
  currency: Currency,
): CurrencyBudgetPresetConfig {
  return CURRENCY_BUDGET_CONFIGS[currency] || CURRENCY_BUDGET_CONFIGS.USD;
}

export function formatCompactPresetLabel(
  amount: number,
  symbol: string,
): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    const formattedK = Number.isInteger(k) ? String(k) : k.toFixed(1);
    return `${symbol}${formattedK}k`;
  }
  return `${symbol}${amount}`;
}

export interface AdaptiveRulerScale {
  minorIncrement: number;
  majorIncrement: number;
  minorPerMajor: number;
}

export function getAdaptiveRulerScale(
  currency: Currency,
  amount: number,
): AdaptiveRulerScale {
  const cfg = getCurrencyBudgetConfig(currency);
  const baseMinor = cfg.swipeStep;
  const baseMajor = baseMinor * 10; // e.g., INR 500/5,000, USD 50/500, GBP 25/250, AED 100/1,000, JPY 5,000/50,000

  if (amount > 0 && amount < baseMajor * 0.6) {
    const smallMinor = Math.max(1, Math.round(baseMinor / 5));
    return {
      minorIncrement: smallMinor,
      majorIncrement: smallMinor * 10,
      minorPerMajor: 10,
    };
  }

  if (amount >= baseMajor * 20) {
    const largeMinor = baseMinor * 2;
    return {
      minorIncrement: largeMinor,
      majorIncrement: largeMinor * 10,
      minorPerMajor: 10,
    };
  }

  return {
    minorIncrement: baseMinor,
    majorIncrement: baseMajor,
    minorPerMajor: 10,
  };
}

export function computeIllustrativeDailyAverage(
  monthlyAmount: number,
  decimals: number = 2,
): number {
  if (!Number.isFinite(monthlyAmount) || monthlyAmount <= 0) return 0;
  const raw = monthlyAmount / 30;
  if (decimals === 0) return Math.round(raw);
  return Math.round(raw * 100) / 100;
}
