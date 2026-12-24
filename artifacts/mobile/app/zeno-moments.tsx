import React, { useCallback, useEffect, useState } from "react";
import { AppState, AppStateStatus, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { ZenoMomentsService, type ZenoMomentLanguage } from "@/services/zenoMoments";
import { Moments } from "@/components/redesign/moments/Moments";
import { blank, Profile, Patch } from "@/components/redesign/model";
import type { Language } from "@/components/redesign/moments/examples";

function toRedesignLanguage(lang?: ZenoMomentLanguage): Language {
  return lang === "en" ? "English" : "Hinglish";
}

function toServiceLanguage(lang?: Language): ZenoMomentLanguage {
  return lang === "English" ? "en" : "hinglish";
}

export default function ZenoMomentsScreen() {
  const [p, setP] = useState<Profile>(blank);
  const [hasPermission, setHasPermission] = useState(false);

  const loadState = useCallback(async () => {
    try {
      const [granted, settings] = await Promise.all([
        ZenoMomentsService.isOverlayPermissionGranted(),
        ZenoMomentsService.getSettings(),
      ]);
      setHasPermission(granted);
      const isReady = granted && Boolean(settings?.enabled && settings?.floatingOverlayEnabled !== false);
      setP((old) => ({
        ...old,
        momentLanguage: toRedesignLanguage(settings?.language),
        features: old.features.map((f, idx) =>
          idx === 2
            ? { ...f, state: isReady ? "Ready" : granted ? "Not configured" : "Permission needed" }
            : f,
        ),
      }));
    } catch {
      // Non-fatal
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadState();
    }, [loadState]),
  );

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState: AppStateStatus) => {
      if (nextState === "active") {
        void loadState();
      }
    });
    return () => sub.remove();
  }, [loadState]);

  const patch: Patch = useCallback((values) => {
    setP((old) => ({ ...old, ...values }));
    if (values.momentLanguage) {
      void ZenoMomentsService.updateSettings({
        language: toServiceLanguage(values.momentLanguage),
      });
    }
  }, []);

  const handleSetup = useCallback(async () => {
    if (!hasPermission) {
      router.push("/zeno-moments-permission");
      return;
    }
    const settings = await ZenoMomentsService.getSettings();
    const nextEnabled = !(settings?.enabled && settings?.floatingOverlayEnabled !== false);
    await ZenoMomentsService.updateSettings({
      enabled: nextEnabled,
      floatingOverlayEnabled: nextEnabled,
    });
    await loadState();
  }, [hasPermission, loadState]);

  return (
    <View style={{ flex: 1 }}>
      <Moments
        p={p}
        patch={patch}
        exit={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
        setup={() => void handleSetup()}
        blocked={false}
        preview={false}
      />
    </View>
  );
}
