import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFinance } from "@/context/FinanceContext";
import { Chat } from "@/components/redesign/chat/Chat";
import { syncLiveWallet } from "@/components/redesign/chat/insights/wallet";

const BUDGET_STORAGE_KEY = "@pocketflow/monthly_budget";
const CATEGORY_BUDGETS_KEY = "@pocketflow/category_budgets";

export default function ZenoAIScreen() {
  const isFocused = useIsFocused();
  const params = useLocalSearchParams<{ query?: string; autoSubmit?: string }>();
  const initialQuery = useMemo(() => {
    if (!params.query) return undefined;
    try {
      return decodeURIComponent(String(params.query));
    } catch {
      return String(params.query);
    }
  }, [params.query]);
  const {
    transactions,
    accounts,
    categories,
    savingsGoals,
    recurringPayments,
    settings,
    setVoiceLoggingVisible,
    addTransaction,
  } = useFinance();

  const [monthlyBudget, setMonthlyBudget] = useState(0);

  const loadBudget = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(BUDGET_STORAGE_KEY);
      if (stored) {
        const val = parseFloat(stored);
        if (!isNaN(val) && val > 0) {
          setMonthlyBudget(val);
          return;
        }
      }

      const catStored = await AsyncStorage.getItem(CATEGORY_BUDGETS_KEY);
      if (catStored) {
        try {
          const parsed = JSON.parse(catStored);
          const sum = Object.values(parsed).reduce(
            (acc: number, v: any) => acc + (Number(v) || 0),
            0,
          );
          if (sum > 0) {
            setMonthlyBudget(sum);
            return;
          }
        } catch {}
      }

      const legacyStored = await AsyncStorage.getItem("@pocketflow/budget");
      if (legacyStored) {
        const val = parseFloat(legacyStored);
        if (!isNaN(val) && val > 0) {
          setMonthlyBudget(val);
          return;
        }
      }

      setMonthlyBudget(0);
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    void loadBudget();
  }, [loadBudget]);

  useFocusEffect(
    useCallback(() => {
      void loadBudget();
    }, [loadBudget]),
  );

  // Sync live FinanceContext data into all 28 Zeno AI insight cards before render
  const liveVersion = useMemo(() => {
    syncLiveWallet({
      transactions,
      accounts,
      categories,
      savingsGoals,
      recurringPayments,
      monthlyBudget,
      currency: settings.currency,
    });
    return [
      transactions.length,
      accounts.length,
      categories.length,
      savingsGoals.length,
      recurringPayments.length,
      monthlyBudget,
      settings.currency || "INR",
    ].join(":");
  }, [
    transactions,
    accounts,
    categories,
    savingsGoals,
    recurringPayments,
    monthlyBudget,
    settings.currency,
  ]);

  const displayName = settings.profileName?.trim() || "friend";
  const accountNames = useMemo(() => accounts.map((a) => a.name), [accounts]);

  const handleLogExpense = useCallback(
    (entry: {
      type?: "EXPENSE" | "INCOME";
      amount: number;
      description: string;
      category?: string;
      accountName: string;
    }) => {
      const txType = entry.type === "INCOME" ? "INCOME" : "EXPENSE";
      const matchedAccount =
        accounts.find(
          (a) => a.name.toLowerCase() === entry.accountName.toLowerCase(),
        ) || accounts[0];
      const now = new Date();
      const dateStr = now.toISOString().split("T")[0];
      const timeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
      const defaultCategory =
        txType === "INCOME"
          ? categories.find((c) => c.type === "income")?.name || "Income"
          : categories.find((c) => c.type === "expense" || c.type === "both")?.name || "Food";
      void addTransaction({
        amount: entry.amount,
        type: txType,
        category: entry.category || defaultCategory,
        description: entry.description,
        date: dateStr,
        time: timeStr,
        accountId: matchedAccount?.id,
      });
    },
    [accounts, categories, addTransaction],
  );

  return (
    <View style={{ flex: 1 }}>
      <Chat
        name={displayName}
        paused={!isFocused}
        initialQuery={initialQuery}
        accountNames={accountNames}
        onLogExpense={handleLogExpense}
        exit={() => router.replace("/(tabs)")}
        moments={() => router.push("/zeno-moments")}
        subscriptions={() => router.push("/subscriptions")}
      />
    </View>
  );
}
