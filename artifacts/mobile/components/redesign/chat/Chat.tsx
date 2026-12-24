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
  parseExample,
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
import { getActiveCurrencyCode, names as liveCategories } from "./insights/wallet";
import {
  loadOwedEntries,
  parseOwedInput,
  saveOwedEntries,
  type OwedEntry,
} from "./owedStore";
import {
  ContinuousVoiceSession,
  requestMicrophonePermission,
} from "@/services/voice";
type Panel = "menu" | "plus" | "mention" | "library" | "expense" | "";
const quick = [
  ["Log expense", ReceiptText, "expense"],
  ["Explore cards", LayoutGrid, "library"],
  ["My spending", ChartPie, "spending"],
  ["Owed to me", Users, "owed"],
] as const;
type Ask = (kind: Kind, text?: string, voice?: boolean, alreadyLogged?: boolean) => void;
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
function LogForm({
  ask,
  accountList,
  onLogExpense,
}: {
  ask: Ask;
  accountList: string[];
  onLogExpense?: (entry: {
    type?: "EXPENSE" | "INCOME";
    amount: number;
    description: string;
    category?: string;
    accountName: string;
  }) => void;
}) {
  const [txType, setTxType] = useState<"EXPENSE" | "INCOME">("EXPENSE"),
    [amount, set] = useState(""),
    [note, describe] = useState(""),
    [account, select] = useState(accountList[0] || "Cash"),
    t = useT();
  const code = getActiveCurrencyCode();
  const valid =
    validAmount(amount) && Number(amount) > 0 && Number(amount) < 1e8 && !!note.trim();
  return (
    <>
      <View style={[row, { gap: 8 }]}>
        {(["EXPENSE", "INCOME"] as const).map((kind) => (
          <View key={kind} style={{ flex: 1 }}>
            <Tap
              label={kind === "EXPENSE" ? "Expense" : "Income"}
              selected={txType === kind}
              onPress={() => setTxType(kind)}
              style={[
                center,
                {
                  borderRadius: 20,
                  height: 40,
                  backgroundColor: txType === kind ? t.ink : t.soft,
                },
              ]}
            >
              <T
                weight="Bold"
                size={14}
                color={txType === kind ? t.bg : t.ink}
              >
                {kind === "EXPENSE" ? "Expense" : "Income"}
              </T>
            </Tap>
          </View>
        ))}
      </View>
      <Field
        title={`Amount · ${code}`}
        value={amount}
        onChangeText={set}
        selectTextOnFocus
        placeholder="0"
        keyboardType="decimal-pad"
        error={
          amount.length > 0 && (!validAmount(amount) || Number(amount) >= 1e8)
            ? "Enter a valid amount."
            : ""
        }
      />
      <Field
        title="Description"
        value={note}
        onChangeText={describe}
        placeholder={txType === "INCOME" ? "e.g. Salary" : "e.g. Lunch"}
        maxLength={50}
      />
      <T weight="Bold">Account</T>
      <View style={[row, { gap: 8, flexWrap: "wrap" }]}>
        {accountList.map((a) => (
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
        label={txType === "INCOME" ? "Add income" : "Log expense"}
        disabled={!valid}
        onPress={() => {
          const cleanNote = note.trim();
          const numAmount = +amount;
          onLogExpense?.({
            type: txType,
            amount: numAmount,
            description: cleanNote,
            accountName: account,
          });
          ask(
            "expense",
            (txType === "INCOME" ? "Received " : "Spent ") +
              usd(numAmount) +
              (txType === "INCOME" ? " from " : " on ") +
              cleanNote.toLowerCase() +
              " with " +
              account,
            false,
            true,
          );
        }}
        style={[
          center,
          {
            height: 50,
            borderRadius: 25,
            backgroundColor: !valid ? t.muted : t.ink,
          },
        ]}
      >
        <T weight="Bold" color={t.bg}>
          {txType === "INCOME" ? "Add income" : "Log expense"}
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
  onVoicePress?: () => void;
  initialQuery?: string;
  accountNames?: string[];
  onLogExpense?: (entry: {
    type?: "EXPENSE" | "INCOME";
    amount: number;
    description: string;
    category?: string;
    accountName: string;
  }) => void;
  paused: boolean;
};
export function Chat({
  name,
  exit,
  moments,
  paused,
  subscriptions,
  onVoicePress,
  initialQuery,
  accountNames,
  onLogExpense,
}: ChatProps) {
  return (
    <ChatTheme>
      <Conversation
        name={name || "friend"}
        exit={exit}
        moments={moments}
        subscriptions={subscriptions}
        onVoicePress={onVoicePress}
        initialQuery={initialQuery}
        accountNames={accountNames}
        onLogExpense={onLogExpense}
        paused={paused}
      />
    </ChatTheme>
  );
}
function Conversation({
  name,
  exit,
  paused,
  onVoicePress,
  initialQuery,
  accountNames,
  onLogExpense,
}: ChatProps) {
  const accountList =
    accountNames && accountNames.length > 0 ? accountNames : accounts;
  const f = useFrame(),
    t = useT(),
    { say, quiet, toggle, muted } = useVoice();
  const [turns, set] = useState<Turn[]>([]),
    [panel, panelTo] = useState<Panel>(""),
    [text, type] = useState(""),
    [listening, listen] = useState(false),
    [liveTranscript, setLiveTranscript] = useState(""),
    [owedEntries, setOwedEntries] = useState<OwedEntry[]>([]),
    [awaitingOwed, setAwaitingOwed] = useState(false);
  const voiceSessionRef = useRef<ContinuousVoiceSession>(
    new ContinuousVoiceSession(),
  );
  const lastInitialQueryRef = useRef<string | null>(null);
  const liveTranscriptRef = useRef("");
  liveTranscriptRef.current = liveTranscript;

  useEffect(() => {
    const session = voiceSessionRef.current;
    return () => {
      void session.cancel();
    };
  }, []);

  useEffect(() => {
    let activeMount = true;
    loadOwedEntries().then((items) => {
      if (activeMount) setOwedEntries(items);
    });
    return () => {
      activeMount = false;
    };
  }, []);

  const persistOwed = (next: OwedEntry[]) => {
    setOwedEntries(next);
    void saveOwedEntries(next);
  };

  const askWhoOwes = () => {
    setAwaitingOwed(true);
    const turn: Turn = {
      id: ++uid.current,
      kind: "owed",
      text: "Add person who owes me",
      status: "done",
      stage: 1,
      owedMode: "prompt",
    };
    set((prev) => [...prev.filter((v) => v.status !== "working"), turn]);
    type("");
    open("");
    say("check");
  };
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
  const [kbHeight, setKbHeight] = useState(0);
  useEffect(() => {
    const showEvent =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvent =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const a = Keyboard.addListener(showEvent, (e) => {
      setKb(true);
      setKbHeight(e.endCoordinates?.height || 0);
      setTimeout(() => {
        scroll.current?.scrollToEnd({ animated: !reduced });
      }, 60);
    });
    const b = Keyboard.addListener(hideEvent, () => {
      setKb(false);
      setKbHeight(0);
    });
    return () => {
      a.remove();
      b.remove();
    };
  }, [reduced]);
  function update(id: number, patch: Partial<Turn>) {
    set((all) => all.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }
  function stop() {
    quiet();
    if (listening) {
      void voiceSessionRef.current.cancel();
      listen(false);
      setLiveTranscript("");
    }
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
  const ask: Ask = (
    kind,
    message = examples[kind],
    voice = false,
    alreadyLogged = false,
  ) => {
    if (!message.trim()) return;
    if (kind === "owed") {
      const isBareTrigger = message.trim() === examples.owed;
      if (isBareTrigger) {
        if (owedEntries.length === 0) {
          setAwaitingOwed(true);
          const turn: Turn = {
            id: ++uid.current,
            kind: "owed",
            text: message.trim(),
            voice,
            stage: 1,
            status: "done",
            owedMode: "prompt",
          };
          set((prev) => [...prev.filter((v) => v.status !== "working"), turn]);
          type("");
          open("");
          say("check");
          return;
        }
        setAwaitingOwed(false);
        const turn: Turn = {
          id: ++uid.current,
          kind: "owed",
          text: message.trim(),
          voice,
          stage: 1,
          status: "done",
          owedMode: "list",
          owedSnapshot: owedEntries.map((item) => ({ ...item })),
        };
        set((prev) => [...prev.filter((v) => v.status !== "working"), turn]);
        type("");
        open("");
        say("check");
        return;
      }

      const parsed = parseOwedInput(message, awaitingOwed);
      if (parsed) {
        const entry: OwedEntry = {
          id: `owed_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: parsed.name,
          amount: parsed.amount,
          note: parsed.note,
          paid: false,
          createdAt: Date.now(),
        };
        const nextOwed = [entry, ...owedEntries];
        persistOwed(nextOwed);
        setAwaitingOwed(false);
        const turn: Turn = {
          id: ++uid.current,
          kind: "owed",
          text: message.trim(),
          voice,
          stage: 1,
          status: "done",
          owedMode: "added",
          owedAdded: parsed,
          owedSnapshot: nextOwed.map((item) => ({ ...item })),
        };
        set((prev) => [...prev.filter((v) => v.status !== "working"), turn]);
        type("");
        open("");
        say("saved");
        feel("success");
        return;
      }
    }

    setAwaitingOwed(false);
    if (kind === "expense" && !alreadyLogged && onLogExpense) {
      const parsed = parseExample(message.trim(), accountList);
      if (parsed.amount > 0) {
        onLogExpense({
          type: parsed.type,
          amount: parsed.amount,
          description: parsed.merchant,
          category: parsed.category,
          accountName: parsed.account,
        });
      }
    }
    const turn: Turn = {
      id: ++uid.current,
      kind,
      text: message.trim(),
      voice,
      stage: 0,
      status: "working",
      logged: kind === "expense",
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
  const submitVoiceTranscript = (raw: string) => {
    const trimmed = raw.trim();
    listen(false);
    setLiveTranscript("");
    if (!trimmed) return;
    feel("tick");
    const owedMatch = parseOwedInput(trimmed, awaitingOwed);
    if (owedMatch) {
      ask("owed", trimmed, true);
      return;
    }
    ask(classify(trimmed), trimmed, true);
  };

  useEffect(() => {
    if (!initialQuery || !initialQuery.trim()) return;
    if (lastInitialQueryRef.current === initialQuery) return;
    lastInitialQueryRef.current = initialQuery;
    const clean = initialQuery.trim();
    const timer = setTimeout(() => {
      const owedMatch = parseOwedInput(clean, false);
      if (owedMatch) ask("owed", clean);
      else ask(classify(clean), clean);
    }, 120);
    return () => clearTimeout(timer);
  }, [initialQuery]);

  async function mic() {
    Keyboard.dismiss();
    if (onVoicePress) {
      feel("tap");
      onVoicePress();
      return;
    }
    const granted = await requestMicrophonePermission();
    if (!granted) {
      return;
    }
    setLiveTranscript("");
    listen(true);
    say("ear");
    const started = await voiceSessionRef.current.start({
      onTranscriptChange: (live) => {
        setLiveTranscript(live);
      },
      onError: () => {
        listen(false);
        setLiveTranscript("");
      },
    });
    if (!started) {
      listen(false);
      setLiveTranscript("");
    }
  }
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
    const trimmed = text.trim();
    if (!trimmed) return;
    const owedMatch = parseOwedInput(trimmed, awaitingOwed);
    if (owedMatch) {
      ask("owed", trimmed);
      return;
    }
    ask(classify(trimmed), trimmed);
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
        backgroundColor: t.dark ? "#121015" : "#f5f2ee",
        paddingBottom: Platform.OS === "android" ? kbHeight : 0,
      }}
    >
      <View
        style={{
          flex: 1,
          overflow: "hidden",
        }}
      >
        <Atmosphere active={working} listening={listening} />
        <View
          style={[
            row,
            {
              justifyContent: "space-between",
              minHeight: (active ? 84 : small ? 57 : 74) + f.top,
              paddingHorizontal: 16,
              paddingTop: f.top + (active ? 6 : 0),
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
            {(() => {
              const latestOwedId = [...turns]
                .reverse()
                .find((item) => item.kind === "owed" && item.owedMode !== "prompt")?.id;
              return turns.map((turn) => (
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
                    accountList={accountList}
                    owedEntries={owedEntries}
                    isLatestOwed={turn.id === latestOwedId}
                    onToggleOwedPaid={(id) => {
                      feel("tick");
                      persistOwed(
                        owedEntries.map((item) =>
                          item.id === id ? { ...item, paid: !item.paid } : item,
                        ),
                      );
                    }}
                    onDeleteOwed={(id) => {
                      feel("tick");
                      persistOwed(owedEntries.filter((item) => item.id !== id));
                    }}
                    onAddOwed={askWhoOwes}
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
              ));
            })()}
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
              backgroundColor: t.dark ? "#0F1411c4" : "#ffffffb8",
              borderColor: t.dark ? "#ffffff1a" : "#ffffffe0",
              boxShadow: "0 6px 24px #00000055",
            },
          ]}
        >
          <View style={[row, { gap: 6, paddingHorizontal: 2 }]}>
            {listening ? (
              <T size={16} style={{ flex: 1, paddingVertical: 8 }} numberOfLines={2}>
                {liveTranscript || "Listening…"}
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
                  label="Finish listening"
                  onPress={async () => {
                    const finalText = await voiceSessionRef.current.finish();
                    const resolved = (
                      finalText || liveTranscriptRef.current || ""
                    ).trim();
                    submitVoiceTranscript(resolved);
                  }}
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
                    label="Voice input"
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
              <ChatRow
                title="New chat"
                Icon={MessageSquarePlus}
                action={() => {
                  quiet();
                  set([]);
                  type("");
                  setAwaitingOwed(false);
                  open("");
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
              {accountList.map((a) => (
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
              {(liveCategories.length > 0 ? liveCategories : categories).map((c) => (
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
          {panel === "expense" && (
            <LogForm
              ask={ask}
              accountList={accountList}
              onLogExpense={onLogExpense}
            />
          )}
        </Sheet>
      )}
    </KeyboardAvoidingView>
  );
}
