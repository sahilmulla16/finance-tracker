import React, { useState } from "react";
import { View } from "react-native";
import {
  Minus,
  Plus,
  Landmark,
  Banknote,
  Utensils,
  Car,
  Tv,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react-native";
import { T, Enter, row, center, useT } from "../../ui";
import {
  Badge,
  Hero,
  Item,
  Meter,
  Note,
  Pair,
  Ring,
  Tabs,
  Curve,
  between,
} from "./Kit";
import { Insight } from "./inventory";
import {
  cash,
  palette,
  percent,
  spent,
  budget,
  balance,
  available,
  wallets,
  ledger,
  total,
  opportunities,
  sum,
  safe,
  discretionary,
  bills,
  living,
  saving,
  incoming,
  purchase,
  goalData,
} from "./wallet";
import { IconButton } from "../Design";

function Adjustable({
  n,
  change,
  step,
  max,
  label,
}: {
  n: number;
  change: (n: number) => void;
  step: number;
  max: number;
  label: string;
}) {
  return (
    <View style={between}>
      <IconButton
        label={"Decrease " + label}
        icon={Minus}
        disabled={n <= 0}
        onPress={() => change(Math.max(0, n - step))}
      />
      <View style={{ flex: 1 }}>
        <Hero value={cash(n)} label={label} />
      </View>
      <IconButton
        label={"Increase " + label}
        icon={Plus}
        disabled={n >= max}
        onPress={() => change(Math.min(max, n + step))}
      />
    </View>
  );
}
function Budget() {
  const [mode, set] = useState(0),
    t = useT();
  return (
    <>
      <Ring values={[spent, budget - spent]} colors={[palette[1]]}>
        <T size={28} weight="Heavy">
          {percent(spent, budget)}
        </T>
        <Note>used</Note>
      </Ring>
      <View style={[row, center, { gap: 5 }]}>
        <ShieldCheck size={16} color={t.green} />
        <T weight="Bold" size={14} color={t.green}>
          On track · 11 days left
        </T>
      </View>
      <Tabs labels={["Monthly", "Per day"]} index={mode} select={set} />
      <Enter key={mode}>
        <Pair
          name={mode ? "Daily allocation" : "Budget limit"}
          value={cash(mode ? budget / 31 : budget)}
        />
        <Pair
          name={mode ? "Average spent" : "Spent so far"}
          value={cash(mode ? spent / 20 : spent)}
        />
        <Pair
          emphasis
          name={mode ? "Left per day" : "Remaining"}
          value={cash(mode ? (budget - spent) / 11 : budget - spent)}
        />
      </Enter>
    </>
  );
}
function Opportunities({ advisor }: { advisor: boolean }) {
  const [on, set] = useState([true, true, advisor]),
    amount = sum(opportunities.map((o, i) => (on[i] ? o.amount : 0))),
    g = goalData[0];
  return (
    <>
      <Hero
        value={cash(amount)}
        label={
          advisor
            ? "Possible extra laptop contribution"
            : "Potential monthly savings"
        }
      />
      {advisor && (
        <View style={{ gap: 5 }}>
          <Pair name="New laptop" value={percent(g.saved + amount, g.target)} />
          <Meter fraction={(g.saved + amount) / g.target} color={palette[3]} />
          <Note>
            {cash(g.saved + amount)} of {cash(g.target)} with this transfer
          </Note>
        </View>
      )}
      <Note>Pick changes to try for one month.</Note>
      <View>
        {opportunities.map((o, i) => (
          <Item
            key={i}
            title={o.title}
            icon={<Badge i={[0, 2, 3][i]} Icon={[Utensils, Car, Tv][i]} />}
            detail={o.detail}
            value={cash(o.amount)}
            selected={on[i]}
            action={() => set(on.map((v, j) => (i === j ? !v : v)))}
          />
        ))}
      </View>
    </>
  );
}
function Afford({ text }: { text: string }) {
  const [cost, set] = useState(() => purchase(text)),
    t = useT();
  const buffer = available - cost,
    left = safe - cost,
    ok = left >= 0,
    color = ok ? t.green : t.dark ? "#ffb692" : "#b04422",
    Icon = ok ? ShieldCheck : ShieldAlert;
  return (
    <>
      <Adjustable
        n={cost}
        change={set}
        label="Purchase amount"
        step={500}
        max={99999999}
      />
      <View
        style={{
          gap: 10,
          padding: 14,
          borderRadius: 17,
          backgroundColor: color + "10",
        }}
      >
        <View style={[row, { gap: 7 }]}>
          <Icon color={color} size={19} />
          <T weight="Bold" size={15} color={color}>
            {ok
              ? "Fits your plan"
              : buffer < 0
                ? "Above your balance"
                : "Dips into reserves"}
          </T>
        </View>
        <Meter fraction={cost / safe} color={color} />
        <Note>
          {ok
            ? cash(left) + " left to spend after this purchase."
            : cash(-left) + " over your safe-to-spend amount."}
        </Note>
      </View>
      <View>
        <Pair name="Available balance" value={cash(available)} />
        <Pair name="After purchase" value={cash(buffer)} />
        <Pair name="Bills, living & savings" value={cash(available - safe)} />
        <Pair emphasis name="Post-purchase buffer" value={cash(left)} />
      </View>
    </>
  );
}
function Wallet() {
  const [i, set] = useState(0);
  return (
    <>
      <Hero value={cash(available)} label="Total across 3 accounts" />
      <Ring values={balance} index={i} next={() => set((i + 1) % 3)}>
        <Badge i={i} size={27} Icon={i === 2 ? Banknote : Landmark} />
        <T weight="Heavy" size={22}>
          {percent(balance[i], available)}
        </T>
        <Note>{wallets[i]}</Note>
      </Ring>
      <View>
        {wallets.map((w, j) => (
          <Item
            key={j}
            title={w}
            detail={percent(balance[j], available) + " of balance"}
            icon={<Badge i={j} Icon={j === 2 ? Banknote : Landmark} />}
            value={cash(balance[j])}
            selected={j === i}
            action={() => set(j)}
          />
        ))}
      </View>
      <Note>
        {cash(total(ledger.filter((e) => e.account === i)))} spent from{" "}
        {wallets[i]} this month.
      </Note>
    </>
  );
}
function Forecast({ flow }: { flow: boolean }) {
  const [mode, set] = useState(1);
  const spend = [4000, discretionary, 9000][mode],
    out = bills + living + spend,
    ending = available + incoming - out - saving;
  const points = [
    available,
    available - 1400,
    available - 3768,
    available - 3768 + incoming,
    ending + 5800,
    ending,
  ];
  return (
    <>
      <Hero
        value={cash(ending)}
        label={
          flow
            ? "Estimated available cash · Dec 31"
            : "Dec 31 estimate · Moderate confidence"
        }
      />
      <View>
        <Curve values={points} active={5} color={palette[3]} />
        <View style={between}>
          <Note>Dec 20</Note>
          <Note>Dec 31</Note>
        </View>
      </View>
      <Tabs labels={["Lean", "Typical", "Higher"]} index={mode} select={set} />
      <Enter key={mode}>
        <Pair name="Available now" value={cash(available)} />
        <Pair name="Expected income" value={"+" + cash(incoming)} />
        <Pair name="Bills & living" value={cash(-bills - living)} />
        <Pair name="Flexible spending" value={cash(-spend)} />
        <Pair name="Planned savings" value={cash(-saving)} />
        {flow && <Pair emphasis name="Total expenses" value={cash(out)} />}
      </Enter>
      <Note>
        Illustrative path. The deposit date and flexible spending may change.
      </Note>
    </>
  );
}
export function Planning({ kind, text }: { kind: Insight; text: string }) {
  const [plan, set] = useState(saving),
    n = available - bills - living - plan;
  switch (kind) {
    case "budget":
      return <Budget />;
    case "afford":
      return <Afford text={text} />;
    case "leaks":
    case "advisor":
      return <Opportunities advisor={kind === "advisor"} />;
    case "accounts":
      return <Wallet />;
    case "forecast":
    case "cashflow":
      return <Forecast flow={kind === "cashflow"} />;
    default:
      return (
        <>
          <Hero
            value={cash(n)}
            label={cash(Math.floor(n / 11)) + " per day · 11 days left"}
          />
          <View style={[row, { gap: 3 }]}>
            {[n, bills, living, plan].map((v, i) => (
              <View key={i} style={{ flex: v }}>
                <Meter
                  fraction={1}
                  height={16}
                  color={palette[[1, 0, 2, 3][i]]}
                />
              </View>
            ))}
          </View>
          <View>
            <Pair name="Available balance" value={cash(available)} />
            {["Upcoming bills", "Living costs", "Planned savings"].map(
              (name, i) => (
                <View key={i} style={[row, { gap: 7 }]}>
                  <View
                    style={{
                      height: 8,
                      width: 8,
                      borderRadius: 4,
                      backgroundColor: palette[[0, 2, 3][i]],
                    }}
                  />
                  <View style={{ flex: 1 }}>
                    <Pair name={name} value={cash(-[bills, living, plan][i])} />
                  </View>
                </View>
              ),
            )}
          </View>
          <Adjustable
            label="Savings scenario"
            n={plan}
            step={500}
            max={available - bills - living}
            change={set}
          />
          <Note>
            This estimate excludes unconfirmed income. Changes only affect this
            example.
          </Note>
        </>
      );
  }
}
