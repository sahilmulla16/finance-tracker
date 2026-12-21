import React, { useState, useEffect, useCallback } from 'react';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Image,
  Platform,
  AppState,
  AppStateStatus,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { spacing, radius, fontSize, fontWeight } from '@/constants/tokens';
import { ZenoMomentsService } from '@/services/zenoMoments';

export default function ZenoMomentsPermissionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ fromOnboarding?: string }>();
  const fromOnboarding = params.fromOnboarding === 'true';
  const [hasPermission, setHasPermission] = useState(false);

  const checkPermission = useCallback(async () => {
    const granted = await ZenoMomentsService.isOverlayPermissionGranted();
    setHasPermission(granted);
    if (granted) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (fromOnboarding) {
        setTimeout(() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace('/zeno-moments');
          }
        }, 650);
      } else {
        router.replace('/zeno-moments');
      }
    }
  }, [fromOnboarding]);

  useEffect(() => {
    void checkPermission();
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active') {
        void checkPermission();
      }
    });
    return () => sub.remove();
  }, [checkPermission]);

  const openOverlaySettings = async () => {
    try {
      await ZenoMomentsService.requestOverlayPermission();
    } catch {
      Alert.alert(
        'Unable to Open Settings',
        'Please open Android Settings > Apps > Zeno Finance > Display over other apps to enable this permission.',
      );
    }
  };

  const handleEnable = async () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (Platform.OS !== 'android') {
      router.replace('/zeno-moments');
      return;
    }

    const alreadyGranted = await ZenoMomentsService.isOverlayPermissionGranted();
    if (alreadyGranted) {
      setHasPermission(true);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (fromOnboarding && router.canGoBack()) {
        router.back();
      } else {
        router.replace('/zeno-moments');
      }
      return;
    }

    Alert.alert(
      'Enable Zeno Moments',
      "Allow Zeno to display helpful spending insights while you're using other apps.\n\nSelect Zeno Finance and enable Allow display over other apps.",
      [
        { text: 'Not now', style: 'cancel' },
        {
          text: 'Allow',
          onPress: () => {
            void openOverlaySettings();
          },
        },
      ],
    );
  };

  const handleDismiss = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.canvas }]}>
      {/* Top Header */}
      <View style={[styles.header, { paddingTop: insets.top + spacing[2] }]}>
        <Pressable
          onPress={handleDismiss}
          style={({ pressed }) => [
            styles.backButton,
            { backgroundColor: colors.surface, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Feather name="arrow-left" size={20} color={colors.fg} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.fg }]}>Zeno Moments</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + 100 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Mascot Hero */}
        <View style={styles.heroContainer}>
          <Image
            source={require('@/assets/images/mascots/income-popup.webp')}
            style={styles.heroMascot}
            resizeMode="contain"
          />
          <View style={styles.badgePill}>
            <Text style={styles.badgeText}>✨ NATIVE FLOATING POPUPS</Text>
          </View>
          <Text style={[styles.title, { color: colors.fg }]}>
            Let Zeno React to Your Spending
          </Text>
          <Text style={[styles.subtitle, { color: colors.fgMuted }]}>
            Get instant, witty commentary over your screen right when you tap or pay, even when Zeno is closed.
          </Text>
        </View>

        {/* Feature Cards */}
        <View style={styles.featuresList}>
          <View style={[styles.featureCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.featureIconBox, { backgroundColor: 'rgba(61, 220, 151, 0.15)' }]}>
              <Feather name="zap" size={22} color="#3DDC97" />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureTitle, { color: colors.fg }]}>
                Real-Time Floating Overlay
              </Text>
              <Text style={[styles.featureDesc, { color: colors.fgMuted }]}>
                Appears seamlessly in the center of your screen over UPI and shopping apps when qualifying events happen.
              </Text>
            </View>
          </View>

          <View style={[styles.featureCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.featureIconBox, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
              <Feather name="globe" size={22} color="#818CF8" />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureTitle, { color: colors.fg }]}>
                Speaks Your Language
              </Text>
              <Text style={[styles.featureDesc, { color: colors.fgMuted }]}>
                Switch effortlessly between Hinglish, English, and Hindi directly on the popup.
              </Text>
            </View>
          </View>

          <View style={[styles.featureCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.featureIconBox, { backgroundColor: 'rgba(16, 185, 129, 0.15)' }]}>
              <Feather name="shield" size={22} color="#34D399" />
            </View>
            <View style={styles.featureTextCol}>
              <Text style={[styles.featureTitle, { color: colors.fg }]}>
                Private by Default
              </Text>
              <Text style={[styles.featureDesc, { color: colors.fgMuted }]}>
                Never pops up on your lock screen. Option to mask exact financial figures for extra privacy.
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Bottom Action Bar */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.canvas,
            paddingBottom: insets.bottom + spacing[4],
            borderTopColor: colors.border,
          },
        ]}
      >
        <Pressable
          onPress={handleEnable}
          style={({ pressed }) => [
            styles.primaryButton,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Feather name="check-circle" size={18} color="#0A110D" style={{ marginRight: 8 }} />
          <Text style={styles.primaryButtonText}>
            {hasPermission ? 'Zeno Moments Enabled' : 'Enable Zeno Moments'}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleDismiss}
          style={({ pressed }) => [
            styles.secondaryButton,
            { opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Text style={[styles.secondaryButtonText, { color: colors.fgMuted }]}>
            Maybe Later
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
  },
  content: {
    paddingHorizontal: spacing[6],
  },
  heroContainer: {
    alignItems: 'center',
    marginTop: spacing[4],
    marginBottom: spacing[8],
  },
  heroMascot: {
    width: 140,
    height: 140,
    marginBottom: spacing[2],
  },
  badgePill: {
    backgroundColor: '#1D3326',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(61, 220, 151, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginBottom: spacing[4],
  },
  badgeText: {
    color: '#3DDC97',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
    paddingHorizontal: spacing[2],
  },
  featuresList: {
    gap: spacing[4],
  },
  featureCard: {
    flexDirection: 'row',
    borderRadius: radius.lg,
    padding: spacing[4],
    alignItems: 'center',
  },
  featureIconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing[4],
  },
  featureTextCol: {
    flex: 1,
  },
  featureTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  featureDesc: {
    fontSize: 13,
    lineHeight: 18,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingTop: spacing[4],
    paddingHorizontal: spacing[6],
    borderTopWidth: 1,
  },
  primaryButton: {
    backgroundColor: '#3DDC97',
    height: 52,
    borderRadius: radius.lg,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing[1],
  },
  primaryButtonText: {
    color: '#0A110D',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
