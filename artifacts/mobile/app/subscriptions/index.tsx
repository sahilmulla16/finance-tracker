import React, { useMemo, useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { useFinance } from "@/context/FinanceContext";
import Tracker from "@/components/redesign/subscriptions/Tracker";
import {
  Brand,
  Page,
  Plan,
  services,
  setSubscriptionCurrency,
} from "@/components/redesign/subscriptions/data";

function matchBrand(name: string): Brand | undefined {
  const lower = name.toLowerCase();
  return (Object.keys(services) as Brand[]).find((b) =>
    lower.includes(b.toLowerCase().split(" ")[0]),
  );
}

export default function SubscriptionsIndexScreen() {
  const {
    recurringPayments,
    updateRecurringPayment,
    deleteRecurringPayment,
    settings,
  } = useFinance();
  const [page, setPage] = useState<Page>("overview");

  useMemo(() => {
    setSubscriptionCurrency(settings.currency || "INR");
  }, [settings.currency]);

  const mappedPlans = useMemo<Plan[]>(() => {
    return (recurringPayments || []).map((rp, idx) => {
      const parsedDate = rp.nextDueDate ? new Date(rp.nextDueDate) : new Date();
      const day = isNaN(parsedDate.getTime()) ? 1 : parsedDate.getDate();
      const month = isNaN(parsedDate.getTime()) ? new Date().getMonth() : parsedDate.getMonth();
      return {
        id: idx + 1,
        recurringId: rp.id,
        serviceId: rp.serviceId,
        logoKey: rp.logoKey,
        visualId: rp.visualId,
        category: rp.category,
        brandColor: rp.brandColor,
        name: rp.name,
        brand: matchBrand(rp.name),
        cents: Math.round((Number(rp.amount) || 0) * 100),
        cycle: rp.frequency === "YEARLY" ? "Yearly" : "Monthly",
        day,
        month,
        active: rp.status === "ACTIVE",
      };
    });
  }, [recurringPayments]);

  return (
    <View style={{ flex: 1 }}>
      <Tracker
        page={page}
        initialPlans={mappedPlans}
        onAdd={() => router.push("/subscriptions/select-service")}
        onEditPlan={(plan) => {
          if (plan.recurringId) {
            router.push(`/subscriptions/${plan.recurringId}/edit` as any);
          }
        }}
        onToggleActive={(plan, active) => {
          if (plan.recurringId) {
            void updateRecurringPayment(plan.recurringId, {
              status: active ? "ACTIVE" : "PAUSED",
            });
          }
        }}
        onDeletePlan={(plan) => {
          if (plan.recurringId) {
            void deleteRecurringPayment(plan.recurringId);
          }
        }}
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)");
        }}
        onOpenCalendar={() => router.push("/subscriptions/calendar")}
        onPage={(nextPage) => {
          if (!nextPage) {
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)");
            return;
          }
          setPage(nextPage);
        }}
      />
    </View>
  );
}
