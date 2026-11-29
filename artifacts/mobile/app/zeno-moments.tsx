import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Switch,
  AppState,
  AppStateStatus,
} from 'react-native';
import { router } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { spacing, radius, fontSize, fontWeight } from '@/constants/tokens';
import {
  ZenoMomentsService,
  ZenoMomentSettings,
  ZenoMomentLanguage,
  ZenoMomentPersonality,
  ZenoMomentFrequency,
  ZenoMomentKey,
  DeferredMoment,
} from '@/services/zenoMoments';
import { ZenoMomentModal } from '@/components/moments/ZenoMomentModal';

interface PreviewMomentItem {
  id: ZenoMomentKey;
  label: string;
  badge: string;
  icon: keyof typeof Feather.glyphMap;
  description: string;
  sample: {
    amountFormatted: string;
    merchant: string;
    category: string;
    count: number;
    streakDays: number;
  };
}

const PREVIEW_MOMENTS: PreviewMomentItem[] = [
  {
    id: 'spending_reality_check',
    label: 'Spending Reality Check',
    badge: 'Large Spend',
    icon: 'zap',
    description: 'Reaction to sudden or large spending spree',
    sample: {
      amountFormatted: '₹2,400',
      merchant: 'Shopping Mall',
      category: 'Shopping',
      count: 1,
      streakDays: 3,
    },
  },
  {
    id: 'budget_warning',
    label: 'Budget Warning',
    badge: '80% Alert',
    icon: 'alert-triangle',
    description: 'Alert when category reaches 80% limit',
    sample: {
      amountFormatted: '₹4,200',
      merchant: 'Supermarket',
      category: 'Food & Drinks',
      count: 1,
      streakDays: 2,
    },
  },
  {
    id: 'budget_exceeded',
    label: 'Budget Exceeded',
    badge: '100% Breached',
    icon: 'alert-octagon',
    description: 'Urgent reaction when category limit is crossed',
    sample: {
      amountFormatted: '₹6,100',
      merchant: 'Weekend Dine-Out',
      category: 'Food & Drinks',
      count: 1,
      streakDays: 1,
    },
  },
  {
    id: 'upi_machine',
    label: 'UPI Machine',
    badge: '5 Spends Today',
    icon: 'repeat',
    description: 'Reaction to rapid multiple UPIs in a single day',
    sample: {
      amountFormatted: '₹180',
      merchant: 'Local Mart',
      category: 'Groceries',
      count: 5,
      streakDays: 4,
    },
  },
  {
    id: 'salary_celebration',
    label: 'Salary Celebration',
    badge: 'Income Hit',
    icon: 'smile',
    description: 'Happy celebration when payday arrives',
    sample: {
      amountFormatted: '₹85,000',
      merchant: 'Company Payroll',
      category: 'Salary',
      count: 1,
      streakDays: 30,
    },
  },
  {
    id: 'small_expense_trap',
    label: 'Small Expense Trap',
    badge: 'Chai & Snacks',
    icon: 'coffee',
    description: 'Catching multiple micro-expenses accumulating',
    sample: {
      amountFormatted: '₹60',
      merchant: 'Chai Point',
      category: 'Food & Drinks',
      count: 4,
      streakDays: 2,
    },
  },
  {
    id: 'savings_achievement',
    label: 'Savings Champion',
    badge: 'Budget Preserved',
    icon: 'award',
    description: 'Celebrating healthy budget discipline near month-end',
    sample: {
      amountFormatted: '₹12,500',
      merchant: 'Monthly Budget',
      category: 'Total Budget',
      count: 1,
      streakDays: 7,
    },
  },
  {
    id: 'salary_vanishing',
    label: 'Salary Vanishing',
    badge: 'Rapid Burn',
    icon: 'wind',
    description: 'Reaction to unusually fast depletion of payday balance',
    sample: {
      amountFormatted: '₹42,000',
      merchant: 'Multiple Spends',
      category: 'Overall Spend',
      count: 6,
      streakDays: 5,
    },
  },
  {
    id: 'subscription_reminder',
    label: 'Subscription Alert',
    badge: 'Autopay Due',
    icon: 'tv',
    description: 'Upcoming recurring membership or streaming autopay',
    sample: {
      amountFormatted: '₹799',
      merchant: 'Netflix Premium',
      category: 'Entertainment',
      count: 1,
      streakDays: 1,
    },
  },
  {
    id: 'no_spend_champion',
    label: 'Zero-Spend Day',
    badge: 'Zen Discipline',
    icon: 'shield',
    description: 'Celebrating an entire day without discretionary expenses',
    sample: {
      amountFormatted: '₹0',
      merchant: 'No Transactions',
      category: 'Discipline',
      count: 0,
      streakDays: 2,
    },
  },
  {
    id: 'merchant_loyalty',
    label: 'Merchant Loyalty',
    badge: 'VIP Frequent',
    icon: 'heart',
    description: 'Acknowledging frequent repeat purchases at favorite merchant',
    sample: {
      amountFormatted: '₹3,600',
      merchant: 'Swiggy',
      category: 'Food Delivery',
      count: 8,
      streakDays: 6,
    },
  },
  {
    id: 'monthly_wrapped',
    label: 'Monthly Wrapped',
    badge: 'Recap Ready',
    icon: 'gift',
    description: 'Full monthly financial celebration, savings & spending habits',
    sample: {
      amountFormatted: '₹38,500',
      merchant: 'Monthly Summary',
      category: 'All Categories',
      count: 42,
      streakDays: 30,
    },
  },
];

export default function ZenoMomentsSettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = colors.isDark;

  const [settings, setSettings] = useState<ZenoMomentSettings>({
    enabled: true,
    floatingOverlayEnabled: true,
    hasOverlayPermission: false,
    language: 'hinglish',
    personality: 'funny',
    maskAmounts: false,
    quietHoursEnabled: true,
    quietHoursStart: 22,
    quietHoursEnd: 8,
    frequency: 'once_daily',
  });

  // Active moment tab for interactive testing and alternate variations
  const [selectedMomentKey, setSelectedMomentKey] = useState<ZenoMomentKey>('spending_reality_check');
  const [triggerCount, setTriggerCount] = useState(0);

  // Direct In-App Test Modal State (Zero permission blocks, instant end-to-end popup)
  const [testModalVisible, setTestModalVisible] = useState(false);
  const [currentTestMoment, setCurrentTestMoment] = useState<DeferredMoment | null>(null);

  const loadSettings = useCallback(async () => {
    const data = await ZenoMomentsService.getSettings();
    const hasPerm = await ZenoMomentsService.isOverlayPermissionGranted();
    setSettings({
      ...data,
      hasOverlayPermission: hasPerm,
    });
  }, []);

  useEffect(() => {
    void loadSettings();
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void loadSettings();
      }
    });
    return () => sub.remove();
  }, [loadSettings]);

  const updateSetting = async (partial: Partial<ZenoMomentSettings>) => {
    void Haptics.selectionAsync();
    const updated = { ...settings, ...partial };
    setSettings(updated);
    await ZenoMomentsService.updateSettings(partial);
  };

  // Instant direct in-app popup trigger - works immediately with alternating text variations
  const handleTriggerInAppTest = (momentKey?: ZenoMomentKey) => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const targetKey = momentKey || selectedMomentKey;
    setSelectedMomentKey(targetKey);

    const item = PREVIEW_MOMENTS.find((m) => m.id === targetKey) ?? PREVIEW_MOMENTS[0];
    const nextVariation = triggerCount;
    setTriggerCount((c) => c + 1);

    const sampleMoment: DeferredMoment = {
      id: `test-${targetKey}-${Date.now()}`,
      type: item.id,
      amountFormatted: item.sample.amountFormatted,
      merchant: item.sample.merchant,
      category: item.sample.category,
      count: item.sample.count,
      streakDays: item.sample.streakDays,
      timestamp: Date.now(),
      variationIndex: nextVariation,
    };
    setCurrentTestMoment(sampleMoment);
    setTestModalVisible(true);
  };

  const isActive = settings.enabled;
  const selectedItem =
    PREVIEW_MOMENTS.find((m) => m.id === selectedMomentKey) ?? PREVIEW_MOMENTS[0];

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      {/* ── Apple-Style Minimal Navigation Bar ── */}
      <View style={[styles.navBar, { paddingTop: insets.top + spacing[2] }]}>
        <Pressable
          onPress={() => {
            void Haptics.selectionAsync();
            router.back();
          }}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: colors.surfaceRecessed },
            pressed && { opacity: 0.7 },
          ]}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Feather name="chevron-left" size={22} color={colors.fg} />
        </Pressable>

        <Text style={[styles.navTitle, { color: colors.fg }]}>
          Zeno Moments
        </Text>

        <View style={styles.navRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: Math.max(insets.bottom + 28, 48),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── 1. Main Status & Master Toggle Card ── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: isActive ? `${colors.primary}30` : colors.border,
            },
          ]}
        >
          <View style={styles.toggleRow}>
            <View style={styles.toggleTextGroup}>
              <View style={styles.titleRow}>
                <Text style={[styles.cardTitle, { color: colors.fg }]}>
                  Zeno Moments
                </Text>
                {isActive && (
                  <View
                    style={[
                      styles.activePulseBadge,
                      { backgroundColor: `${colors.primary}18` },
                    ]}
                  >
                    <View
                      style={[
                        styles.pulseDot,
                        { backgroundColor: colors.primary },
                      ]}
                    />
                    <Text
                      style={[styles.pulseText, { color: colors.primary }]}
                    >
                      Active
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.cardSubtitle, { color: colors.fgMuted }]}>
                {isActive
                  ? 'Intelligent reactions & financial celebrations'
                  : 'Financial reactions and popups are paused'}
              </Text>
            </View>

            <Switch
              value={settings.enabled}
              onValueChange={(val) => void updateSetting({ enabled: val })}
              trackColor={{
                false: isDark ? '#28302A' : '#E2E8F0',
                true: colors.primary,
              }}
              thumbColor={
                settings.enabled
                  ? isDark
                    ? '#000000'
                    : '#FFFFFF'
                  : isDark
                    ? '#D1D5DB'
                    : '#FFFFFF'
              }
              ios_backgroundColor={isDark ? '#28302A' : '#E2E8F0'}
              style={styles.compactSwitch}
            />
          </View>
        </View>

        {/* ── 2. Interactive Test Pop-up Hero Card with Multi-Tab Selection ── */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: `${colors.primary}35`,
            },
          ]}
        >
          <View style={styles.heroHeader}>
            <View
              style={[
                styles.iconBadge,
                { backgroundColor: `${colors.primary}18` },
              ]}
            >
              <Feather name={selectedItem.icon} size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.cardTitle, { color: colors.fg }]}>
                Interactive Pop-up Preview
              </Text>
              <Text style={[styles.cardSubtitle, { color: colors.fgMuted }]}>
                Select any tab below. Every tap alternates to an exciting, contextual new reaction!
              </Text>
            </View>
          </View>

          {/* Horizontal Scrollable Moment Tabs (Apple Segmented Bar) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.momentTabsScroll}
            style={styles.momentTabsContainer}
          >
            {PREVIEW_MOMENTS.map((item) => {
              const isSelected = item.id === selectedMomentKey;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleTriggerInAppTest(item.id)}
                  style={({ pressed }) => [
                    styles.momentTabChip,
                    {
                      backgroundColor: isSelected
                        ? colors.primary
                        : colors.surfaceRecessed,
                      borderColor: isSelected
                        ? colors.primary
                        : colors.divider,
                    },
                    pressed && { opacity: 0.8 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Tab ${item.label}`}
                >
                  <Feather
                    name={item.icon}
                    size={12}
                    color={
                      isSelected
                        ? isDark
                          ? '#081206'
                          : colors.onPrimary
                        : colors.fgMuted
                    }
                    style={{ marginRight: 5 }}
                  />
                  <Text
                    style={[
                      styles.momentTabChipText,
                      {
                        color: isSelected
                          ? isDark
                            ? '#081206'
                            : colors.onPrimary
                          : colors.fg,
                        fontWeight: isSelected ? fontWeight.bold : fontWeight.medium,
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Active Moment Context Card */}
          <View
            style={[
              styles.selectedMomentBox,
              {
                backgroundColor: colors.surfaceRecessed,
                borderColor: colors.divider,
              },
            ]}
          >
            <View style={styles.selectedMomentRow}>
              <Text style={[styles.selectedMomentLabel, { color: colors.fg }]}>
                {selectedItem.label}
              </Text>
              <View
                style={[
                  styles.badgePill,
                  { backgroundColor: `${colors.primary}20` },
                ]}
              >
                <Text style={[styles.badgePillText, { color: colors.primary }]}>
                  {selectedItem.badge}
                </Text>
              </View>
              <View style={{ flex: 1 }} />
              <Text style={[styles.variationBadge, { color: colors.fgMuted }]}>
                Variation #{(triggerCount % 4) + 1} • Tap to alternate
              </Text>
            </View>
            <Text
              style={[styles.selectedMomentDesc, { color: colors.fgMuted }]}
              numberOfLines={2}
            >
              {selectedItem.description}
            </Text>
          </View>

          {/* Primary Action Button: Instant In-App Pop-up */}
          <Pressable
            onPress={() => handleTriggerInAppTest(selectedMomentKey)}
            style={({ pressed }) => [
              styles.primaryTestBtn,
              { backgroundColor: colors.primary },
              pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Test Floating Moment Now"
          >
            <Feather
              name="play"
              size={15}
              color={isDark ? '#081206' : colors.onPrimary}
              style={{ marginRight: 8 }}
            />
            <Text
              style={[
                styles.primaryTestBtnText,
                { color: isDark ? '#081206' : colors.onPrimary },
              ]}
            >
              Test Floating Moment Now
            </Text>
          </Pressable>
        </View>

        {/* ── 3. Moment Types & Preview Grid ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgMuted }]}>
            PREVIEW FINANCIAL MOMENTS
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {PREVIEW_MOMENTS.map((item, index) => {
            const isLast = index === PREVIEW_MOMENTS.length - 1;
            const isSelected = item.id === selectedMomentKey;
            return (
              <React.Fragment key={item.id}>
                <Pressable
                  onPress={() => handleTriggerInAppTest(item.id)}
                  style={({ pressed }) => [
                    styles.previewRow,
                    isSelected && {
                      backgroundColor: `${colors.primary}0D`,
                    },
                    pressed && {
                      opacity: 0.75,
                      backgroundColor: colors.surfaceRecessed,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${item.label}`}
                >
                  <View
                    style={[
                      styles.previewIconBox,
                      {
                        backgroundColor: isSelected
                          ? `${colors.primary}25`
                          : `${colors.primary}14`,
                      },
                    ]}
                  >
                    <Feather
                      name={item.icon}
                      size={17}
                      color={colors.primary}
                    />
                  </View>

                  <View style={styles.previewInfo}>
                    <View style={styles.previewTitleRow}>
                      <Text
                        style={[
                          styles.previewLabel,
                          {
                            color: colors.fg,
                            fontWeight: isSelected
                              ? fontWeight.bold
                              : fontWeight.semibold,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {item.label}
                      </Text>
                      {isSelected ? (
                        <View
                          style={[
                            styles.badgePill,
                            { backgroundColor: `${colors.primary}25` },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgePillText,
                              { color: colors.primary, fontWeight: fontWeight.bold },
                            ]}
                          >
                            ACTIVE TAB
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={[
                            styles.badgePill,
                            { backgroundColor: colors.surfaceRecessed },
                          ]}
                        >
                          <Text
                            style={[
                              styles.badgePillText,
                              { color: colors.fgMuted },
                            ]}
                          >
                            {item.badge}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[styles.previewDesc, { color: colors.fgMuted }]}
                      numberOfLines={1}
                    >
                      {item.description}
                    </Text>
                  </View>

                  <Feather
                    name="chevron-right"
                    size={18}
                    color={isSelected ? colors.primary : colors.fgMuted}
                    style={{ marginLeft: 6 }}
                  />
                </Pressable>
                {!isLast && (
                  <View
                    style={[
                      styles.rowDivider,
                      { backgroundColor: colors.divider },
                    ]}
                  />
                )}
              </React.Fragment>
            );
          })}
        </View>

        {/* ── 4. Activation & Display Controls ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgMuted }]}>
            ACTIVATION & DISPLAY
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {/* Floating Overlay Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: colors.fg }]}>
                Floating Popup Over Apps
              </Text>
              <Text style={[styles.settingDesc, { color: colors.fgMuted }]}>
                Show floating reaction over UPI apps when permitted
              </Text>
            </View>
            <Switch
              value={settings.floatingOverlayEnabled}
              disabled={!settings.enabled}
              onValueChange={(val) =>
                void updateSetting({ floatingOverlayEnabled: val })
              }
              trackColor={{
                false: isDark ? '#28302A' : '#E2E8F0',
                true: colors.primary,
              }}
              thumbColor={
                settings.floatingOverlayEnabled
                  ? isDark
                    ? '#000000'
                    : '#FFFFFF'
                  : isDark
                    ? '#D1D5DB'
                    : '#FFFFFF'
              }
              style={styles.compactSwitch}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {/* Lock Screen Display (Strictly Protected) */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[styles.settingTitle, { color: colors.fg }]}>
                  Lock Screen Protection
                </Text>
                <View
                  style={[
                    styles.lockedBadge,
                    { backgroundColor: 'rgba(239, 68, 68, 0.15)' },
                  ]}
                >
                  <Text style={styles.lockedBadgeText}>🔒 BLOCKED</Text>
                </View>
              </View>
              <Text style={[styles.settingDesc, { color: colors.fgMuted }]}>
                Popups are strictly blocked on lock screen for your privacy
              </Text>
            </View>
            <Switch
              value={false}
              disabled={true}
              trackColor={{ false: isDark ? '#28302A' : '#E2E8F0', true: colors.primary }}
              thumbColor="#9CA3AF"
              style={styles.compactSwitch}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider }]} />

          {/* Amount Masking */}
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: colors.fg }]}>
                Mask Exact Amounts
              </Text>
              <Text style={[styles.settingDesc, { color: colors.fgMuted }]}>
                Show "₹••••" instead of exact numbers in popups
              </Text>
            </View>
            <Switch
              value={settings.maskAmounts}
              disabled={!settings.enabled}
              onValueChange={(val) => void updateSetting({ maskAmounts: val })}
              trackColor={{
                false: isDark ? '#28302A' : '#E2E8F0',
                true: colors.primary,
              }}
              thumbColor={
                settings.maskAmounts
                  ? isDark
                    ? '#000000'
                    : '#FFFFFF'
                  : isDark
                    ? '#D1D5DB'
                    : '#FFFFFF'
              }
              style={styles.compactSwitch}
            />
          </View>
        </View>

        {/* ── 5. Language & Personality ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgMuted }]}>
            LANGUAGE & PERSONALITY
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          {/* Language Selection */}
          <View style={styles.choiceSection}>
            <Text style={[styles.choiceSectionTitle, { color: colors.fg }]}>
              Popup Language
            </Text>
            <Text style={[styles.choiceSectionSubtitle, { color: colors.fgMuted }]}>
              Default language used for popup headline & actions
            </Text>
            <View style={styles.choiceGroup}>
              {(
                [
                  { id: 'hinglish', label: 'Hinglish (Default)' },
                  { id: 'en', label: 'English' },
                  { id: 'hi', label: 'हिन्दी (Hindi)' },
                ] as const
              ).map((item) => {
                const selected = settings.language === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() =>
                      void updateSetting({
                        language: item.id as ZenoMomentLanguage,
                      })
                    }
                    style={({ pressed }) => [
                      styles.choiceChip,
                      {
                        backgroundColor: selected
                          ? `${colors.primary}18`
                          : colors.surfaceRecessed,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        {
                          color: selected ? colors.primary : colors.fg,
                          fontWeight: selected
                            ? fontWeight.bold
                            : fontWeight.medium,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider, marginVertical: spacing[3] }]} />

          {/* Personality Tone */}
          <View style={styles.choiceSection}>
            <Text style={[styles.choiceSectionTitle, { color: colors.fg }]}>
              Personality Tone
            </Text>
            <Text style={[styles.choiceSectionSubtitle, { color: colors.fgMuted }]}>
              Conversational personality style for comments
            </Text>
            <View style={styles.choiceGroup}>
              {(
                [
                  { id: 'funny', label: '😂 Funny & Witty' },
                  { id: 'supportive', label: '🌱 Supportive' },
                  { id: 'balanced', label: '⚖️ Balanced' },
                ] as const
              ).map((item) => {
                const selected = settings.personality === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() =>
                      void updateSetting({
                        personality: item.id as ZenoMomentPersonality,
                      })
                    }
                    style={({ pressed }) => [
                      styles.choiceChip,
                      {
                        backgroundColor: selected
                          ? `${colors.primary}18`
                          : colors.surfaceRecessed,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        {
                          color: selected ? colors.primary : colors.fg,
                          fontWeight: selected
                            ? fontWeight.bold
                            : fontWeight.medium,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* ── 6. Intelligent Timing & Quiet Hours ── */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionHeaderText, { color: colors.fgMuted }]}>
            TIMING & QUIET HOURS
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface }]}>
          <View style={styles.settingRow}>
            <View style={styles.settingTextCol}>
              <Text style={[styles.settingTitle, { color: colors.fg }]}>
                Quiet Hours (10 PM – 8 AM)
              </Text>
              <Text style={[styles.settingDesc, { color: colors.fgMuted }]}>
                Mute popups overnight; deferred moments review in morning
              </Text>
            </View>
            <Switch
              value={settings.quietHoursEnabled}
              disabled={!settings.enabled}
              onValueChange={(val) =>
                void updateSetting({ quietHoursEnabled: val })
              }
              trackColor={{
                false: isDark ? '#28302A' : '#E2E8F0',
                true: colors.primary,
              }}
              thumbColor={
                settings.quietHoursEnabled
                  ? isDark
                    ? '#000000'
                    : '#FFFFFF'
                  : isDark
                    ? '#D1D5DB'
                    : '#FFFFFF'
              }
              style={styles.compactSwitch}
            />
          </View>

          <View style={[styles.divider, { backgroundColor: colors.divider, marginVertical: spacing[3] }]} />

          <View style={styles.choiceSection}>
            <Text style={[styles.choiceSectionTitle, { color: colors.fg }]}>
              Popup Frequency
            </Text>
            <Text style={[styles.choiceSectionSubtitle, { color: colors.fgMuted }]}>
              How often moments appear to prevent distraction
            </Text>
            <View style={styles.choiceGroup}>
              {(
                [
                  { id: 'once_daily', label: 'Once Daily (Max 1)' },
                  { id: 'twice_daily', label: 'Twice Daily' },
                  { id: 'every_event', label: 'Every Event' },
                ] as const
              ).map((item) => {
                const selected = settings.frequency === item.id;
                return (
                  <Pressable
                    key={item.id}
                    onPress={() =>
                      void updateSetting({
                        frequency: item.id as ZenoMomentFrequency,
                      })
                    }
                    style={({ pressed }) => [
                      styles.choiceChip,
                      {
                        backgroundColor: selected
                          ? `${colors.primary}18`
                          : colors.surfaceRecessed,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        {
                          color: selected ? colors.primary : colors.fg,
                          fontWeight: selected
                            ? fontWeight.bold
                            : fontWeight.medium,
                        },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* ── 7. Privacy & DPDP Notice ── */}
        <View
          style={[
            styles.privacyBox,
            {
              backgroundColor: isDark
                ? 'rgba(61, 220, 151, 0.05)'
                : 'rgba(61, 220, 151, 0.06)',
              borderColor: isDark
                ? 'rgba(61, 220, 151, 0.2)'
                : 'rgba(61, 220, 151, 0.25)',
            },
          ]}
        >
          <Feather
            name="shield"
            size={18}
            color={colors.primary}
            style={styles.privacyIcon}
          />
          <Text style={[styles.privacyBoxText, { color: colors.fgMuted }]}>
            All moment detection, budget calculations, and popup triggers execute
            100% locally on your device. Zero telemetry or financial data leaves
            your phone.
          </Text>
        </View>
      </ScrollView>

      {/* ── Instant In-App Test Modal Component ── */}
      <ZenoMomentModal
        visible={testModalVisible}
        moment={currentTestMoment}
        onDismiss={() => setTestModalVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  navBar: {
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 17,
    fontWeight: fontWeight.bold,
  },
  navRightPlaceholder: {
    width: 38,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[2],
    gap: spacing[4],
  },
  card: {
    borderRadius: radius['2xl'],
    borderCurve: 'continuous',
    borderWidth: 1,
    padding: spacing[4],
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[3],
  },
  toggleTextGroup: {
    flex: 1,
    gap: 3,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  cardSubtitle: {
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  activePulseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  pulseText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
  },
  compactSwitch: {
    transform: [{ scaleX: 0.9 }, { scaleY: 0.9 }],
  },
  heroHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    marginBottom: spacing[2],
  },
  momentTabsContainer: {
    marginVertical: spacing[2],
    marginHorizontal: -spacing[2],
  },
  momentTabsScroll: {
    paddingHorizontal: spacing[2],
    gap: 8,
  },
  momentTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  momentTabChipText: {
    fontSize: 12,
  },
  selectedMomentBox: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing[3],
    marginVertical: spacing[2],
    gap: 4,
  },
  selectedMomentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  selectedMomentLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  selectedMomentDesc: {
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  variationBadge: {
    fontSize: 11,
    fontStyle: 'italic',
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTestBtn: {
    height: 46,
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing[1],
  },
  primaryTestBtnText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  sectionHeader: {
    paddingHorizontal: spacing[1],
    paddingTop: spacing[1],
  },
  sectionHeaderText: {
    fontSize: 11,
    fontWeight: fontWeight.semibold,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3],
    paddingHorizontal: spacing[1],
  },
  previewIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing[3],
  },
  previewInfo: {
    flex: 1,
    gap: 2,
  },
  previewTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  previewDesc: {
    fontSize: fontSize.xs,
    lineHeight: 16,
  },
  badgePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  badgePillText: {
    fontSize: 10,
    fontWeight: fontWeight.semibold,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 48,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing[1],
  },
  settingTextCol: {
    flex: 1,
    paddingRight: spacing[3],
    gap: 2,
  },
  settingTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  settingDesc: {
    fontSize: fontSize.xs,
    lineHeight: 17,
  },
  lockedBadge: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 6,
  },
  lockedBadgeText: {
    color: '#EF4444',
    fontSize: 9.5,
    fontWeight: fontWeight.bold,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: spacing[3],
  },
  choiceSection: {
    gap: spacing[2],
  },
  choiceSectionTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
  },
  choiceSectionSubtitle: {
    fontSize: fontSize.xs,
    lineHeight: 16,
    marginTop: -2,
    marginBottom: 2,
  },
  choiceGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  choiceChip: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius.lg,
    borderCurve: 'continuous',
    borderWidth: 1,
  },
  choiceChipText: {
    fontSize: fontSize.xs,
  },
  privacyBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: spacing[4],
    borderRadius: radius.xl,
    borderCurve: 'continuous',
    borderWidth: 1,
    gap: spacing[3],
    marginTop: spacing[1],
  },
  privacyIcon: {
    marginTop: 2,
  },
  privacyBoxText: {
    flex: 1,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
});
