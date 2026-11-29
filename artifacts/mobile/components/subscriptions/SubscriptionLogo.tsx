import React, { useMemo } from "react";
import { StyleSheet, View, Text, type StyleProp, type ViewStyle } from "react-native";
import { Image as ExpoImage } from "expo-image";
import { useColors } from "@/hooks/useColors";
import { CATEGORY_VISUALS, type CategoryVisualId } from "@/constants/categoryVisuals";
import {
  resolveSubscriptionVisual,
  type ResolvedSubscriptionVisual,
} from "@/utils/subscriptionCatalog";

export interface SubscriptionLogoProps {
  subscription: {
    serviceId?: string;
    logoKey?: string;
    visualId?: string;
    name?: string;
    category?: string;
    brandColor?: string;
  };
  size?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SubscriptionLogo({
  subscription,
  size = 44,
  borderRadius,
  style,
}: SubscriptionLogoProps) {
  const colors = useColors();

  const visual: ResolvedSubscriptionVisual = useMemo(() => {
    return resolveSubscriptionVisual(subscription);
  }, [
    subscription.serviceId,
    subscription.logoKey,
    subscription.visualId,
    subscription.name,
    subscription.category,
    subscription.brandColor,
  ]);

  const cornerRadius =
    borderRadius !== undefined ? borderRadius : Math.round(size * 0.28);

  const isChatGpt =
    visual.serviceId === "chatgpt" ||
    (subscription.name && subscription.name.toLowerCase().includes("chatgpt"));
  const chatGptTint = isChatGpt && !colors.isDark ? "#10A37F" : undefined;

  if (visual.type === "image" && visual.imageSource) {
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: cornerRadius,
          },
          style,
        ]}
      >
        <ExpoImage
          source={visual.imageSource}
          style={[
            styles.image,
            {
              width: size,
              height: size,
              borderRadius: cornerRadius,
            },
            chatGptTint ? { tintColor: chatGptTint } : undefined,
          ]}
          contentFit="contain"
          priority="high"
        />
      </View>
    );
  }

  if (visual.type === "visual" && visual.visualId && CATEGORY_VISUALS[visual.visualId]) {
    const visualDef = CATEGORY_VISUALS[visual.visualId];
    return (
      <View
        style={[
          styles.container,
          {
            width: size,
            height: size,
            borderRadius: cornerRadius,
          },
          style,
        ]}
      >
        {visualDef.renderVisual(Math.round(size * 0.92))}
      </View>
    );
  }

  // Fallback monogram
  return (
    <View
      style={[
        styles.monogramBox,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size / 2),
          backgroundColor: visual.brandColor || colors.primary,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.monogramText,
          {
            fontSize: Math.round(size * 0.42),
          },
        ]}
      >
        {visual.initials}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  image: {
    overflow: "hidden",
  },
  monogramBox: {
    alignItems: "center",
    justifyContent: "center",
  },
  monogramText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
