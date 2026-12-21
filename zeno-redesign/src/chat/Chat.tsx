import React, { useEffect, useRef, useState } from "react";
import {
  View,
  ScrollView,
  TextInput,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from "react-native";
import {
  AlignLeft,
  CalendarDays,
  Sparkles,
  X,
  Mic,
  Plus,
  AtSign,
  ArrowUp,
  LayoutGrid,
  ReceiptText,
  ChartPie,
  Users,
  Square,
  Mail,
  MessageSquarePlus,
  Wallet,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { useReducedMotion } from "react-native-reanimated";
import { Library } from "./insights/Library";
import { isInsight } from "./insights/inventory";
import { Character } from "../Character";
import { useFrame } from "../Frame";
import { useVoice, feel } from "../Feedback";
import { T, Tap, Buddy, Enter, Reveal, center, row, useT, web } from "../ui";
import { Sheet, Field } from "../Widgets";
import { Reply } from "./Cards";
import {
  examples,
  accounts,
  categories,
  Turn,
  Kind,
  classify,
  usd,
} from "./demo";
import {
  ChatTheme,
  ChatRow,
  IconButton,
  Atmosphere,
  glaze,
  SoundBar,
} from "./Design";
import { validAmount } from "../model";
type Panel = "menu" | "plus" | "mention" | "library" | "expense" | "";
const quick = [
  ["Log expense", ReceiptText, "expense"],
  ["Explore cards", LayoutGrid, "library"],
  ["My spending", ChartPie, "spending"],
  ["Owed to me", Users, "owed"],
] as const;
type Ask = (kind: Kind, text?: string, voice?: boolean) => void;
function Intro({
  name,
  listening,
  open,
  ask,
}: {
  name: string;
  listening: boolean;
  open: (p: Panel) => void;
  ask: Ask;
}) {
  const { w, h } = useFrame(),
    t = useT(),
    compact = h < 690;
  const size = Math.min(29, w * 0.069);
  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 10,
        minHeight: compact ? 265 : 345,
      }}
    >
      <View style={{ marginBottom: compact ? 10 : 26 }}>
        <Buddy
          size={listening ? (compact ? 76 : 98) : compact ? 64 : 86}
          pose={listening ? 9 : 8}
        />
      </View>
      <Reveal
        size={size}
        align="center"
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ maxWidth: w - 38, letterSpacing: -1.1 }}
        color={t.dark ? "#c4b7c4" : "#948c92"}
      >
        {"Hi, " + name + "."}
      </Reveal>
      <Reveal
        size={size}
        align="center"
        delay={130}
        style={{
          letterSpacing: -1.05,
          marginBottom: compact ? 15 : 23,
          marginTop: 3,
        }}
      >
        What are we logging today?
      </Reveal>
      <View style={{ gap: 8 }}>
        {[0, 1].map((r) => (
          <View key={r} style={[row, { gap: 8 }]}>
            {quick.slice(r * 2, r * 2 + 2).map(([label, Icon, k], idx) => (
              <Enter key={k} delay={240 + r * 90 + idx * 50}>
                <Tap
                  label={label}
                  onPress={() =>
                    k === "expense" || k === "library" ? open(k) : ask(k)
                  }
                  style={[
                    row,
                    center,
                    glaze(t.dark),
                    {
                      borderRadius: 24,
                      width: Math.min(w * 0.37, 144),
                      height: compact ? 40 : 43,
                      gap: 7,
                    },
                  ]}
                >
                  <Icon color={t.ink} size={16} strokeWidth={1.75} />
                  <T size={w < 355 ? 13 : 14.5}>{label}</T>
                </Tap>
              </Enter>
            ))}
          </View>
        ))}
      </View>
      <Enter delay={480}>
        <Tap
          label="Mention account or category"
          onPress={() => open("mention")}
          style={[
            row,
            center,
            { gap: 8, marginTop: compact ? 6 : 11, height: 42 },
          ]}
        >
          <View
            style={[
              center,
              glaze(t.dark),
              { width: 24, height: 24, borderRadius: 14 },
            ]}
          >
            <AtSign size={14} color={t.ink} />
          </View>
          <T color={t.muted} size={13}>
            to mention an account or category
          </T>
        </Tap>
      </Enter>
    </View>
  );
}
function LogForm({ ask }: { ask: Ask }) {
  const [amount, set] = useState("32"),
    [note, describe] = useState("Lunch"),
    [account, select] = useState("Nequi"),
    t = useT();
  return (
    <>
      <Field
        title="Amount · USD"
        value={amount}
        onChangeText={set}
        selectTextOnFocus
        keyboardType="decimal-pad"
        error={
          !validAmount(amount) || Number(amount) >= 1e8
            ? "Enter a valid sample amount."
            : ""
        }
      />
      <Field
        title="Description"
        value={note}
        onChangeText={describe}
        maxLength={50}
      />
      <T weight="Bold">Account</T>
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        {accounts.map((a) => (
          <Tap
            key={a}
            selected={account === a}
            onPress={() => select(a)}
            style={[
              center,
              {
                borderRadius: 20,
                paddingHorizontal: 14,
                height: 40,
                backgroundColor: a === account ? t.ink : t.soft,
              },
            ]}
          >
            <T color={a === account ? t.bg : t.ink} size={14}>
              {a}
            </T>
          </Tap>
        ))}
      </View>
      <Tap
        label="Log sample expense"
        disabled={!validAmount(amount) || Number(amount) >= 1e8 || !note.trim()}
        onPress={() =>
          ask(
            "expense",
            "Spent " +
              usd(+amount) +
              " on " +
              note.trim().toLowerCase() +
              " with " +
              account,
          )
        }
        style={[
          center,
          {
            height: 50,
            borderRadius: 25,
            backgroundColor:
              !validAmount(amount) || Number(amount) >= 1e8 || !note.trim()
                ? t.muted
                : t.ink,
          },
        ]}
      >
        <T weight="Bold" color={t.bg}>
          Log sample expense
        </T>
      </Tap>
    </>
  );
}
type ChatProps = {
  name: string;
  exit: () => void;
  moments: () => void;
  subscriptions: () => void;
  paused: boolean;
};
export function Chat({
  name,
  exit,
  moments,
  paused,
  subscriptions,
}: ChatProps) {
  return (
    <ChatTheme>
      <Conversation
        name={name || "Laura"}
        exit={exit}
        moments={moments}
        subscriptions={subscriptions}
        paused={paused}
      />
    </ChatTheme>
  );
}
function Conversation({
  name,
  exit,
  moments,
  paused,
  subscriptions,
}: ChatProps) {
  const f = useFrame(),
    t = useT(),
    { say, quiet, toggle, muted } = useVoice();
  const [turns, set] = useState<Turn[]>([]),
    [panel, panelTo] = useState<Panel>(""),
    [text, type] = useState(""),
    [listening, listen] = useState(false);
  const input = useRef<TextInput>(null),
    scroll = useRef<ScrollView>(null),
    latest = useRef<View>(null),
    offsets = useRef<Record<number, number>>({}),
    uid = useRef(0);
  const reduced = useReducedMotion();
  const last = turns[turns.length - 1],
    working = last?.status === "working",
    approval = last?.kind === "bills" && last.status === "done";
  const active = !!last,
    small = f.h < 690;
  const [kb, setKb] = useState(false);
  useEffect(() => {
    const a = Keyboard.addListener("keyboardDidShow", () => setKb(true));
    const b = Keyboard.addListener("keyboardDidHide", () => setKb(false));
    return () => {
      a.remove();
      b.remove();
    };
  }, []);
  function update(id: number, patch: Partial<Turn>) {
    set((all) => all.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }
  function stop() {
    quiet();
    listen(false);
    if (last && working) {
      type(last.text);
      set(turns.slice(0, -1));
    }
  }
  function open(p: Panel) {
    Keyboard.dismiss();
    if (listening) quiet();
    listen(false);
    panelTo(p);
  }
  function dismiss() {
    if (panel) {
      open("");
      return;
    }
    if (listening || working) {
      stop();
      return;
    }
    if (kb) {
      Keyboard.dismiss();
      return;
    }
    quiet();
    exit();
  }
  useEffect(() => {
    if (paused) return;
    const handle = BackHandler.addEventListener("hardwareBackPress", () => {
      dismiss();
      return true;
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") dismiss();
    };
    if (web) window.addEventListener("keydown", onKey);
    return () => {
      handle.remove();
      if (web) window.removeEventListener("keydown", onKey);
    };
  });
  const ask: Ask = (kind, message = examples[kind], voice = false) => {
    if (!message.trim()) return;
    const turn: Turn = {
      id: ++uid.current,
      kind,
      text: message.trim(),
      voice,
      stage: 0,
      status: "working",
    };
    set((prev) => [...prev.filter((v) => v.status !== "working"), turn]);
    type("");
    open("");
    say(kind === "bills" ? "bill" : kind === "expense" ? "saved" : "check");
  };
  useEffect(() => {
    if (!web) return;
    const k = new URLSearchParams(window.location.search).get("card");
    if (k && isInsight(k) && uid.current === 0) ask(k);
  }, []);
  function mic() {
    Keyboard.dismiss();
    listen(true);
    say("ear");
  }
  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => {
      feel("tick");
      ask("expense", examples.expense, true);
    }, 3700);
    return () => clearTimeout(timer);
  }, [listening]);
  useEffect(() => {
    if (!last || !working) return;
    const isBills = last.kind === "bills";
    const timer = setTimeout(
      () => {
        if (isBills && last.stage < 3)
          update(last.id, { stage: last.stage + 1 });
        else {
          update(last.id, { status: "done", stage: isBills ? 4 : 1 });
          feel("tick");
        }
      },
      isBills ? 415 : isInsight(last.kind) ? 810 : 1040,
    );
    return () => clearTimeout(timer);
  }, [last?.id, last?.stage, working]);
  useEffect(() => {
    if (!last) return;
    // Web layout events can arrive before the scroll content has settled.
    const timer = setTimeout(() => {
      if (web) {
        const node = latest.current as unknown as HTMLElement | null;
        // Scroll only the conversation, keeping the mascot and composer fixed.
        const viewport = scroll.current as unknown as HTMLElement | null;
        if (node && viewport)
          viewport.scroll({
            top: Math.max(0, node.offsetTop - 10),
            behavior: reduced ? "instant" : "smooth",
          });
        return;
      }
      const top = offsets.current[last.id];
      if (top !== undefined)
        scroll.current?.scrollTo({
          y: Math.max(0, top - 10),
          animated: !reduced,
        });
    }, 60);
    return () => clearTimeout(timer);
  }, [last?.id, last?.status]);
  const send = () => {
    if (text.trim()) ask(classify(text), text);
  };
  function insert(label: string) {
    type(
      (v) =>
        v.replace(/@[^@\s]*$/, "").trimEnd() +
        (text.replace(/@[^@\s]*$/, "").trim() ? " " : "") +
        "@" +
        label +
        " ",
    );
    open("");
    setTimeout(() => input.current?.focus(), 100);
  }
  const chip = listening
    ? "Listening…"
    : working
      ? "Working"
      : approval
        ? "Waiting for your OK"
        : last?.status === "declined"
          ? "Canceled"
          : last && isInsight(last.kind)
            ? "Reviewed December"
            : last?.kind === "bills"
              ? "Finished"
              : "Done";
  const menu = panel === "menu",
    mention = panel === "mention";
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{
        flex: 1,
        backgroundColor: t.dark ? "#18161b" : "#ddd9d5",
        paddingTop: f.top,
      }}
    >
      <View
        style={{
          flex: 1,
          borderTopLeftRadius: 32,
          borderTopRightRadius: 32,
          overflow: "hidden",
        }}
      >
        <Atmosphere active={working} listening={listening} />
        <View
          style={[
            row,
            {
              justifyContent: "space-between",
              minHeight: active ? 84 : small ? 57 : 74,
              paddingHorizontal: 16,
              paddingTop: active ? 6 : 0,
            },
          ]}
        >
          <IconButton
            label="Chat menu"
            icon={AlignLeft}
            onPress={() => open("menu")}
          />
          {active && (
            <Enter>
              <Tap
                label="Zeno AI details"
                onPress={() => open("menu")}
                style={[
                  center,
                  glaze(t.dark),
                  {
                    minWidth: 114,
                    marginTop: 16,
                    paddingTop: 13,
                    paddingBottom: 7,
                    paddingHorizontal: 14,
                    borderRadius: 16,
                  },
                ]}
              >
                <View
                  style={{ position: "absolute", top: -23 }}
                  pointerEvents="none"
                >
                  <Character
                    pose={listening ? 9 : working ? 2 : 8}
                    size={36}
                    reaction={0}
                    celebrate={false}
                  />
                </View>
                <T weight="Heavy" size={13}>
                  Zeno AI
                </T>
                <T size={11} accessibilityLiveRegion="polite" color={t.muted}>
                  {chip}
                </T>
              </Tap>
            </Enter>
          )}
          <IconButton
            label="Close Zeno AI"
            icon={X}
            onPress={() => {
              quiet();
              exit();
            }}
          />
        </View>
        {!active ? (
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingTop: small ? 0 : 8,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Intro name={name} listening={listening} open={open} ask={ask} />
          </ScrollView>
        ) : (
          <ScrollView
            key="conversation"
            ref={scroll}
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{
              paddingTop: 10,
              paddingHorizontal: 17,
              gap: 13,
            }}
          >
            {turns.map((turn) => (
              <View
                key={turn.id}
                ref={turn.id === last?.id ? latest : undefined}

                onLayout={(e) => {
                  offsets.current[turn.id] = e.nativeEvent.layout.y;
                }}
              >
                <Reply
                  follow={ask}
                  browse={() => open("library")}
                  turn={turn}
                  act={(ok) => {
                    update(turn.id, {
                      status: ok ? "approved" : "declined",
                      stage: ok ? 6 : 4,
                    });
                    if (ok) {
                      say("done2");
                      feel("success");
                    }
                  }}
                />
              </View>
            ))}
          </ScrollView>
        )}
        <View
          style={[
            glaze(t.dark),
            {
              marginHorizontal: 13,
              marginTop: 8,
              marginBottom: kb ? 6 : f.bottom + 6,
              paddingHorizontal: 12,
              paddingTop: 8,
              paddingBottom: 10,
              borderRadius: 27,
              backgroundColor: t.dark ? "#302a39e8" : "#ffffff99",
              boxShadow: "0 5px 22px #56335613",
            },
          ]}
        >
          <View style={[row, { gap: 6, paddingHorizontal: 2 }]}>
            {listening ? (
              <T size={17} style={{ flex: 1, paddingVertical: 8 }}>
                Listening…
              </T>
            ) : (
              <TextInput
                ref={input}
                accessibilityLabel="Ask Zeno"
                placeholder="Ask Zeno…"
                placeholderTextColor={t.muted}
                value={text}
                onChangeText={(s) => {
                  type(s);
                  if (s.endsWith("@")) open("mention");
                }}
                maxLength={320}
                returnKeyType="send"
                onSubmitEditing={() => {
                  if (!working) send();
                }}
                style={[
                  {
                    flex: 1,
                    minHeight: 39,
                    fontFamily: "Book",
                    color: t.ink,
                    fontSize: 17,
                    paddingHorizontal: 2,
                    paddingVertical: 4,
                  },
                  web && ({ outlineStyle: "none" } as any),
                ]}
              />
            )}
            <T
              color={t.muted}
              size={11}
              style={{ letterSpacing: 0.3, paddingRight: 4 }}
            >
              {listening ? "Voice demo" : "Demo"}
            </T>
          </View>
          <View style={[row, { gap: 8, marginTop: small ? 4 : 10 }]}>
            <IconButton
              label="Add attachment"
              icon={Plus}
              onPress={() => open("plus")}
              size={40}
            />
            {!listening && (
              <IconButton
                label="Mention"
                icon={AtSign}
                onPress={() => open("mention")}
                size={40}
              />
            )}
            <View style={{ flex: 1 }} />
            {listening ? (
              <>
                <Tap
                  label="Use sample voice message"
                  onPress={() => ask("expense", examples.expense, true)}
                  style={[
                    row,
                    center,
                    glaze(t.dark),
                    { gap: 3, width: 46, height: 40, borderRadius: 23 },
                  ]}
                >
                  {[0, 1, 2, 3, 4].map((i) => (
                    <SoundBar key={i} i={i} />
                  ))}
                </Tap>
                <IconButton
                  label="Cancel listening"
                  icon={X}
                  onPress={stop}
                  size={40}
                />
              </>
            ) : (
              <>
                {!working && (
                  <IconButton
                    label="Try voice demo"
                    icon={Mic}
                    onPress={mic}
                    size={40}
                  />
                )}
                <IconButton
                  label={working ? "Stop response" : "Send message"}
                  icon={working ? Square : ArrowUp}
                  primary
                  disabled={!working && !text.trim()}
                  onPress={working ? stop : send}
                  size={40}
                />
              </>
            )}
          </View>
        </View>
      </View>
      {!!panel && (
        <Sheet
          title={
            menu
              ? "Zeno AI"
              : mention
                ? "Mention"
                : panel === "library"
                  ? "Explore cards"
                  : panel === "expense"
                    ? "Log expense"
                    : "Add to chat"
          }
          close={() => open("")}
        >
          {menu && (
            <>
              <T size={14} color={t.muted}>
                Interactive demo with sample data. No microphone, camera, inbox
                or wallet access.
              </T>
              <ChatRow
                title="New chat"
                Icon={MessageSquarePlus}
                action={() => {
                  quiet();
                  set([]);
                  type("");
                  open("");
                }}
              />
              <ChatRow
                title="Subscriptions"
                Icon={CalendarDays}
                action={() => {
                  open("");
                  subscriptions();
                }}
              />
              <ChatRow
                title="Zeno Moments"
                Icon={Sparkles}
                action={() => {
                  open("");
                  moments();
                }}
              />
              <ChatRow
                title={muted ? "Unmute Zeno" : "Mute Zeno"}
                Icon={muted ? VolumeX : Volume2}
                action={toggle}
              />
              <T color={t.muted} size={13}>
                Try a conversation
              </T>
            </>
          )}
          {(menu || panel === "plus") && (
            <>
              <ChatRow
                title="Explore cards"
                detail="28 questions about your money"
                Icon={LayoutGrid}
                action={() => open("library")}
              />
              <ChatRow
                title="Log the bills in my email"
                detail="Review a sample inbox"
                Icon={Mail}
                action={() => ask("bills")}
              />
              <ChatRow
                title="My spending"
                Icon={ChartPie}
                action={() => ask("spending")}
              />
              <ChatRow
                title="Log expense"
                Icon={ReceiptText}
                action={() => open("expense")}
              />
              <ChatRow
                title="Owed to me"
                Icon={Users}
                action={() => ask("owed")}
              />
            </>
          )}
          {mention && (
            <>
              <T color={t.muted} size={13}>
                Accounts
              </T>
              {accounts.map((a) => (
                <ChatRow
                  key={a}
                  title={a}
                  Icon={Wallet}
                  action={() => insert(a)}
                />
              ))}
              <T color={t.muted} size={13}>
                Categories
              </T>
              {categories.map((c) => (
                <ChatRow
                  key={c}
                  title={c}
                  Icon={AtSign}
                  action={() => insert(c)}
                />
              ))}
            </>
          )}
          {panel === "library" && <Library ask={ask} />}
          {panel === "expense" && <LogForm ask={ask} />}
        </Sheet>
      )}
    </KeyboardAvoidingView>
  );
}
