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
import { PRIVACY_POLICY_SECTIONS } from "@/constants/legalContent";
import { CURRENT_POLICY_VERSION, PRIVACY_CONTACT } from "@/types/privacy";

function NoticeSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.sectionCard,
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
          <Text style={[styles.sectionNumberText, { color: colors.primary }]}>
            {number}
          </Text>
        </View>
        <Text style={[styles.sectionTitle, { color: colors.fg }]}>{title}</Text>
      </View>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export default function PrivacyNoticeScreen() {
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
          Privacy Policy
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
            ZENO FINANCE · PRIVACY & DATA PROTECTION
          </Text>
          <Text style={[styles.title, { color: colors.fg }]}>
            Privacy Policy
          </Text>
          <Text style={[styles.versionDate, { color: colors.fgMuted }]}>
            Version {CURRENT_POLICY_VERSION.version} · Effective:{" "}
            {CURRENT_POLICY_VERSION.effectiveDate}
          </Text>
          <Text style={[styles.introText, { color: colors.fgMuted }]}>
            {CURRENT_POLICY_VERSION.summary}
          </Text>
        </View>

        {PRIVACY_POLICY_SECTIONS.map((section) => (
          <NoticeSection
            key={section.number}
            number={section.number}
            title={section.title}
          >
            {section.paragraphs.map((p, idx) => (
              <Text
                key={`p-${section.number}-${idx}`}
                style={[styles.paragraph, { color: colors.fgMuted }]}
              >
                {p}
              </Text>
            ))}
            {section.bullets?.map((b, idx) => (
              <Text
                key={`b-${section.number}-${idx}`}
                style={[styles.bullet, { color: colors.fgMuted }]}
              >
                • {b}
              </Text>
            ))}
          </NoticeSection>
        ))}

        <View
          style={[
            styles.contactInfoBox,
            { backgroundColor: colors.surfaceRecessed },
          ]}
        >
          <Text style={[styles.contactName, { color: colors.fg }]}>
            {PRIVACY_CONTACT.name}
          </Text>
          <Text style={[styles.contactLine, { color: colors.fgMuted }]}>
            Role: {PRIVACY_CONTACT.role}
          </Text>
          <Text style={[styles.contactLine, { color: colors.fgMuted }]}>
            Email: {PRIVACY_CONTACT.email}
          </Text>
          <Text style={[styles.contactLine, { color: colors.fgMuted }]}>
            Jurisdiction: {PRIVACY_CONTACT.address}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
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
  versionDate: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
  },
  introText: {
    fontSize: fontSize.sm,
    lineHeight: fontSize.sm * lineHeight.normal,
    marginTop: spacing[1],
  },
  sectionCard: {
    borderRadius: radius.xl,
    padding: spacing[4],
    borderWidth: 1,
    gap: spacing[3],
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing[3],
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
  sectionBody: {
    gap: spacing[2],
  },
  paragraph: {
    fontSize: fontSize.xs,
    lineHeight: fontSize.xs * 1.55,
  },
  bullet: {
    fontSize: fontSize.xs,
    lineHeight: fontSize.xs * 1.55,
    paddingLeft: spacing[2],
  },
  contactInfoBox: {
    padding: spacing[3],
    borderRadius: radius.md,
    gap: 3,
  },
  contactName: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.bold,
  },
  contactLine: {
    fontSize: fontSize.xs,
  },
});
