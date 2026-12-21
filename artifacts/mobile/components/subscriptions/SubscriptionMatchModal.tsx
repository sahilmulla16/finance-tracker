/**
 * Zeno Smart Renewals — Subscription Match Modal
 *
 * Prompts user when an existing transaction matches a newly created or due subscription.
 * Allows linking the existing transaction to prevent double deduction.
 */

import React from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { money } from "@/utils/format";
import { radius } from "@/constants/tokens";
import { haptics } from "@/utils/haptics";
import type { CandidateTransaction } from "@/utils/subscriptions/paymentMatching";

interface SubscriptionMatchModalProps {
  visible: boolean;
  subscriptionName: string;
  matchedTransaction?: CandidateTransaction;
  accountName?: string;
  currency?: string;
  onLink: () => void;
  onDifferent: () => void;
}

export function SubscriptionMatchModal({
  visible,
  subscriptionName,
  matchedTransaction,
  accountName = "Account",
  currency = "INR",
  onLink,
  onDifferent,
}: SubscriptionMatchModalProps) {
  const colors = useColors();

  if (!matchedTransaction) return null;

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onDifferent}
    >
      <Pressable style={styles.overlay} onPress={onDifferent}>
        <Pressable
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          {/* Header Icon */}
          <View
            style={[
              styles.iconWrapper,
              { backgroundColor: "rgba(124, 255, 102, 0.15)" },
            ]}
          >
            <Feather name="link-2" size={24} color={colors.income} />
          </View>

          <Text style={[styles.title, { color: colors.fg }]}>
            We found a matching payment
          </Text>

          <Text style={[styles.description, { color: colors.fgMuted }]}>
            This subscription may already be recorded in your spending history.
          </Text>

          {/* Matched Transaction Card */}
          <View
            style={[
              styles.detailsBox,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>
                Merchant
              </Text>
              <Text style={[styles.detailValue, { color: colors.fg }]}>
                {matchedTransaction.description}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>
                Amount
              </Text>
              <Text
                style={[
                  styles.detailValue,
                  { color: colors.fg, fontWeight: "700" },
                ]}
              >
                {money(matchedTransaction.amount, currency)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>
                Date
              </Text>
              <Text style={[styles.detailValue, { color: colors.fg }]}>
                {matchedTransaction.date}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>
                Account
              </Text>
              <Text style={[styles.detailValue, { color: colors.fg }]}>
                {accountName}
              </Text>
            </View>
          </View>

          {/* Actions */}
          <View style={styles.actionsContainer}>
            <Pressable
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              onPress={() => {
                void haptics.selection();
                onLink();
              }}
            >
              <Text
                style={[styles.primaryButtonText, { color: colors.onPrimary }]}
              >
                Link Existing Payment
              </Text>
            </Pressable>

            <Pressable
              style={[
                styles.secondaryButton,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
              onPress={() => {
                void haptics.selection();
                onDifferent();
              }}
            >
              <Text
                style={[styles.secondaryButtonText, { color: colors.fg }]}
              >
                This Is a Different Payment
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 380,
    borderRadius: radius["2xl"],
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
  },
  iconWrapper: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 16,
  },
  detailsBox: {
    width: "100%",
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  detailLabel: {
    fontSize: 13,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: "500",
  },
  actionsContainer: {
    width: "100%",
    gap: 10,
  },
  primaryButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
  },
  secondaryButton: {
    width: "100%",
    paddingVertical: 13,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
