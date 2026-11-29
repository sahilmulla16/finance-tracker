import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Feather } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useColors } from "@/hooks/useColors";
import { haptics } from "@/utils/haptics";
import {
  CATALOG_CATEGORIES,
  ESSENTIAL_TEMPLATES,
  POPULAR_SERVICES,
  type EssentialTemplateItem,
  type SubscriptionCatalogItem,
} from "@/utils/subscriptionCatalog";
import { LOGO_ASSETS } from "@/utils/merchantLogoResolver";
import { CATEGORY_VISUALS } from "@/constants/categoryVisuals";
import { AnimatedPressable } from "@/components/motion/AnimatedPressable";
import { radius } from "@/constants/tokens";

export default function SelectSubscriptionServiceScreen() {
  const router = useRouter();
  const colors = useColors();
  const { width: windowWidth } = useWindowDimensions();

  // Responsive 3-column grid calculation
  const screenPadding = 16;
  const gridGap = 10;
  const availableGridWidth = Math.max(300, windowWidth - screenPadding * 2);
  const cardWidth = Math.floor((availableGridWidth - gridGap * 2) / 3);
  const cardHeight = Math.max(118, Math.min(130, Math.round(cardWidth * 1.15)));

  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState("all");

  // Filter Essentials
  const filteredEssentials = useMemo(() => {
    let list = ESSENTIAL_TEMPLATES;

    // Filter by Category
    if (selectedCategory !== "all") {
      list = list.filter((item) => item.categoryId === selectedCategory);
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.includes(q))
      );
    }

    return list;
  }, [selectedCategory, searchQuery]);

  // Filter Popular Services
  const filteredPopular = useMemo(() => {
    let list = POPULAR_SERVICES;

    // Filter by Category
    if (selectedCategory !== "all") {
      list = list.filter((item) => item.categoryId === selectedCategory);
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.keywords.some((k) => k.includes(q))
      );
    }

    return list;
  }, [selectedCategory, searchQuery]);

  const hasAnyResults =
    filteredEssentials.length > 0 || filteredPopular.length > 0;

  const handleSelectService = (
    item: EssentialTemplateItem | SubscriptionCatalogItem
  ) => {
    void haptics.selection();
    router.push({
      pathname: "/subscriptions/new" as any,
      params: {
        serviceId: item.id,
        name: item.name,
        category: item.category,
        brandColor: item.brandColor,
        defaultFrequency: item.defaultFrequency,
        defaultPrice: item.defaultPrice ? String(item.defaultPrice) : "",
        website: "website" in item ? item.website || "" : "",
        kind: "kind" in item ? item.kind : "subscription",
        logoKey: "logoKey" in item ? item.logoKey || "" : "",
        visualId: "visualId" in item ? item.visualId || "" : "",
      },
    });
  };

  const handleAddCustom = (customName?: string) => {
    void haptics.selection();
    router.push({
      pathname: "/subscriptions/new" as any,
      params: {
        name: customName || "",
      },
    });
  };

  return (
    <SafeAreaView
      edges={["top", "bottom"]}
      style={[styles.container, { backgroundColor: colors.canvas }]}
    >
      {/* ── Top Header ─────────────────────────────────────────── */}
      <View style={styles.header}>
        <AnimatedPressable
          style={styles.iconButton}
          onPress={() => {
            void haptics.selection();
            router.back();
          }}
          accessibilityLabel="Back"
        >
          <Feather name="arrow-left" size={22} color={colors.fg} />
        </AnimatedPressable>

        <Text style={[styles.headerTitle, { color: colors.fg }]}>
          Add New
        </Text>

        <AnimatedPressable
          style={[
            styles.iconButton,
            isSearchActive && { backgroundColor: colors.surfaceElevated },
          ]}
          onPress={() => {
            void haptics.selection();
            setIsSearchActive(!isSearchActive);
            if (isSearchActive) setSearchQuery("");
          }}
          accessibilityLabel="Toggle Search"
        >
          <Feather
            name={isSearchActive ? "x" : "search"}
            size={20}
            color={colors.fg}
          />
        </AnimatedPressable>
      </View>

      {/* ── Search Input (Revealed on search tap) ────────────────── */}
      {isSearchActive && (
        <View style={styles.searchBarContainer}>
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name="search"
              size={18}
              color={colors.fgMuted}
              style={{ marginRight: 8 }}
            />
            <TextInput
              style={[styles.searchInput, { color: colors.fg }]}
              placeholder="Search subscriptions, bills & EMI..."
              placeholderTextColor={colors.fgSubtle}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
              clearButtonMode="while-editing"
            />
            {searchQuery.length > 0 && (
              <Pressable
                onPress={() => setSearchQuery("")}
                style={{ padding: 4 }}
              >
                <Feather name="x-circle" size={16} color={colors.fgMuted} />
              </Pressable>
            )}
          </View>
        </View>
      )}

      {/* ── Category Filter Pills (Horizontal Scroll) ──────────── */}
      <View style={styles.categoriesBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesScroll}
        >
          {CATALOG_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[
                  styles.categoryChip,
                  {
                    backgroundColor: isSelected
                      ? colors.isDark
                        ? "rgba(183, 255, 99, 0.15)"
                        : "rgba(30, 60, 45, 0.12)"
                      : colors.surface,
                    borderColor: isSelected ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  void haptics.selection();
                  setSelectedCategory(cat.id);
                }}
              >
                <Feather
                  name={cat.icon as any}
                  size={13}
                  color={isSelected ? colors.primary : colors.fgMuted}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.categoryChipText,
                    {
                      color: isSelected ? colors.primary : colors.fg,
                      fontWeight: isSelected ? "700" : "500",
                    },
                  ]}
                >
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── No Matches Empty State ─────────────────────────────── */}
        {!hasAnyResults ? (
          <View
            style={[
              styles.emptyStateCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Feather
              name="search"
              size={32}
              color={colors.fgSubtle}
              style={{ marginBottom: 12 }}
            />
            <Text style={[styles.emptyStateTitle, { color: colors.fg }]}>
              No matching services found
            </Text>
            <Text style={[styles.emptyStateSubtitle, { color: colors.fgMuted }]}>
              Can't find what you're looking for? You can track any custom
              subscription or recurring bill.
            </Text>

            <AnimatedPressable
              style={[
                styles.addCustomButton,
                { backgroundColor: colors.primary },
              ]}
              onPress={() => handleAddCustom(searchQuery.trim())}
            >
              <Feather
                name="plus"
                size={18}
                color={colors.onPrimary}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[styles.addCustomButtonText, { color: colors.onPrimary }]}
              >
                Add Custom Subscription
              </Text>
            </AnimatedPressable>
          </View>
        ) : (
          <>
            {/* ── Essentials Section (3 Columns) ─────────────────── */}
            {filteredEssentials.length > 0 && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionHeading, { color: colors.fg }]}>
                  Essentials
                </Text>

                <View style={styles.gridRow}>
                  {filteredEssentials.map((item) => (
                    <AnimatedPressable
                      key={item.id}
                      style={[
                        styles.gridCard,
                        {
                          width: cardWidth,
                          height: cardHeight,
                          backgroundColor: colors.surface,
                          borderColor: colors.border,
                        },
                      ]}
                      onPress={() => handleSelectService(item)}
                      accessibilityLabel={item.name}
                    >
                      <View style={styles.cardIconBox}>
                        {item.visualId && CATEGORY_VISUALS[item.visualId] ? (
                          CATEGORY_VISUALS[item.visualId].renderVisual(50)
                        ) : (
                          <Feather
                            name={item.icon as any}
                            size={28}
                            color={item.brandColor || colors.fg}
                          />
                        )}
                      </View>
                      <View style={styles.labelWrapper}>
                        <Text
                          style={[styles.cardLabel, { color: colors.fg }]}
                          numberOfLines={2}
                        >
                          {item.name}
                        </Text>
                      </View>
                    </AnimatedPressable>
                  ))}
                </View>
              </View>
            )}

            {/* ── Popular Section (3 Columns) ─────────────────────── */}
            {filteredPopular.length > 0 && (
              <View style={styles.sectionContainer}>
                <Text style={[styles.sectionHeading, { color: colors.fg }]}>
                  Popular
                </Text>

                <View style={styles.gridRow}>
                  {filteredPopular.map((item) => {
                    const hasLogo =
                      item.logoKey && item.logoKey in LOGO_ASSETS;

                    // Ensure high contrast for ChatGPT in light mode
                    const isChatGpt = item.id === "chatgpt";
                    const chatGptTint =
                      isChatGpt && !colors.isDark ? "#10A37F" : undefined;

                    return (
                      <AnimatedPressable
                        key={item.id}
                        style={[
                          styles.gridCard,
                          {
                            width: cardWidth,
                            height: cardHeight,
                            backgroundColor: colors.surface,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={() => handleSelectService(item)}
                        accessibilityLabel={item.name}
                      >
                        <View style={styles.popularLogoContainer}>
                          {hasLogo ? (
                            <ExpoImage
                              source={
                                (LOGO_ASSETS as any)[item.logoKey!]
                              }
                              style={[
                                styles.popularLogoImage,
                                chatGptTint ? { tintColor: chatGptTint } : undefined,
                              ]}
                              contentFit="contain"
                              priority="high"
                            />
                          ) : (
                            <View
                              style={[
                                styles.fallbackLogoBox,
                                {
                                  backgroundColor: item.brandColor,
                                },
                              ]}
                            >
                              <Text style={styles.fallbackLogoText}>
                                {item.name.charAt(0)}
                              </Text>
                            </View>
                          )}
                        </View>
                        <View style={styles.labelWrapper}>
                          <Text
                            style={[styles.cardLabel, { color: colors.fg }]}
                            numberOfLines={2}
                          >
                            {item.name}
                          </Text>
                        </View>
                      </AnimatedPressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* ── Add Custom Option Card ───────────────────────────── */}
            <View style={styles.customSection}>
              <AnimatedPressable
                style={[
                  styles.customCard,
                  {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                  },
                ]}
                onPress={() => handleAddCustom()}
              >
                <View
                  style={[
                    styles.customPlusCircle,
                    { backgroundColor: colors.surfaceElevated },
                  ]}
                >
                  <Feather name="plus" size={20} color={colors.primary} />
                </View>
                <View style={styles.customTextCol}>
                  <Text style={[styles.customTitle, { color: colors.fg }]}>
                    Add Custom Subscription
                  </Text>
                  <Text
                    style={[styles.customSubtitle, { color: colors.fgMuted }]}
                  >
                    Track any other recurring service, membership or bill
                  </Text>
                </View>
                <Feather
                  name="chevron-right"
                  size={18}
                  color={colors.fgMuted}
                />
              </AnimatedPressable>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  // Search Bar
  searchBarContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    padding: 0,
  },
  // Categories
  categoriesBar: {
    paddingBottom: 12,
  },
  categoriesScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.full,
    borderWidth: 1,
  },
  categoryChipText: {
    fontSize: 13,
  },
  // Content & Grid
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: -0.3,
    marginBottom: 14,
  },
  gridRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  gridCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  cardIconBox: {
    width: 54,
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  popularLogoContainer: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  popularLogoImage: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  labelWrapper: {
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    marginTop: 8,
    width: "100%",
    paddingHorizontal: 2,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
    lineHeight: 17,
  },
  fallbackLogoBox: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: "center",
    justifyContent: "center",
  },
  fallbackLogoText: {
    color: "#FFFFFF",
    fontSize: 20,
    fontWeight: "700",
  },
  // Custom Card
  customSection: {
    marginTop: 8,
    marginBottom: 16,
  },
  customCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  customPlusCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  customTextCol: {
    flex: 1,
  },
  customTitle: {
    fontSize: 15,
    fontWeight: "600",
    marginBottom: 2,
  },
  customSubtitle: {
    fontSize: 12,
  },
  // Empty State
  emptyStateCard: {
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 24,
    alignItems: "center",
    marginTop: 20,
  },
  emptyStateTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 8,
  },
  emptyStateSubtitle: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
    paddingHorizontal: 12,
  },
  addCustomButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: radius.full,
  },
  addCustomButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
