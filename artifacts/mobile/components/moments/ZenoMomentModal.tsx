import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { spacing, radius, fontSize, fontWeight } from '@/constants/tokens';
import { MascotGuide, MascotType } from '@/components/MascotGuide';
import {
  DeferredMoment,
  ZenoMomentKey,
  ZenoMomentLanguage,
  ZenoMomentsService,
} from '../../services/zenoMoments';
import type { MascotAnimationState } from '@/services/mascotRegistry';

const MOMENT_ANIMATION_MAP: Partial<Record<ZenoMomentKey, MascotAnimationState>> = {
  salary_celebration: 'income',
  savings_achievement: 'celebration',
  spending_reality_check: 'reviewing',
  monthly_wrapped: 'reviewing',
  budget_exceeded: 'concerned',
  renewal_reminder: 'upcomingCommitments',
  upcoming_commitments: 'upcomingCommitments',
  subscription_spending_summary: 'expenseRecorded',
  merchant_loyalty: 'thinking',
  small_expense_trap: 'thinking',
};

const { width } = Dimensions.get('window');

const EMOTION_TO_MASCOT: Record<string, MascotType> = {
  shocked: 'no-money',
  worried: 'sad',
  crying: 'sad',
  surprised: 'income-popup',
  happy: 'jumping',
  thinking: 'thinking',
  celebrating: 'completed',
  proud: 'checklist',
  funny: 'hii',
  okay: 'okay',
  welcome: 'welcome',
  privacy: 'privacy-vault',
};

export function getAiQueryForMoment(moment: DeferredMoment): string {
  switch (moment.type) {
    case 'spending_reality_check':
      return 'Where is my money going?';
    case 'budget_warning':
    case 'budget_exceeded':
      return 'How healthy is my budget?';
    case 'upi_machine':
      return 'Show my recent transactions';
    case 'salary_celebration':
      return 'Build my money architecture';
    case 'salary_vanishing':
      return 'How much did I spend this month?';
    case 'small_expense_trap':
      return 'Show my small expenses and snack spending';
    case 'subscription_reminder':
      return 'Show my recurring subscriptions and bills';
    case 'renewal_reminder':
    case 'upcoming_commitments':
    case 'subscription_spending_summary':
      return 'Show my recurring subscriptions and bills';
    case 'savings_achievement':
      return 'How much did I save this month?';
    case 'no_spend_champion':
      return 'How healthy is my budget?';
    case 'merchant_loyalty':
      return moment.merchant
        ? `How much did I spend at ${moment.merchant}?`
        : 'Where did I spend the most?';
    case 'monthly_wrapped':
      return 'Compare with last month';
    default:
      return 'Where is my money going?';
  }
}

interface ZenoMomentModalProps {
  visible: boolean;
  moment: DeferredMoment | null;
  onDismiss: () => void;
  onAction?: () => void;
}

export const ZenoMomentModal: React.FC<ZenoMomentModalProps> = ({
  visible,
  moment,
  onDismiss,
  onAction,
}) => {
  const router = useRouter();
  const colors = useColors();
  const [currentLang, setCurrentLang] = useState<ZenoMomentLanguage>('hinglish');
  const [maskAmounts, setMaskAmounts] = useState<boolean>(false);

  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      // Sync language and privacy masking preferences on show
      void ZenoMomentsService.getSettings().then((s) => {
        if (s.language) setCurrentLang(s.language);
        setMaskAmounts(!!s.maskAmounts);
      });

      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 8,
          tension: 90,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      scaleAnim.setValue(0.92);
      opacityAnim.setValue(0);
    }
  }, [visible]);

  if (!visible || !moment) {
    return null;
  }

  const handleCycleLanguage = () => {
    void Haptics.selectionAsync();
    const nextLang: ZenoMomentLanguage =
      currentLang === 'hinglish' ? 'en' : currentLang === 'en' ? 'hi' : 'hinglish';
    setCurrentLang(nextLang);
    void ZenoMomentsService.updateSettings({ language: nextLang });
  };

  const content = ZenoMomentsService.getMomentContent(moment.type, currentLang, {
    amount: moment.amountFormatted,
    merchant: moment.merchant,
    category: moment.category,
    count: moment.count,
    streak: moment.streakDays,
    mask: maskAmounts,
    variationIndex: moment.variationIndex,
    daysUntilDue: moment.daysUntilDue,
  });

  const handleDismiss = () => {
    void Haptics.selectionAsync();
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 0.92,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onDismiss();
    });
  };

  const handlePrimaryAction = () => {
    void Haptics.selectionAsync();
    handleDismiss();
    if (onAction) {
      onAction();
    } else if (moment.type === 'renewal_reminder') {
      if (moment.subscriptionId) {
        router.push(`/subscriptions/${moment.subscriptionId}` as any);
      } else {
        router.push('/subscriptions' as any);
      }
    } else if (
      moment.type === 'budget_warning' ||
      moment.type === 'budget_exceeded'
    ) {
      router.push('/(tabs)/budgets' as any);
    } else if (
      moment.type === 'upcoming_commitments' ||
      moment.type === 'subscription_spending_summary'
    ) {
      router.push('/subscriptions' as any);
    } else {
      const query = getAiQueryForMoment(moment);
      router.push({
        pathname: '/(tabs)/ai',
        params: {
          query: encodeURIComponent(query),
          autoSubmit: 'true',
        },
      });
    }
  };

  const mascotKey = EMOTION_TO_MASCOT[content.mascotEmotion] || 'completed';

  const langLabel =
    currentLang === 'hi'
      ? '🌐 हिंदी ▾'
      : currentLang === 'en'
      ? '🌐 English ▾'
      : '🌐 Hinglish ▾';

  return (
    <Modal
      transparent
      visible={visible}
      statusBarTranslucent
      navigationBarTranslucent
      animationType="none"
      onRequestClose={handleDismiss}
    >
      <View style={styles.backdrop}>
        {/* Backdrop Tap to Dismiss */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleDismiss}
          accessibilityLabel="Dismiss popup"
        />

        {/* New Redesign Zeno Moments Card */}
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.isDark ? '#111914' : '#FFFFFF',
              borderColor: colors.isDark ? 'rgba(138, 226, 187, 0.22)' : '#DFE8E4',
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
          ]}
        >
          {/* Top Controls: Language Switcher on Left + Close Button on Right */}
          <View style={styles.topRow}>
            {/* Language Switcher Pill Button (Moved to Top Left per user request) */}
            <Pressable
              onPress={handleCycleLanguage}
              style={({ pressed }) => [
                styles.langBtn,
                {
                  backgroundColor: colors.surfaceRecessed,
                  borderColor: colors.divider,
                },
                pressed && { opacity: 0.7 },
              ]}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Switch language"
            >
              <Text style={[styles.langBtnText, { color: colors.fg }]}>
                {langLabel}
              </Text>
            </Pressable>

            <View style={{ flex: 1 }} />

            {/* Close Button Mini Cross */}
            <Pressable
              onPress={handleDismiss}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: colors.surfaceRecessed },
                pressed && { opacity: 0.7 },
              ]}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Feather name="x" size={15} color={colors.fgMuted} />
            </Pressable>
          </View>

          {/* Centered Mascot (Clean with no circle background) */}
          <View style={styles.mascotWrap}>
            <MascotGuide
              mascot={mascotKey}
              animatedState={MOMENT_ANIMATION_MAP[moment.type]}
              playing={visible}
              size={120}
              floating
              glow={false}
            />
          </View>

          {/* Headline Title */}
          <Text style={[styles.title, { color: colors.fg }]}>
            {content.title}
          </Text>

          {/* Amount & Category Pill (Signature Zeno Design) */}
          {moment.amountFormatted ? (
            <View
              style={[
                styles.amountPill,
                {
                  backgroundColor: colors.surfaceRecessed,
                  borderColor: colors.divider,
                },
              ]}
            >
              <Text style={[styles.amountText, { color: colors.fg }]}>
                {moment.amountFormatted}
              </Text>
              <View
                style={[
                  styles.pillDivider,
                  { backgroundColor: colors.divider },
                ]}
              />
              <Text
                style={[styles.categoryText, { color: colors.primary }]}
                numberOfLines={1}
              >
                {moment.category || moment.merchant || 'Overview'}
              </Text>
            </View>
          ) : null}

          {/* Action Buttons Row */}
          <View style={styles.actionRow}>
            <Pressable
              onPress={handleDismiss}
              style={({ pressed }) => [
                styles.dismissBtn,
                {
                  backgroundColor: colors.surfaceRecessed,
                  borderColor: colors.divider,
                },
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={content.dismissLabel || 'Dismiss'}
            >
              <Text style={[styles.dismissBtnText, { color: colors.fgMuted }]}>
                {content.dismissLabel || 'Dismiss'}
              </Text>
            </Pressable>

            <Pressable
              onPress={handlePrimaryAction}
              style={({ pressed }) => [
                styles.primaryCtaBtn,
                { backgroundColor: colors.isDark ? '#95F1C9' : '#074D40' },
                pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel={content.primaryCta || 'View Spending'}
            >
              <Text
                style={[
                  styles.primaryCtaText,
                  { color: colors.isDark ? '#082B22' : '#FFFFFF' },
                ]}
              >
                {content.primaryCta || 'View Spending'}
              </Text>
              <Feather
                name="arrow-right"
                size={15}
                color={colors.isDark ? '#082B22' : '#FFFFFF'}
              />
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing[5],
  },
  card: {
    width: '100%',
    maxWidth: 340,
    borderRadius: radius.hero,
    borderWidth: 1.5,
    paddingTop: spacing[4],
    paddingBottom: spacing[5],
    paddingHorizontal: spacing[4],
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 14,
    position: 'relative',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: spacing[1],
  },
  langBtn: {
    borderRadius: radius.full,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  langBtnText: {
    fontSize: 11.5,
    fontWeight: fontWeight.semibold,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing[1],
  },
  title: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.3,
    marginBottom: spacing[2],
    textAlign: 'center',
    lineHeight: 25,
    paddingHorizontal: spacing[1],
  },
  amountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[3] + 2,
    paddingVertical: spacing[2] - 2,
    borderRadius: radius.full,
    borderWidth: 1,
    marginBottom: spacing[4],
    maxWidth: '92%',
  },
  amountText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    letterSpacing: -0.2,
  },
  pillDivider: {
    width: 1,
    height: 12,
    marginHorizontal: spacing[2],
  },
  categoryText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  actionRow: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing[2],
  },
  dismissBtn: {
    flex: 1,
    height: 46,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  primaryCtaBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: radius.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
  },
  primaryCtaText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.2,
  },
});
