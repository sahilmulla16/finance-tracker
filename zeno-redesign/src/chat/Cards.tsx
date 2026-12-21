import React, { useState } from "react";
import { View, ActivityIndicator } from "react-native";
import { palette } from "./insights/wallet";
import { isInsight, Follow } from "./insights/inventory";
import { InsightReply } from "./insights/InsightReply";
import {
  Car,
  Check,
  ChevronRight,
  ChevronDown,
  CircleCheck,
  Clapperboard,
  Mic,
  ReceiptText,
  ShoppingCart,
  Sparkle,
  Utensils,
  ShoppingBag,
  Wallet,
  X,
} from "lucide-react-native";
import { Enter, T, Tap, row, center, useT } from "../ui";
import { card, glaze } from "./Design";
import {
  Turn,
  usd,
  expenses,
  billSteps,
  parseExample,
  accounts,
  categories,
} from "./demo";
export function SmallAction({
  title,
  action,
  plain = false,
}: {
  title: string;
  action: () => void;
  plain?: boolean;
}) {
  const t = useT();
  return (
    <Tap
      label={title}
      onPress={action}
      style={[
        center,
        {
          paddingHorizontal: 14,
          minHeight: 41,
          borderRadius: 24,
          backgroundColor: plain ? "transparent" : t.ink,
        },
      ]}
    >
      <T size={14} weight="Bold" color={plain ? t.ink : t.bg}>
        {title}
      </T>
    </Tap>
  );
}
function CategoryIcon({ type, size = 34 }: { type: string; size?: number }) {
  const index = Math.max(0, categories.indexOf(type)),
    Icon = [Utensils, ShoppingCart, Car, ShoppingBag, Clapperboard][index];
  return (
    <View
      style={[
        center,
        {
          height: size,
          width: size,
          borderRadius: size / 2,
          backgroundColor: palette[index],
          borderWidth: 2,
          borderColor: "#ffffff57",
        },
      ]}
    >
      <Icon size={size * 0.52} color="white" strokeWidth={2} />
    </View>
  );
}
function LineItem({
  title,
  subtitle,
  amount,
  category,
  caption,
}: {
  title: string;
  subtitle: string;
  amount: number;
  category: string;
  caption?: string;
}) {
  const t = useT(),
    [expanded, expand] = useState(false);
  return (
    <Tap
      label={title}
      onPress={() => expand(!expanded)}
      style={{
        paddingVertical: 11,
        borderBottomWidth: 0.6,
        borderColor: t.line,
      }}
    >
      <View style={[row, { gap: 10 }]}>
        <CategoryIcon type={category} />
        <View style={{ flex: 1 }}>
          <T weight="Bold" size={15}>
            {title}
          </T>
          <T size={13} color={t.muted}>
            {subtitle}
          </T>
        </View>
        <View>
          <T size={15} weight="Bold" align="right">
            {usd(amount)}
          </T>
          {caption && (
            <T color={t.muted} align="right" size={12}>
              {caption}
            </T>
          )}
        </View>
        {!caption && <ChevronRight size={15} color={t.muted} />}
      </View>
      {expanded && (
        <Enter
          style={{
            marginTop: 8,
            padding: 10,
            borderRadius: 12,
            backgroundColor: t.soft,
          }}
        >
          <T size={13}>{category} · Main wallet · December</T>
          <T size={12} color={t.muted}>
            Sample transaction details
          </T>
        </Enter>
      )}
    </Tap>
  );
}
function SummaryToggle({
  children,
  title,
  green = false,
}: {
  children: React.ReactNode;
  title: string;
  green?: boolean;
}) {
  const t = useT(),
    [more, set] = useState(false);
  return (
    <View>
      <Tap
        label={title}
        onPress={() => set(!more)}
        style={[
          row,
          { minHeight: 36, gap: 6 },
          green && {
            ...glaze(t.dark),
            borderRadius: 16,
            paddingHorizontal: 12,
            minHeight: 44,
          },
        ]}
      >
        {green ? (
          <CircleCheck size={17} color="#11ad78" />
        ) : (
          <Sparkle size={15} color={t.muted} />
        )}
        <T color={t.muted} size={13} style={{ flexShrink: 1 }}>
          {title}
        </T>
        <ChevronDown
          size={14}
          color={t.muted}
          style={{ transform: [{ rotate: more ? "180deg" : "0deg" }] }}
        />
      </Tap>
      {more && <Enter style={{ paddingVertical: 9 }}>{children}</Enter>}
    </View>
  );
}
function Receipt({ turn }: { turn: Turn }) {
  const t = useT(),
    [data, set] = useState(() => parseExample(turn.text)),
    [type, change] = useState("Expense"),
    [edit, choose] = useState("");
  const { amount, merchant, account, category } = data;
  const fields = [
    ["Category", category],
    ["Date", "Today"],
    ["Account", account],
  ];
  const [date, setDate] = useState("Today");
  const options: Record<string, string[]> = {
    Category: categories,
    Account: accounts,
    Date: ["Today", "Yesterday", "Dec 12"],
    Type: ["Expense", "Income"],
  };
  function select(option: string) {
    if (edit === "Type") change(option);
    if (edit === "Category") set({ ...data, category: option });
    if (edit === "Account") set({ ...data, account: option });
    if (edit === "Date") setDate(option);
    choose("");
  }
  return (
    <View style={{ gap: 10 }}>
      <SummaryToggle title={"Logged 1 demo entry in 3 s"}>
        <T size={14}>
          I matched the amount, category and account. Tap a field to change the
          example.
        </T>
      </SummaryToggle>
      <T size={16} style={{ lineHeight: 23 }}>
        Done. I logged your {usd(amount)} {merchant.toLowerCase()}{" "}
        {type.toLowerCase()} under {category}.
        {type === "Expense" && category === "Food" && amount <= 120
          ? " You have " +
            usd(+(120 - amount).toFixed(2)) +
            " left for Food this month."
          : ""}
      </T>
      <View
        style={[
          card(t.dark),
          { paddingHorizontal: 0, paddingBottom: 8, marginTop: 6 },
        ]}
      >
        <View style={{ alignItems: "center", gap: 5, paddingBottom: 20 }}>
          <Tap
            onPress={() => choose(edit === "Type" ? "" : "Type")}
            label="Change entry type"
            style={[
              row,
              {
                gap: 6,
                backgroundColor: t.soft,
                borderRadius: 16,
                paddingHorizontal: 12,
                height: 34,
              },
            ]}
          >
            <ReceiptText color={t.muted} size={15} />
            <T size={13} weight="Bold">
              {type}
            </T>
            <ChevronDown size={12} color={t.muted} />
          </Tap>
          <View style={row}>
            <T
              size={42}
              weight="Heavy"
              color={type === "Expense" ? "#e14c4c" : "#10bb87"}
            >
              {type === "Expense" ? "−" : "+"}
            </T>
            <T
              size={46}
              weight="Heavy"
              style={{ maxWidth: "84%" }}
              adjustsFontSizeToFit
              numberOfLines={1}
            >
              {usd(amount)}
            </T>
          </View>
          <T size={16} color={t.muted}>
            {merchant}
          </T>
        </View>
        <View
          style={{
            borderTopWidth: 1,
            borderStyle: "dashed",
            borderColor: t.line,
          }}
        >
          {[true, false].map((left) => (
            <View
              key={String(left)}
              style={{
                position: "absolute",
                width: 17,
                height: 17,
                borderRadius: 10,
                top: -9,
                backgroundColor: t.dark ? "#2b2431" : "#f6eff6",
                ...(left ? { left: -9 } : { right: -9 }),
              }}
            />
          ))}
        </View>
        <View style={{ paddingHorizontal: 18 }}>
          {fields.map(([k, v]) => (
            <Tap
              label={"Change " + k}
              key={k}
              onPress={() => choose(k === edit ? "" : k)}
              style={[
                row,
                {
                  minHeight: 46,
                  gap: 7,
                  borderBottomWidth: 0.6,
                  borderColor: t.line,
                },
              ]}
            >
              <T size={14} color={t.muted} style={{ flex: 1 }}>
                {k}
              </T>
              {k === "Category" ? (
                <CategoryIcon type={v} size={22} />
              ) : k === "Account" ? (
                <Wallet size={16} color={t.ink} />
              ) : null}
              <T weight="Bold" size={14}>
                {k === "Date" ? date : v}
              </T>
              <ChevronDown color={t.muted} size={12} />
            </Tap>
          ))}
          {edit && (
            <Enter style={[row, { gap: 6, flexWrap: "wrap", paddingTop: 10 }]}>
              {options[edit].map((o) => (
                <Tap
                  key={o}
                  onPress={() => select(o)}
                  style={[
                    center,
                    {
                      paddingHorizontal: 11,
                      height: 40,
                      borderRadius: 18,
                      backgroundColor: t.soft,
                    },
                  ]}
                >
                  <T size={13}>{o}</T>
                </Tap>
              ))}
            </Enter>
          )}
          <T
            align="center"
            color={t.muted}
            size={11}
            style={{ letterSpacing: 1.5, paddingVertical: 14 }}
          >
            DEMO · LOGGED BY ZENO
          </T>
        </View>
      </View>
    </View>
  );
}
function Bills({ turn, act }: { turn: Turn; act: (ok: boolean) => void }) {
  const t = useT(),
    approved = turn.status === "approved",
    cancel = turn.status === "declined",
    waiting = turn.status === "done";
  const tasks = (
    <View style={{ gap: 16 }}>
      {billSteps.map(([title, n], i) => {
        const completed = approved || i < turn.stage;
        return (
          <View key={title} style={{ gap: 9 }}>
            <View
              style={[
                row,
                { gap: 8, opacity: completed || i === turn.stage ? 1 : 0.48 },
              ]}
            >
              {completed ? (
                <View
                  style={[
                    center,
                    {
                      width: 16,
                      height: 16,
                      borderRadius: 9,
                      backgroundColor: "#1cb884",
                    },
                  ]}
                >
                  <Check size={12} color="#fff" strokeWidth={3} />
                </View>
              ) : i === turn.stage ? (
                <View
                  style={[
                    center,
                    {
                      width: 16,
                      height: 16,
                      borderRadius: 8,
                      backgroundColor: cancel ? t.muted : "#ff892e",
                    },
                  ]}
                >
                  {cancel ? (
                    <X size={10} color="#fff" />
                  ) : (
                    <View
                      style={{
                        width: 5,
                        height: 5,
                        borderRadius: 4,
                        backgroundColor: "white",
                      }}
                    />
                  )}
                </View>
              ) : (
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: t.muted,
                  }}
                />
              )}
              <T
                size={14}
                color={completed ? t.muted : t.ink}
                style={{ flex: 1 }}
              >
                {title}
              </T>
              {completed && (
                <T size={12} color={t.muted}>
                  {n}
                </T>
              )}
            </View>
            {i === 4 && waiting && (
              <View style={{ gap: 10, paddingLeft: 24 }}>
                <T size={14}>Log these 4 sample expenses for $205.30?</T>
                <View style={[row, { gap: 6 }]}>
                  <SmallAction title="Log 4" action={() => act(true)} />
                  <SmallAction
                    plain
                    title="Not now"
                    action={() => act(false)}
                  />
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
  return (
    <View style={{ gap: 14 }}>
      <T size={16}>I’ll check the sample inbox for December’s bills.</T>
      {approved ? (
        <>
          <SummaryToggle title="Done in 6 steps" green>
            {tasks}
          </SummaryToggle>
          <T size={16}>
            Done. I logged 4 sample expenses from your bills for{" "}
            <T weight="Bold">$205.30</T>.
          </T>
          <Enter style={card(t.dark)}>
            {expenses.map(([title, subtitle, amount]) => (
              <LineItem
                key={title}
                {...{
                  title,
                  subtitle,
                  amount,
                  category: subtitle.split(" ·")[0],
                  caption: "Logged",
                }}
              />
            ))}
          </Enter>
        </>
      ) : cancel ? (
        <T>No expenses added.</T>
      ) : (
        <View style={[card(t.dark), { gap: 17 }]}>
          <View style={[row, { justifyContent: "space-between" }]}>
            <T weight="Bold">December bills</T>
            <T color={t.muted} size={13}>
              {turn.stage + 1} / 6
            </T>
          </View>
          {tasks}
          {waiting && (
            <T size={13} color={t.dark ? "#ffba7e" : "#a95226"}>
              Waiting for your OK · Step 5 of 6
            </T>
          )}
        </View>
      )}
    </View>
  );
}
function Owed() {
  const t = useT(),
    [paid, mark] = useState<string[]>([]);
  const list: [string, number, string][] = [
    ["Maya", 32, "Lunch"],
    ["Alex", 24, "Taxi"],
    ["Sam", 18, "Tickets"],
  ];
  return (
    <View style={[card(t.dark), { gap: 10 }]}>
      <T size={13} color={t.muted}>
        Owed to you · Demo
      </T>
      <T weight="Heavy" size={34}>
        {usd(list.reduce((s, [who, n]) => s + (paid.includes(who) ? 0 : n), 0))}
      </T>
      {list.map(([who, n, what]) => (
        <Tap
          key={who}
          label={"Toggle payment from " + who}
          onPress={() =>
            mark(
              paid.includes(who)
                ? paid.filter((s) => s !== who)
                : [...paid, who],
            )
          }
          style={[row, { gap: 12, minHeight: 54 }]}
        >
          <View
            style={[
              center,
              {
                width: 37,
                height: 37,
                borderRadius: 20,
                backgroundColor: t.soft,
              },
            ]}
          >
            <T weight="Bold">{who[0]}</T>
          </View>
          <View style={{ flex: 1 }}>
            <T weight="Bold">{who}</T>
            <T size={13} color={t.muted}>
              {what}
            </T>
          </View>
          <T color={paid.includes(who) ? t.green : t.ink}>
            {paid.includes(who) ? "Paid" : usd(n)}
          </T>
          <CircleCheck
            color={paid.includes(who) ? t.green : t.muted}
            size={19}
          />
        </Tap>
      ))}
      <T color={t.muted} size={13}>
        Tap a name to mark a payment or undo it.
      </T>
    </View>
  );
}
export function Reply({
  follow,
  browse,
  turn,
  act,
}: {
  follow: Follow;
  browse: () => void;
  turn: Turn;
  act: (ok: boolean) => void;
}) {
  const t = useT(),
    busy = turn.status === "working";
  return (
    <View style={{ gap: 14, paddingBottom: 16 }}>
      <Enter
        style={[
          row,
          glaze(t.dark),
          {
            alignSelf: "flex-end",
            paddingVertical: 11,
            paddingHorizontal: 15,
            gap: 7,
            borderRadius: 21,
            borderBottomRightRadius: 6,
            maxWidth: "94%",
          },
        ]}
      >
        {turn.voice && <Mic size={14} color={t.muted} />}
        <T size={16} style={{ flexShrink: 1 }}>
          {turn.text}
        </T>
      </Enter>
      <Enter key={turn.status}>
        {turn.kind === "bills" ? (
          <Bills turn={turn} act={act} />
        ) : busy ? (
          <View
            style={[
              row,
              glaze(t.dark),
              {
                gap: 9,
                borderRadius: 22,
                alignSelf: "flex-start",
                paddingVertical: 11,
                paddingHorizontal: 13,
              },
            ]}
          >
            <ActivityIndicator size="small" color={t.muted} />
            <T size={14}>
              {isInsight(turn.kind)
                ? "Reviewing your sample data…"
                : "Checking the details…"}
            </T>
          </View>
        ) : isInsight(turn.kind) ? (
          <InsightReply
            kind={turn.kind}
            text={turn.text}
            follow={follow}
            browse={browse}
          />
        ) : turn.kind === "owed" ? (
          <Owed />
        ) : turn.kind === "help" ? (
          <View style={{ gap: 12 }}>
            <T>
              Try “Where is my money going?” or pick a question to explore the
              sample wallet.
            </T>
            <SmallAction title="Explore cards" action={browse} />
          </View>
        ) : (
          <Receipt turn={turn} />
        )}
      </Enter>
    </View>
  );
}
