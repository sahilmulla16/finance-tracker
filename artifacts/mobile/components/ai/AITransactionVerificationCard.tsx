import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useColors } from '@/hooks/useColors';
import { radius, spacing } from '@/constants/tokens';
import { currencySymbol } from '@/utils/format';
import { haptics } from '@/utils/haptics';
import { BankLogo } from '@/components/ui/BankLogo';
import type { Account } from '@/context/FinanceContext';
import type { AITransactionDraft } from '@/services/ai/aiTypes';

interface AITransactionVerificationCardProps {
  draft: AITransactionDraft;
  accounts: Account[];
  currency: string;
  isActiveDraft: boolean;
  isSaving?: boolean;
  onEditDetails: (draft: AITransactionDraft) => void;
  onConfirm: (draft: AITransactionDraft) => void | Promise<void>;
  onCancel: (draftId: string) => void;
}

export function AITransactionVerificationCard({
  draft,
  accounts,
  currency,
  isActiveDraft,
  isSaving = false,
  onEditDetails,
  onConfirm,
  onCancel,
}: AITransactionVerificationCardProps) {
  const colors = useColors();
  const sym = currencySymbol(currency as any);
  const isIncome = draft.type === 'INCOME';
  const isPending = draft.status === 'pending_verification' && isActiveDraft;
  const isConfirmed = draft.status === 'confirmed';
  const isCancelled = draft.status === 'cancelled';

  const selectedAccount = accounts.find((a) => a.id === draft.accountId) || null;
  const accentColor = isIncome ? colors.income : colors.expense;

  const openEdit = () => {
    if (!isPending || isSaving) return;
    void haptics.selection();
    onEditDetails(draft);
  };

  const statusBadgeText = isConfirmed
    ? 'Recorded'
    : isCancelled
      ? 'Cancelled'
      : 'Pending';

  const statusBadgeBg = isConfirmed
    ? `${colors.income}22`
    : isCancelled
      ? colors.surfaceRecessed
      : `${colors.primary}20`;

  const statusBadgeColor = isConfirmed
    ? colors.income
    : isCancelled
      ? colors.fgMuted
      : colors.primary;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          opacity: isCancelled ? 0.72 : 1,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          {isConfirmed
            ? `${isIncome ? 'Income' : 'Expense'} Added`
            : `Verify ${isIncome ? 'Income' : 'Expense'}`}
        </Text>
        <View style={[styles.badge, { backgroundColor: statusBadgeBg }]}>
          <Text style={[styles.badgeText, { color: statusBadgeColor }]}>
            {statusBadgeText}
          </Text>
        </View>
      </View>

      {/* Hero Amount */}
      <Text style={[styles.heroAmount, { color: accentColor }]}>
        {isIncome ? '+' : '−'}
        {sym}
        {draft.amount.toLocaleString()}
      </Text>

      {/* Details Rows */}
      <View style={[styles.detailsBox, { borderColor: colors.border }]}>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>Description</Text>
          <Text style={[styles.detailValue, { color: colors.fg }]} numberOfLines={1}>
            {draft.description}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>Category</Text>
          <Text style={[styles.detailValue, { color: colors.fg }]} numberOfLines={1}>
            {draft.category}
          </Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>Date</Text>
          <Text style={[styles.detailValue, { color: colors.fg }]}>{draft.date}</Text>
        </View>
        <View style={styles.detailRow}>
          <Text style={[styles.detailLabel, { color: colors.fgMuted }]}>
            {isIncome ? 'Deposit into' : 'Deduct from'}
          </Text>
          <View style={styles.accountValueRow}>
            {selectedAccount ? (
              <>
                <BankLogo
                  accountName={selectedAccount.name}
                  accountType={selectedAccount.type}
                  size="small"
                />
                <Text style={[styles.detailValue, { color: colors.fg }]} numberOfLines={1}>
                  {selectedAccount.name}
                </Text>
              </>
            ) : (
              <Text style={[styles.detailValue, { color: colors.warning }]}>
                Select account
              </Text>
            )}
          </View>
        </View>
      </View>

      {/* Duplicate Warning */}
      {isPending && draft.duplicateWarning && (
        <View
          style={[
            styles.warningBox,
            { backgroundColor: 'rgba(245, 158, 11, 0.12)', borderColor: 'rgba(245, 158, 11, 0.35)' },
          ]}
        >
          <Feather name="alert-triangle" size={14} color="#F59E0B" />
          <View style={{ flex: 1 }}>
            <Text style={[styles.warningText, { color: colors.fg }]}>
              Similar {sym}
              {draft.duplicateWarning.amount.toLocaleString()} {draft.duplicateWarning.description} already recorded on {draft.duplicateWarning.date}.
            </Text>
          </View>
        </View>
      )}

      {/* Actions */}
      {isPending && (
        <View style={styles.actionsCol}>
          <Pressable
            onPress={() => {
              if (!selectedAccount) {
                openEdit();
                return;
              }
              void haptics.strong();
              void onConfirm(draft);
            }}
            disabled={isSaving}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: selectedAccount ? colors.primary : colors.surfaceElevated,
                opacity: isSaving ? 0.65 : 1,
              },
            ]}
          >
            <Text
              style={[
                styles.primaryBtnText,
                { color: selectedAccount ? colors.onPrimary : colors.fg },
              ]}
            >
              {isSaving
                ? 'Saving...'
                : !selectedAccount
                  ? 'Select Account to Verify'
                  : draft.duplicateWarning
                    ? `Add Separate ${isIncome ? 'Income' : 'Expense'}`
                    : `Verify & Add ${isIncome ? 'Income' : 'Expense'}`}
            </Text>
          </Pressable>

          <View style={styles.secondaryRow}>
            <Pressable
              onPress={openEdit}
              disabled={isSaving}
              style={[styles.secondaryBtn, { backgroundColor: colors.surfaceRecessed, borderColor: colors.border }]}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.fg }]}>Edit Details</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                void haptics.selection();
                onCancel(draft.id);
              }}
              disabled={isSaving}
              style={[styles.secondaryBtn, { backgroundColor: colors.surfaceRecessed, borderColor: colors.border }]}
            >
              <Text style={[styles.secondaryBtnText, { color: colors.fgMuted }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      {isConfirmed && draft.savedTransactionId && (
        <Pressable
          onPress={() => {
            void haptics.selection();
            router.push({
              pathname: '/(tabs)/expenses',
              params: { highlightId: draft.savedTransactionId },
            });
          }}
          style={[styles.viewTxBtn, { borderColor: `${colors.primary}40`, backgroundColor: `${colors.primary}15` }]}
        >
          <Text style={[styles.viewTxBtnText, { color: colors.primary }]}>View Transaction</Text>
          <Feather name="arrow-up-right" size={14} color={colors.primary} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: spacing[4],
    gap: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  heroAmount: {
    fontSize: 28,
    fontWeight: '800',
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
    marginVertical: 4,
  },
  detailsBox: {
    borderTopWidth: 1,
    borderBottomWidth: 1,
    paddingVertical: 10,
    gap: 8,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  detailLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  detailValue: {
    fontSize: 13.5,
    fontWeight: '600',
    maxWidth: '65%',
  },
  accountValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  warningBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  warningText: {
    fontSize: 12,
    lineHeight: 16,
  },
  actionsCol: {
    gap: 8,
  },
  primaryBtn: {
    height: 44,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  secondaryBtn: {
    flex: 1,
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  viewTxBtn: {
    height: 40,
    borderRadius: radius.full,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  viewTxBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
  },
});
