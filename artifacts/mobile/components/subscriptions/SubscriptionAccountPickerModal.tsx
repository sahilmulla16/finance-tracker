import React from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useColors } from "@/hooks/useColors";
import { BankLogo } from "@/components/ui/BankLogo";
import { money } from "@/utils/format";
import { radius, spacing } from "@/constants/tokens";
import { haptics } from "@/utils/haptics";
import type { Account } from "@/context/FinanceContext";

interface SubscriptionAccountPickerModalProps {
  visible: boolean;
  accounts: Account[];
  selectedAccountId?: string;
  onSelect: (account: Account) => void;
  onClose: () => void;
}

export function SubscriptionAccountPickerModal({
  visible,
  accounts,
  selectedAccountId,
  onSelect,
  onClose,
}: SubscriptionAccountPickerModalProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  if (!visible) return null;

  const activeAccounts = accounts.filter((a) => a.isActive !== false);

  const handleSelect = (account: Account) => {
    void haptics.selection();
    onSelect(account);
    onClose();
  };

  const handleAddAccount = () => {
    void haptics.selection();
    onClose();
    router.push("/(tabs)/profile" as any);
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => {
            void haptics.selection();
            onClose();
          }}
        />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.canvas,
              paddingBottom: Math.max(insets.bottom + 16, 24),
              borderColor: colors.border,
            },
          ]}
        >
          {/* Sheet Handle */}
          <View
            style={[styles.sheetHandle, { backgroundColor: colors.fgSubtle }]}
          />

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.fg }]}>
                Payment Account
              </Text>
              <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
                Select the account to record recurring subscription payments from
              </Text>
            </View>
            <Pressable
              onPress={() => {
                void haptics.selection();
                onClose();
              }}
              style={styles.closeBtn}
              accessibilityLabel="Close"
            >
              <Feather name="x" size={20} color={colors.fgMuted} />
            </Pressable>
          </View>

          {/* Account List */}
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {activeAccounts.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Feather
                  name="credit-card"
                  size={36}
                  color={colors.fgSubtle}
                  style={{ marginBottom: 12 }}
                />
                <Text style={[styles.emptyTitle, { color: colors.fg }]}>
                  No payment accounts available
                </Text>
                <Text style={[styles.emptySubtitle, { color: colors.fgMuted }]}>
                  Add your bank account or card in Profile to link it to subscriptions.
                </Text>
                <Pressable
                  style={[
                    styles.addAccountBtn,
                    { backgroundColor: colors.primary },
                  ]}
                  onPress={handleAddAccount}
                >
                  <Feather
                    name="plus"
                    size={16}
                    color={colors.onPrimary}
                    style={{ marginRight: 6 }}
                  />
                  <Text
                    style={[styles.addAccountBtnText, { color: colors.onPrimary }]}
                  >
                    Add Account
                  </Text>
                </Pressable>
              </View>
            ) : (
              activeAccounts.map((account) => {
                const isSelected = account.id === selectedAccountId;
                const maskedIdentifier =
                  account.accountNumberLast4 ||
                  account.cardLast4 ||
                  account.accountSuffix;

                return (
                  <Pressable
                    key={account.id}
                    style={[
                      styles.accountCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected
                          ? colors.primary
                          : colors.border,
                      },
                    ]}
                    onPress={() => handleSelect(account)}
                    accessibilityLabel={`${account.name}, ${account.type}`}
                  >
                    <BankLogo
                      accountName={account.name}
                      accountType={account.type}
                      size="medium"
                    />

                    <View style={styles.accountInfo}>
                      <Text
                        style={[styles.accountName, { color: colors.fg }]}
                        numberOfLines={1}
                      >
                        {account.name}
                      </Text>
                      <Text
                        style={[styles.accountMeta, { color: colors.fgMuted }]}
                        numberOfLines={1}
                      >
                        {maskedIdentifier
                          ? `${account.type} · •••• ${maskedIdentifier}`
                          : account.type}{" "}
                        · {money(account.openingBalance, account.currency)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.checkCircle,
                        {
                          borderColor: isSelected
                            ? colors.primary
                            : colors.border,
                          backgroundColor: isSelected
                            ? colors.primary
                            : "transparent",
                        },
                      ]}
                    >
                      {isSelected && (
                        <Feather
                          name="check"
                          size={14}
                          color={colors.onPrimary}
                        />
                      )}
                    </View>
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end",
  },
  sheet: {
    borderTopLeftRadius: radius["2xl"],
    borderTopRightRadius: radius["2xl"],
    borderWidth: 1,
    borderBottomWidth: 0,
    maxHeight: "75%",
    paddingTop: 12,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginBottom: 16,
    opacity: 0.5,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 3,
    maxWidth: 280,
    lineHeight: 18,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  list: {
    maxHeight: 400,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: spacing[4],
    gap: 10,
  },
  accountCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: radius.lg,
    borderWidth: 1.5,
  },
  accountInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  accountName: {
    fontSize: 15,
    fontWeight: "600",
  },
  accountMeta: {
    fontSize: 12,
    marginTop: 2,
  },
  checkCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 28,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 6,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 16,
  },
  addAccountBtn: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: radius.full,
  },
  addAccountBtnText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
