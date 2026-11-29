import React from 'react';
import { Pressable, StyleSheet, ViewStyle, Platform } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { spacing } from '@/constants/tokens';

type ToggleProps = {
  value: boolean;
  onValueChange: (value: boolean) => void;
  size?: 'sm' | 'md';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Toggle({
  value,
  onValueChange,
  size = 'md',
  disabled,
  style,
}: ToggleProps) {
  const colors = useColors();
  const thumbSize = size === 'sm' ? 20 : 24;
  const trackWidth = size === 'sm' ? 44 : 52;
  const trackHeight = size === 'sm' ? 26 : 30;

  // Dark Theme Active State (ON): Track: Neon lime (colors.primary), Thumb: Black (#000000)
  // Light Theme Active State (ON): Track: Primary Blue (colors.primary), Thumb: White (#FFFFFF)
  // Sleek Size: compact scaling (scale: 0.90) for Apple-grade minimalism
  const isLight = !colors.isDark;
  const thumbColor = value
    ? (isLight ? '#FFFFFF' : '#000000')
    : (isLight ? '#FFFFFF' : colors.fgMuted);

  return (
    <Pressable
      onPress={() => !disabled && onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={[
        styles.track,
        {
          width: trackWidth,
          height: trackHeight,
          borderRadius: trackHeight / 2,
          backgroundColor: value ? colors.primary : colors.surfaceRecessed,
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: 0.9 }],
        },
        style,
      ]}
    >
      <Pressable
        style={[
          styles.thumb,
          {
            width: thumbSize,
            height: thumbSize,
            borderRadius: thumbSize / 2,
            backgroundColor: thumbColor,
            transform: [{ translateX: value ? trackWidth - thumbSize - 4 : 4 }],
            ...(Platform.OS === 'web'
              ? { boxShadow: '0px 2px 4px rgba(0, 0, 0, 0.15)' }
              : {
                  elevation: 2,
                  shadowColor: '#000000',
                  shadowOffset: { width: 0, height: 1 },
                  shadowOpacity: 0.15,
                  shadowRadius: 2,
                }),
          },
        ]}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    justifyContent: 'center',
    padding: 2,
  },
  thumb: {
    position: 'absolute',
  },
});
