import React, { useState, useEffect } from "react";
import {
  View,
  ScrollView,
  ActivityIndicator,
  useColorScheme,
  KeyboardAvoidingView,
  Platform,
  Keyboard,
  BackHandler,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useFonts } from "expo-font";
import { ChevronLeft, Moon, Sun, Check } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  Theme,
  light,
  night,
  fonts,
  T,
  Tap,
  Button,
  Buddy,
  Reveal,
  VoiceToggle,
  Enter,
  center,
  row,
  absolute,
  web,
} from "./src/ui";
import { FeedbackProvider, useVoice } from "./src/Feedback";
import Tracker, {
  calendarTheme,
  overviewTheme,
} from "./src/subscriptions/Tracker";
import type { Page } from "./src/subscriptions/data";
import { Moments } from "./src/moments/Moments";
import { Chat } from "./src/chat/Chat";
import { Frame, useFrame } from "./src/Frame";
import Welcome from "./src/Welcome";
import {
  Choices,
  Timeline,
  Identity,
  Budget,
  Mood,
  Sticker,
} from "./src/Choices";
import {
  Profile,
  Patch,
  blank,
  save,
  load,
  simulate,
  validAmount,
} from "./src/model";
import { currencies } from "./src/data";
import { Meter, Sheet, LinkButton } from "./src/Widgets";
import { Preview } from "./src/Preview";
import { Setup, Permission, Privacy } from "./src/Setup";
import { Launch, Home, Summary, Add } from "./src/Finish";
function headings(p: Profile) {
  const name = p.name.trim() ? ", " + p.name.trim() : "";
  return [
    ["", ""],
    [
      "What's your biggest money goal?",
      "Choose what matters most to you right now.",
    ],
    [
      "What's getting\nin the way?",
      "Everyone's money habits are different. What sounds most like you?",
    ],
    [
      "When would you like to see progress?",
      "There's no pressure. We'll help you get started at your own pace.",
    ],
    ["What should Zeno\ncall you?", "Let's make this feel personal."],
    [
      "Let's set your\nstarting point.",
      "A few basics will help Zeno make your money easier to understand.",
    ],
    ["Here's how Zeno can help you" + name + ".", ""],
    [
      "Your money.\nYour privacy.",
      "Your financial records stay on your device by default, so you stay in control.",
    ],
    [
      "Let's get Zeno ready.",
      "Set up the features that help Zeno work for you.",
    ],
    ["You're all set" + name + "!", "Your personal finance space is ready."],
  ][p.step];
}
function Flow({ initial }: { initial: Profile }) {
  const [p, set] = useState(initial);
  return (
    <FeedbackProvider
      muted={!!p.muted}
      onChange={(muted) => set((old) => ({ ...old, muted }))}
    >
      <Onboarding p={p} set={set} />
    </FeedbackProvider>
  );
}
function Onboarding({
  p,
  set,
}: {
  p: Profile;
  set: React.Dispatch<React.SetStateAction<Profile>>;
}) {
  const f = useFrame(),
    scheme = useColorScheme(),
    t = (p.dark ?? scheme === "dark") ? night : light;
  const [direction, dir] = useState(1),
    [sheet, open] = useState(""),
    [busy, working] = useState(false),
    [error, fail] = useState(false);
  const step = p.step,
    small = f.h < 760,
    compact = f.h < 685;
  const patch: Patch = (values) => set((old) => ({ ...old, ...values }));
  const { say, quiet } = useVoice();
  const [chat, showChat] = useState(
    () =>
      web &&
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("chat") === "1",
  );
  const [moments, showMoments] = useState(() => {
    if (!web || typeof window === "undefined") return "";
    const mode = new URLSearchParams(window.location.search).get("moments");
    return mode === "1" || mode === "settings" ? mode : "";
  });
  const [subscriptions, showSubscriptions] = useState<Page | "">(() => {
    if (!web || typeof window === "undefined") return "";
    const s = new URLSearchParams(window.location.search).get("subscriptions");
    return s === "calendar" || s === "overview" ? s : "";
  });
  function navigateSubscriptions(page: Page | "") {
    Keyboard.dismiss();
    quiet();
    open("");
    showSubscriptions(page);
    if (web) {
      const url = new URL(window.location.href);
      if (page) url.searchParams.set("subscriptions", page);
      else url.searchParams.delete("subscriptions");
      window.history.replaceState(null, "", url);
    }
  }
  function navigateMoments(mode: string) {
    Keyboard.dismiss();
    quiet();
    open("");
    showMoments(mode);
    if (web) {
      const url = new URL(window.location.href);
      if (mode) url.searchParams.set("moments", mode);
      else url.searchParams.delete("moments");
      window.history.replaceState(null, "", url);
    }
  }
  function navigateChat(value: boolean) {
    Keyboard.dismiss();
    if (value) say("chat");
    else quiet();
    open("");
    showChat(value);
    if (web) {
      const url = new URL(window.location.href);
      if (value) url.searchParams.set("chat", "1");
      else {
        url.searchParams.delete("chat");
        url.searchParams.delete("card");
      }
      window.history.replaceState(null, "", url);
    }
  }
  const go = (s: number, values: Partial<Profile> = {}) => {
    Keyboard.dismiss();
    if (s <= step) quiet();
    else if (s === 1) say("go");
    else if (s === 3) say("pace");
    else if (s === 5) say(p.name.trim() ? "name" : "budget");
    else if (s === 9) say("ready");
    else if (s === 10) say("yay");
    open("");
    dir(s < step ? -1 : 1);
    patch({ ...values, step: s });
  };
  const close = () => {
    if (!busy) open("");
  };
  const back = () => {
    if (subscriptions) return false;
    // Let the active moment handle its own navigation.
    if (moments && !sheet) return false;
    if (moments && sheet) {
      close();
      return true;
    }
    if (chat) return false;
    if (busy) return true;
    if (sheet) {
      close();
      return true;
    }
    if (step === 10) return true;
    if (step > 0 && step < 10) {
      go(step - 1);
      return true;
    }
    return false;
  };
  useEffect(() => {
    const handler = BackHandler.addEventListener("hardwareBackPress", back);
    return () => handler.remove();
  });
  useEffect(() => {
    if (!web) return;
    function onKey(e: KeyboardEvent) {
      if ((!chat || moments) && e.key === "Escape") back();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  useEffect(() => {
    if (step === 10) return;
    let active = true;
    save(p)
      .then(() => {
        if (active) fail(false);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [p]);
  const toggle = () => {
    if (step !== 10) patch({ dark: !t.dark });
  };
  const skip = () => {
    if (step === 2) go(3, { challenge: -1 });
    if (step === 4) go(5, { name: "" });
    if (step === 5) go(6, { budget: "" });
    if (step === 8)
      go(9, {
        features: p.features.map((v) =>
          v.state === "Ready" ? v : { methods: [], state: "Skipped" },
        ),
      });
  };
  const next = () =>
    go(
      step + 1,
      step === 4
        ? { name: p.name.trim() }
        : step === 5
          ? { budget: p.budget ? String(+p.budget) : "" }
          : {},
    );
  const disabled =
    step === 1
      ? p.goal < 0
      : step === 2
        ? p.challenge < 0
        : step === 3
          ? p.time < 0
          : step === 4
            ? !p.name.trim()
            : step === 5
              ? !!p.budget && !validAmount(p.budget)
              : false;
  const ask = (i: number) => open("perm" + i);
  const [title, desc] = headings(p) ?? ["", ""];
  const align = step === 1 || step === 3 || step === 9 ? "center" : "left";
  const hero = step === 1 || step === 9;
  const icon = step === 9 ? 5 : p.goal < 0 ? 8 : p.goal;
  const active = step === 1 ? p.goal >= 0 : p.challenge >= 0;
  const screen = () => {
    if (chat)
      return (
        <Chat
          paused={!!moments || !!subscriptions}
          subscriptions={() => navigateSubscriptions("overview")}
          moments={() => navigateMoments("settings")}
          name={p.name}
          exit={() => navigateChat(false)}
        />
      );
    if (step === 0)
      return (
        <Welcome
          {...f}
          ai={() => navigateChat(true)}
          onStart={() => go(1)}
          signIn={() => open("signin")}
        />
      );
    if (step === 10) return <Launch p={p} finish={set} />;
    if (step === 11)
      return (
        <Home
          subscriptions={() => navigateSubscriptions("overview")}
          moments={() => navigateMoments("settings")}
          {...{ p, open, toggle }}
          ai={() => navigateChat(true)}
        />
      );
    return (
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1, paddingTop: f.top }}
      >
        <LinearGradient
          pointerEvents="none"
          colors={
            t.dark
              ? ["#14332f", t.bg]
              : [
                  step === 2
                    ? "#d6f4e9"
                    : step === 3
                      ? "#def4ff"
                      : step === 4
                        ? "#fff1d6"
                        : "#d9f9ee",
                  t.bg,
                ]
          }
          style={[absolute, { height: step === 2 ? "100%" : "53%" }]}
        />
        <View style={[row, { paddingHorizontal: 14, gap: 7, height: 46 }]}>
          <Tap
            label="Back"
            onPress={back}
            style={[
              center,
              {
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: t.dark ? "#ffffff13" : "#ffffff95",
              },
            ]}
          >
            <ChevronLeft color={t.ink} />
          </Tap>
          <View style={{ flex: 1 }}>
            <Meter
              height={6}
              initial={Math.min(1, (step - direction) / 9)}
              fraction={step / 9}
            />
          </View>
          <VoiceToggle />
          <Tap
            label="Switch theme"
            style={[center, { width: 44, height: 44 }]}
            onPress={toggle}
          >
            {t.dark ? (
              <Sun size={20} color={t.ink} />
            ) : (
              <Moon size={20} color={t.ink} />
            )}
          </Tap>
        </View>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{
            paddingHorizontal: f.w < 360 ? 17 : 21,
            paddingTop: hero ? 1 : 13,
            paddingBottom: 18,
            gap: step === 1 || step === 5 ? 15 : 22,
          }}
        >
          <View style={{ gap: step === 1 ? 5 : 10 }}>
            {hero && (
              <Mood
                size={step === 9 ? 115 : compact ? 64 : small ? 76 : 95}
                pose={step === 9 ? 3 : active ? [4, 1, 6, 5, 3][p.goal] : 2}
                icon={icon}
              />
            )}
            <View style={[row, { gap: 6 }]}>
              <Reveal
                weight="Black"
                align={align}
                size={small ? 27 : step === 1 ? 29 : 31}
                style={{ flex: 1 }}
              >
                {title}
              </Reveal>
              {(step === 6 || step === 7 || step === 8) && (
                <View>
                  <Buddy size={77} pose={step === 6 ? 4 : step === 7 ? 5 : 0} />
                  <View
                    pointerEvents="none"
                    style={{ position: "absolute", bottom: 0, right: 1 }}
                  >
                    <Sticker
                      i={step === 6 ? p.goal : step === 7 ? 6 : 7}
                      size={34}
                    />
                  </View>
                </View>
              )}
            </View>
            {step === 2 ? (
              <View
                style={[
                  row,
                  { alignItems: "flex-start", gap: 7, marginTop: 3 },
                ]}
              >
                <Buddy size={69} pose={active ? 5 : 2} />
                <View
                  style={{
                    flex: 1,
                    padding: 14,
                    backgroundColor: t.button,
                    borderRadius: 22,
                    borderTopLeftRadius: 4,
                  }}
                >
                  <Reveal delay={270} pace={28} size={15} color={t.buttonText}>
                    {desc}
                  </Reveal>
                </View>
              </View>
            ) : (
              !!desc && (
                <Reveal
                  delay={275}
                  pace={30}
                  align={align}
                  color={t.muted}
                  size={step === 1 ? 14 : 16}
                >
                  {desc}
                </Reveal>
              )
            )}
          </View>
          {(step === 1 || step === 2) && <Choices p={p} patch={patch} />}
          {step >= 3 && (
            <Enter delay={395}>
              {step === 3 && <Timeline p={p} patch={patch} />}
              {step === 4 && <Identity {...{ p, patch, next }} />}
              {step === 5 && (
                <Budget p={p} patch={patch} open={() => open("currency")} />
              )}
              {step === 6 && <Preview p={p} />}
              {step === 7 && <Privacy />}
              {step === 8 && (
                <Setup p={p} open={ask} preview={() => navigateMoments("1")} />
              )}
              {step === 9 && <Summary p={p} />}
            </Enter>
          )}
        </ScrollView>
        <View
          style={{
            paddingHorizontal: 22,
            paddingTop: 10,
            paddingBottom: f.bottom + 5,
            backgroundColor: t.bg,
          }}
        >
          <Button
            title={
              step === 7
                ? "Continue to setup"
                : step === 9
                  ? "Launch Zeno"
                  : "Continue"
            }
            disabled={disabled}
            arrow={step === 9}
            onPress={next}
          />
          {[2, 4, 5, 8].includes(step) && (
            <LinkButton
              label={step === 8 ? "Set up later" : "Skip for now"}
              action={skip}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    );
  };
  const replay = () => {
    if (subscriptions) navigateSubscriptions("");
    if (moments) navigateMoments("");
    if (chat) navigateChat(false);
    if (step !== 10 && !busy) go(0, { complete: false });
  };
  return (
    <Theme.Provider
      value={
        subscriptions
          ? subscriptions === "overview"
            ? overviewTheme
            : calendarTheme
          : t
      }
    >
      <Frame
        tracker={subscriptions}
        toggle={
          subscriptions
            ? () =>
                navigateSubscriptions(
                  subscriptions === "overview" ? "calendar" : "overview",
                )
            : toggle
        }
        reset={subscriptions ? () => navigateSubscriptions("") : replay}
        chat={chat || !!moments || !!subscriptions}
      >
        <Enter
          key={chat ? "chat" : step}
          direction={chat ? 0 : direction}
          style={{ flex: 1 }}
        >
          <View
            style={{ flex: 1 }}
            {...(web && (sheet || moments || subscriptions)
              ? { inert: true }
              : {})}
            aria-hidden={!!sheet || !!moments || !!subscriptions}
            importantForAccessibility={
              sheet || moments || subscriptions ? "no-hide-descendants" : "auto"
            }
          >
            {screen()}
          </View>
        </Enter>
        {!!subscriptions && (
          <View style={absolute}>
            <Tracker page={subscriptions} onPage={navigateSubscriptions} />
          </View>
        )}
        {!!moments && !subscriptions && (
          <View
            style={absolute}
            {...(web && sheet ? { inert: true } : {})}
            aria-hidden={!!sheet}
            importantForAccessibility={sheet ? "no-hide-descendants" : "auto"}
          >
            <Moments
              p={p}
              patch={patch}
              preview={moments === "1"}
              exit={() => navigateMoments("")}
              blocked={!!sheet}
              setup={() => open("perm2")}
            />
          </View>
        )}
        {error && (
          <View
            style={{
              position: "absolute",
              top: f.top,
              alignSelf: "center",
              backgroundColor: t.card,
              borderRadius: 16,
              padding: 10,
            }}
          >
            <Tap onPress={() => patch({})}>
              <T color={t.danger}>Couldn't save locally. Tap to retry.</T>
            </Tap>
          </View>
        )}
        {sheet === "signin" && (
          <Sheet title="Sign in to Zeno" close={close}>
            <View style={center}>
              <Buddy pose={0} size={110} />
            </View>
            <T align="center" color={t.muted}>
              Simulated sign-in. Open Alex’s demo wallet without entering any
              real credentials.
            </T>
            {busy ? (
              <ActivityIndicator color={t.green} />
            ) : (
              <Button
                title="Try demo account"
                onPress={async () => {
                  working(true);
                  const profile = await simulate.signIn();
                  working(false);
                  go(10, {
                    ...profile,
                    muted: p.muted,
                    dark: p.dark,
                    expenses: p.expenses,
                  });
                }}
              />
            )}
            {p.goal >= 0 && p.time >= 0 && (
              <LinkButton label="Use saved preferences" action={() => go(10)} />
            )}
            <LinkButton label="Cancel" action={close} />
          </Sheet>
        )}
        {sheet === "currency" && (
          <Sheet title="Preferred currency" close={close}>
            {currencies.map(([code, name, symbol], i) => (
              <Tap
                label={code}
                selected={p.currency === i}
                key={code}
                style={[row, { height: 48, gap: 10 }]}
                onPress={() => {
                  patch({ currency: i });
                  close();
                }}
              >
                <T size={15} weight="Bold" style={{ flex: 1 }}>
                  {code} — {name} ({symbol.trim()})
                </T>
                {i === p.currency && <Check color={t.green} size={21} />}
              </Tap>
            ))}
          </Sheet>
        )}
        {sheet.startsWith("perm") && (
          <Permission
            index={Number(sheet.slice(4))}
            p={p}
            patch={patch}
            close={() => open(!moments && step === 11 ? "manage" : "")}
          />
        )}
        {sheet === "add" && <Add {...{ p, patch, close }} />}
        {sheet.startsWith("delete") && (
          <Sheet title="Delete this expense?" close={close}>
            <T color={t.muted}>
              This removes it from your demo wallet and updates your total.
            </T>
            <Button
              title="Delete"
              onPress={() => {
                patch({
                  expenses: p.expenses.filter((e) => e.id !== +sheet.slice(6)),
                });
                close();
              }}
            />
            <LinkButton label="Cancel" action={close} />
          </Sheet>
        )}
        {sheet === "manage" && (
          <Sheet title="Manage features" close={close}>
            <Setup p={p} open={ask} preview={() => navigateMoments("1")} />
          </Sheet>
        )}
        {sheet === "settings" && (
          <Sheet title="Your preferences" close={close}>
            <Summary p={p} />
            <Button title="Manage features" onPress={() => open("manage")} />
            <LinkButton label="Review onboarding" action={replay} />
            {__DEV__ && (
              <LinkButton
                label="Reset onboarding (development)"
                action={() => {
                  set({ ...blank, expenses: p.expenses });
                  close();
                }}
              />
            )}
          </Sheet>
        )}
      </Frame>
    </Theme.Provider>
  );
}
export default function App() {
  const [ready, fontError] = useFonts(fonts),
    [initial, start] = useState<Profile | null>(null),
    [error, fail] = useState(false);
  const read = () => {
    fail(false);
    load()
      .then(start)
      .catch(() => fail(true));
  };
  useEffect(read, []);
  return (
    <SafeAreaProvider>
      {(ready || fontError) && initial ? (
        <Flow initial={initial} />
      ) : (
        <View style={[center, { flex: 1, backgroundColor: light.bg }]}>
          {error ? (
            <>
              <T>Couldn't load your local preferences.</T>
              <LinkButton label="Retry" action={read} />
            </>
          ) : (
            <ActivityIndicator color={light.green} />
          )}
        </View>
      )}
    </SafeAreaProvider>
  );
}
