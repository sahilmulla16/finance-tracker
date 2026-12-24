import React, { useEffect } from "react";
import {
  View,
  TextInput,
  TextInputProps,
  Pressable,
  ScrollView,
  KeyboardAvoidingView,
  Modal,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  Easing,
} from "react-native-reanimated";
import { T, Tap, Enter, useT, absolute, row, center } from "./ui";
import { useFrame } from "./Frame";
export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const t = useT(),
    f = useFrame(),
    insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, f.bottom, 16);
  const topPad = Math.max(insets.top, f.top, 24);
  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <KeyboardAvoidingView
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(0, 0, 0, 0.68)",
        }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          accessibilityLabel="Dismiss"
          onPress={close}
          style={absolute}
        />
        <Enter
          style={{
            maxHeight: Math.max(260, f.h - topPad - 12),
            backgroundColor: t.bg,
            borderTopRightRadius: 30,
            borderTopLeftRadius: 30,
            borderTopWidth: 1,
            borderColor: t.dark ? "rgba(255,255,255,0.12)" : t.line,
            paddingTop: 10,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              width: 38,
              height: 4,
              borderRadius: 2,
              backgroundColor: t.dark
                ? "rgba(255,255,255,0.22)"
                : "rgba(0,0,0,0.15)",
              marginBottom: 10,
            }}
          />
          <View style={[row, { paddingHorizontal: 22, gap: 8 }]}>
            <T weight="Heavy" size={22} style={{ flex: 1 }}>
              {title}
            </T>
            <Tap
              style={[
                center,
                {
                  width: 40,
                  height: 40,
                  backgroundColor: t.soft,
                  borderRadius: 20,
                },
              ]}
              label="Close"
              onPress={close}
            >
              <X size={19} color={t.ink} />
            </Tap>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 22,
              gap: 14,
              paddingTop: 16,
              paddingBottom: bottomPad + 12,
            }}
          >
            {children}
          </ScrollView>
        </Enter>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Field({
  title,
  error,
  ...props
}: { title: string; error?: string } & TextInputProps) {
  const t = useT(),
    [focus, set] = React.useState(false);
  return (
    <View style={{ gap: 8 }}>
      <T size={15} weight="Bold">
        {title}
      </T>
      <TextInput
        accessibilityLabel={title}
        onFocus={() => set(true)}
        onBlur={() => set(false)}
        placeholderTextColor={t.muted}
        selectionColor={t.green}
        style={[
          {
            borderWidth: 1.6,
            borderRadius: 18,
            paddingHorizontal: 17,
            height: 60,
            fontFamily: "Bold",
            fontSize: 18,
            backgroundColor: t.card,
            borderColor: error ? t.danger : focus ? t.green : t.line,
            color: t.ink,
          },
          Platform.OS === "web" && ({ outlineStyle: "none" } as any),
        ]}
        {...props}
      />
      {!!error && (
        <T size={14} color={t.danger} accessibilityLiveRegion="polite">
          {error}
        </T>
      )}
    </View>
  );
}
export function Meter({
  fraction,
  height = 8,
  color,
  initial = 0,
}: {
  fraction: number;
  height?: number;
  color?: string;
  initial?: number;
}) {
  const t = useT(),
    v = useSharedValue(initial);
  useEffect(() => {
    v.set(
      withTiming(Math.min(1, Math.max(0, fraction)), {
        duration: 450,
        easing: Easing.out(Easing.cubic),
      }),
    );
  }, [fraction]);
  const style = useAnimatedStyle(() => ({
    width: (v.get() * 100 + "%") as `${number}%`,
  }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{
        min: 0,
        max: 100,
        now: Math.min(100, Math.round(100 * fraction)),
      }}
      style={{
        height,
        borderRadius: height,
        backgroundColor: t.line,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={[
          style,
          { height, borderRadius: height, backgroundColor: color || t.green },
        ]}
      />
    </View>
  );
}
export function Pair({ label, value }: { label: string; value: string }) {
  const t = useT();
  return (
    <View style={[row, { gap: 10, justifyContent: "space-between" }]}>
      <T size={14} color={t.muted} style={{ flexShrink: 1 }}>
        {label}
      </T>
      <T align="right" size={14} weight="Heavy" style={{ maxWidth: "67%" }}>
        {value}
      </T>
    </View>
  );
}
export function LinkButton({
  label,
  action,
}: {
  label: string;
  action: () => void;
}) {
  const t = useT();
  return (
    <Tap label={label} onPress={action} style={[center, { minHeight: 46 }]}>
      <T size={15} weight="Bold" color={t.green}>
        {label}
      </T>
    </Tap>
  );
}
