import React, { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useColors } from "@/hooks/useColors";
import { FeedbackProvider } from "./Feedback";
import { light, night, Theme } from "./ui";

const VOICE_MUTED_KEY = "@zeno/voice_muted";

export function RedesignProvider({ children }: { children: React.ReactNode }) {
  const colors = useColors();
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(VOICE_MUTED_KEY)
      .then((val) => {
        if (active && val === "true") setMuted(true);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleMuteChange = useCallback((next: boolean) => {
    setMuted(next);
    AsyncStorage.setItem(VOICE_MUTED_KEY, next ? "true" : "false").catch(() => {});
  }, []);

  return (
    <Theme.Provider value={colors.isDark ? night : light}>
      <FeedbackProvider muted={muted} onChange={handleMuteChange}>
        {children}
      </FeedbackProvider>
    </Theme.Provider>
  );
}
