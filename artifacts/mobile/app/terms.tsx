import { Feather } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useColors } from "@/hooks/useColors";
import {
  spacing,
  radius,
  fontSize,
  fontWeight,
  lineHeight,
} from "@/constants/tokens";
import { TERMS_AND_CONDITIONS_SECTIONS } from "@/constants/legalContent";
import { CURRENT_TERMS_VERSION } from "@/types/privacy";

export default function TermsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: colors.canvas }]}>
      <View style={[styles.header, { paddingTop: insets.top + spacing[3] }]}>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backBtn, { backgroundColor: colors.surface }]}
          accessibilityLabel="Back"
        >
          <Feather name="arrow-left" size={20} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Terms & Conditions
        </Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing[10] },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.kicker, { color: colors.primary }]}>
            ZENO FINANCE · TERMS OF USE
          </Text>
          <Text style={[styles.title, { color: colors.fg }]}>
            Terms & Conditions
          </Text>
          <Text style={[styles.date, { color: colors.fgMuted }]}>
            Version {CURRENT_TERMS_VERSION.version} · Effective:{" "}
            {CURRENT_TERMS_VERSION.effectiveDate}
          </Text>
          <Text style={[styles.introText, { color: colors.fgMuted }]}>
            {CURRENT_TERMS_VERSION.summary}
          </Text>
        </View>

        {TERMS_AND_CONDITIONS_SECTIONS.map((section) => (
          <View
            key={section.number}
            style={[
              styles.card,
              { backgroundColor: colors.surface, borderColor: colors.divider },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View
                style={[
                  styles.sectionNumberBadge,
                  { backgroundColor: `${colors.primary}18` },
                ]}
              >
                <Text
                  style={[styles.sectionNumberText, { color: colors.primary }]}
                >
                  {section.number}
                </Text>
              </View>
              <Text style={[styles.sectionTitle, { color: colors.fg }]}>
                {section.title}
              </Text>
            </View>
            {section.paragraphs.map((p, idx) => (
              <Text
                key={`tp-${section.number}-${idx}`}
                style={[styles.paragraph, { color: colors.fgMuted }]}
              >
                {p}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[3],
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  content: {
    paddingHorizontal: spacing[4],
    gap: spacing[4],
  },
  headerBlock: {
    gap: spacing[2],
  },
  kicker: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    letterSpacing: 1.2,
  },
  title: {
    fontSize: fontSize["3xl"],
    fontWeight: fontWeight.bold,
    letterSpacing: -0.8,
  },
  date: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  introText: {
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * lineHeight.normal,
    marginTop: spacing[1],
  },
  card: {
    padding: spacing[4],
    borderRadius: radius.xl,
    borderWidth: 1,
    gap: spacing[2],
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
    marginBottom: spacing[1],
  },
  sectionNumberBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionNumberText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
  },
  sectionTitle: {
    flex: 1,
    fontSize: fontSize.base,
    fontWeight: fontWeight.bold,
  },
  paragraph: {
    fontSize: fontSize.xs,
    lineHeight: fontSize.xs * 1.55,
  },
});
