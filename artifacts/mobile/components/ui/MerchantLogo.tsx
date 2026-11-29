import React, { useMemo } from "react";
import {
  StyleSheet,
  View,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import {
  resolveMerchantLogo,
  type MerchantBrandDef,
} from "@/utils/merchantLogoResolver";
import { CategoryVisual, type CategoryVisualSize } from "./CategoryVisual";
import { useColors } from "@/hooks/useColors";

export type MerchantLogoSize = "small" | "medium" | "large" | number;

export interface MerchantLogoProps {
  /** Explicit merchant or counterparty name (preferred for matching) */
  merchant?: string | null;
  /** Transaction description (inspected if merchant is absent or ambiguous) */
  description?: string | null;
  /** Category name for fallback rendering when merchant is unknown */
  category?: string | null;
  /** Optional category ID for fallback */
  categoryId?: string | null;
  /** Explicit icon name for fallback */
  iconName?: string;
  /** Explicit color for fallback */
  color?: string;
  /** Custom uploaded image URL for fallback */
  imageUrl?: string;
  /** Size token or pixel number */
  size?: MerchantLogoSize;
  /** Whether to draw a subtle 1px border around the logo */
  showBorder?: boolean;
  /** Additional container styling */
  style?: StyleProp<ViewStyle>;
  /** Additional image styling */
  imageStyle?: StyleProp<ImageStyle>;
}

const SIZES: Record<"small" | "medium" | "large", number> = {
  small: 28,
  medium: 40,
  large: 56,
};

function MerchantLogoComponent({
  merchant,
  description,
  category,
  categoryId,
  iconName,
  color,
  imageUrl,
  size = "medium",
  showBorder = false,
  style,
  imageStyle,
}: MerchantLogoProps) {
  const colors = useColors();
  const pixelSize = typeof size === "number" ? size : SIZES[size];
  const borderRadius = Math.round(pixelSize * 0.28);

  // Deterministically resolve merchant brand
  const brand: MerchantBrandDef | null = useMemo(() => {
    return resolveMerchantLogo({
      merchant,
      description,
      category,
    });
  }, [merchant, description, category]);

  // If merchant brand could not be identified, fallback to the existing category icon
  if (!brand) {
    return (
      <CategoryVisual
        categoryName={category || description || merchant || undefined}
        iconName={iconName}
        color={color}
        imageUrl={imageUrl}
        size={size}
        showBorder={showBorder}
        style={style}
      />
    );
  }

  // Render recognized merchant logo with contain scaling inside dedicated branded tile
  return (
    <View
      style={[
        styles.container,
        {
          width: pixelSize,
          height: pixelSize,
          borderRadius,
          backgroundColor: brand.backgroundColor,
        },
        (showBorder || (!brand.isDarkBackground && colors.isDark)) && {
          borderWidth: 1,
          borderColor: colors.border,
        },
        style,
      ]}
    >
      <ExpoImage
        source={brand.source}
        style={[
          styles.logoImage,
          {
            width: "100%",
            height: "100%",
            borderRadius,
          },
          imageStyle,
        ]}
        contentFit="contain"
        cachePolicy="memory-disk"
        priority="high"
        transition={0}
        recyclingKey={brand.id}
      />
    </View>
  );
}

export const MerchantLogo = React.memo(MerchantLogoComponent);

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  logoImage: {
    overflow: "hidden",
  },
});

