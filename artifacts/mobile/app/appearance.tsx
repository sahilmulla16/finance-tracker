import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Appearance as ReactAppearance,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFinance, type Appearance } from '@/context/FinanceContext';
import { useColors } from '@/hooks/useColors';
import { darkTheme, lightTheme, type ThemeTokens } from '@/constants/theme';
import { spacing, radius, fontSize, fontWeight } from '@/constants/tokens';
import { haptics } from '@/utils/haptics';

const options: { value: Appearance; label: string; icon: string; description: string }[] = [
  { value: 'dark', label: 'Dark', icon: 'moon', description: 'Premium dark aesthetic' },
  { value: 'light', label: 'Light', icon: 'sun', description: 'Clean light theme' },
  { value: 'system', label: 'System', icon: 'smartphone', description: 'Follow device setting' },
];

export default function AppearanceScreen() {
  const { settings, updateSettings } = useFinance();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const hookScheme = useColorScheme();

  // Selected appearance locally (buffered until Save is pressed)
  const [selectedTheme, setSelectedTheme] = useState<Appearance>(settings.appearance);
  const [isSaving, setIsSaving] = useState(false);
  const [savedSuccess, setSavedSuccess] = useState(false);

  // Sync if settings.appearance changes externally
  useEffect(() => {
    setSelectedTheme(settings.appearance);
  }, [settings.appearance]);

  // Determine current system setting
  const systemScheme = hookScheme ?? ReactAppearance.getColorScheme();
  const isSystemDark = systemScheme === 'dark' || systemScheme == null;

  // Real-time preview tokens matching the user's selectedTheme choice
  const previewTokens: ThemeTokens = useMemo(() => {
    if (selectedTheme === 'dark') return darkTheme;
    if (selectedTheme === 'light') return lightTheme;
    return isSystemDark ? darkTheme : lightTheme;
  }, [selectedTheme, isSystemDark]);

  const handleSelectOption = (value: Appearance) => {
    void haptics.selection();
    setSelectedTheme(value);
    setSavedSuccess(false);
  };

  const handleSave = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await updateSettings({ appearance: selectedTheme });
      void haptics.success();
      setSavedSuccess(true);
    } catch (err) {
      console.error('Failed to update appearance:', err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing[4] }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface }]}
          hitSlop={8}
          accessibilityLabel="Go back"
        >
          <Feather name="arrow-left" size={20} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>Appearance</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.sectionTitle, { color: colors.fgMuted }]}>THEME</Text>
        {options.map((opt) => {
          const isSelected = selectedTheme === opt.value;
          return (
            <Pressable
              key={opt.value}
              onPress={() => handleSelectOption(opt.value)}
              style={[
                styles.optionCard,
                { backgroundColor: colors.surface },
                isSelected && { backgroundColor: `${colors.primary}15`, borderColor: colors.primary },
              ]}
              testID={`theme-option-${opt.value}`}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected }}
            >
              <View style={[styles.optionIcon, { backgroundColor: colors.surfaceRecessed }]}>
                <Feather name={opt.icon as never} size={20} color={isSelected ? colors.primary : colors.fgMuted} />
              </View>
              <View style={styles.optionInfo}>
                <Text style={[styles.optionLabel, { color: isSelected ? colors.primary : colors.fg }]}>{opt.label}</Text>
                <Text style={[styles.optionDesc, { color: colors.fgMuted }]}>
                  {opt.value === 'system'
                    ? `Follow device setting (Currently: ${isSystemDark ? 'Dark Mode' : 'Light Mode'})`
                    : opt.description}
                </Text>
              </View>
              {isSelected && (
                <Feather name="check-circle" size={22} color={colors.primary} />
              )}
            </Pressable>
          );
        })}

        {/* Live Preview Card */}
        <View style={[styles.previewCard, { backgroundColor: previewTokens.surface, borderColor: previewTokens.border }]}>
          <Text style={[styles.previewTitle, { color: previewTokens.fg }]}>
            Preview ({selectedTheme === 'system' ? `System · ${isSystemDark ? 'Dark' : 'Light'}` : selectedTheme.charAt(0).toUpperCase() + selectedTheme.slice(1)})
          </Text>
          <View style={[styles.previewRow, { backgroundColor: previewTokens.surfaceRecessed }]}>
            <Feather name="user" size={18} color={previewTokens.fgMuted} />
            <Text style={[styles.previewText, { color: previewTokens.fg }]}>Sample text</Text>
          </View>
          <View style={[styles.previewButton, { backgroundColor: previewTokens.primary }]}>
            <Text style={[styles.previewButtonText, { color: previewTokens.onPrimary }]}>Primary Button</Text>
          </View>
        </View>

        {/* Save Button below the preview primary button */}
        <Pressable
          onPress={() => void handleSave()}
          disabled={isSaving}
          style={({ pressed }) => [
            styles.saveButton,
            {
              backgroundColor: colors.primary,
              opacity: isSaving ? 0.75 : pressed ? 0.9 : 1,
            },
          ]}
          testID="save-appearance-btn"
          accessibilityRole="button"
          accessibilityLabel="Save Theme"
        >
          {isSaving ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : savedSuccess ? (
            <View style={styles.saveBtnContent}>
              <Feather name="check-circle" size={18} color={colors.onPrimary} />
              <Text style={[styles.saveButtonText, { color: colors.onPrimary }]}>
                Theme Saved
              </Text>
            </View>
          ) : (
            <View style={styles.saveBtnContent}>
              <Feather name="check" size={18} color={colors.onPrimary} />
              <Text style={[styles.saveButtonText, { color: colors.onPrimary }]}>
                {selectedTheme !== settings.appearance
                  ? `Save ${selectedTheme.charAt(0).toUpperCase() + selectedTheme.slice(1)} Theme`
                  : 'Save Theme'}
              </Text>
            </View>
          )}
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[4],
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
  },
  content: {
    padding: spacing[4],
    gap: spacing[3],
    paddingBottom: spacing[8],
  },
  sectionTitle: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1,
    marginBottom: spacing[2],
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing[4],
    borderRadius: radius.lg,
    gap: spacing[3],
    borderWidth: 2,
    borderColor: 'transparent',
  },
  optionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionInfo: {
    flex: 1,
    gap: 2,
  },
  optionLabel: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.medium,
  },
  optionDesc: {
    fontSize: fontSize.xs,
  },
  previewCard: {
    marginTop: spacing[4],
    padding: spacing[4],
    borderRadius: radius.lg,
    gap: spacing[3],
    borderWidth: 1,
  },
  previewTitle: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    marginBottom: spacing[2],
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    padding: spacing[3],
    borderRadius: radius.md,
  },
  previewText: {
    fontSize: fontSize.base,
  },
  previewButton: {
    paddingVertical: spacing[3],
    borderRadius: radius.full,
    alignItems: 'center',
  },
  previewButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
  },
  saveButton: {
    marginTop: spacing[3],
    paddingVertical: spacing[3] + 2,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  saveBtnContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  saveButtonText: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    letterSpacing: 0.2,
  },
});
