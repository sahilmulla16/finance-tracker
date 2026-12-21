import { useCallback, useMemo, useRef, useState, type SetStateAction } from "react";
import { NativeModules, Platform } from "react-native";
import LegacyStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { FinancialCommandCoordinator, type FinancialBridge } from "./commandCoordinator";

export function useFinancialCommands() {
  const coordinator = useRef<FinancialCommandCoordinator | null>(null);
  if (!coordinator.current) {
    const bridge = NativeModules.ZenoFinancialRepository as FinancialBridge | undefined;
    // Expo Go cannot load custom native modules and uses its own app sandbox.
    // Installed Zeno builds still require the matching bridge, even while cutover is disabled.
    if (Platform.OS === "android" && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient && (!bridge || bridge.version !== 1)) {
      throw new Error("This version requires the Zeno financial repository native build. Install the matching Android build.");
    }
    coordinator.current = new FinancialCommandCoordinator(bridge, () => Crypto.randomUUID());
  }
  const commands = coordinator.current;
  const storage = useMemo(() => ({
    getItem: (key: string) => commands.enabled ? commands.getItem(key) : LegacyStorage.getItem(key),
    setItem: (key: string, value: string) => commands.enabled ? commands.setItem(key, value) : LegacyStorage.setItem(key, value),
    removeItem: (key: string) => commands.enabled ? commands.removeItem(key) : LegacyStorage.removeItem(key),
    multiSet: async (values: readonly (readonly [string, string])[]) => {
      if (!commands.enabled) { await LegacyStorage.multiSet(values); return; }
      for (const [key, value] of values) await commands.setItem(key, value);
    },
    multiRemove: async (keys: readonly string[]) => {
      if (!commands.enabled) { await LegacyStorage.multiRemove(keys); return; }
      for (const key of keys) await commands.removeItem(key);
    },
    multiGet: async (keys: readonly string[]) => {
      if (!commands.enabled) return LegacyStorage.multiGet(keys);
      return Promise.all(keys.map(async key => [key, await commands.getItem(key)] as [string, string | null]));
    },
  }), [commands]);
  return { commands, storage };
}

/** Evaluate domain reducers in the command draft, never in a React updater. */
export function useCommandState<T>(commands: FinancialCommandCoordinator, initial: T | (() => T)) {
  const [value, publish] = useState(initial);
  const current = useRef(value);
  current.current = value;
  const key = useRef({});
  const setValue = useCallback((update: SetStateAction<T>) => {
    commands.state(key.current, current.current, update, next => {
      current.current = next;
      publish(next);
    });
  }, [commands]);
  return [value, setValue] as const;
}
