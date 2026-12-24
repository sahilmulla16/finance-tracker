import React, { useState, useEffect } from "react";
import {
  View,
  ScrollView,
  TextInput,
  Keyboard,
  BackHandler,
} from "react-native";
import {
  CalendarDays,
  ChevronRight,
  ChevronLeft,
  Check,
  ArrowLeft,
  Plus,
} from "lucide-react-native";
import {
  T,
  Tap,
  Theme,
  light,
  night,
  row,
  center,
  Enter,
  useT,
  web,
} from "../ui";
import { Sheet, Field } from "../Widgets";
import { Calendar, Filter } from "./Calendar";
import { Overview } from "./Overview";
import {
  Brand,
  Cycle,
  services,
  seed,
  Plan,
  Page,
  Sort,
  bySort,
  calendarDate,
  now,
  money,
  next,
  months,
  dateLabel,
  monthly,
} from "./data";
import { useColors } from "@/hooks/useColors";
import { Logo, between, Round, Rows, orange } from "./Common";
type Screen =
  | "profile"
  | "info"
  | "sort"
  | "filter"
  | "add"
  | "edit"
  | "list"
  | "detail"
  | "month"
  | "remove"
  | "";
type Props = {
  page: Page;
  onPage: (page: Page | "") => void;
  initialPlans?: Plan[];
  onAdd?: () => void;
  onEditPlan?: (plan: Plan) => void;
  onToggleActive?: (plan: Plan, active: boolean) => void;
  onDeletePlan?: (plan: Plan) => void;
  onBack?: () => void;
  onOpenCalendar?: () => void;
};
export const overviewTheme = {
  ...night,
  ink: "#fff",
  bg: "#090B0A",
  muted: "#aaa6a6",
  card: "#161616",
  soft: "#262424",
  green: "#ff8245",
  line: "#353434",
  button: "#fff",
  buttonText: "#000",
};
export const overviewLightTheme = {
  ...light,
  ink: "#0B1E38",
  bg: "#F8FAFC",
  muted: "#5B6E87",
  card: "#FFFFFF",
  soft: "#EDF3FC",
  green: "#2563EB",
  line: "#DFE8F2",
  button: "#0B1E38",
  buttonText: "#FFFFFF",
};
export const calendarTheme = {
  ...light,
  ink: "#080808",
  bg: "#fff",
  card: "#f6f6f6",
  soft: "#f4f3f4",
  muted: "#6c696c",
  green: "#b63c00",
  line: "#e4e3e3",
};
function Button({
  title,
  press,
  secondary = false,
}: {
  title: string;
  press: () => void;
  secondary?: boolean;
}) {
  const t = useT();
  return (
    <Tap
      label={title}
      onPress={press}
      style={[
        center,
        {
          backgroundColor: secondary ? t.soft : t.ink,
          borderRadius: 28,
          minHeight: 51,
        },
      ]}
    >
      <T weight="Bold" color={secondary ? t.ink : t.bg}>
        {title}
      </T>
    </Tap>
  );
}
function Option({
  title,
  sub,
  press,
  active,
}: {
  title: string;
  sub?: string;
  press: () => void;
  active?: boolean;
}) {
  const t = useT();
  return (
    <Tap
      label={title}
      onPress={press}
      style={[...between, { minHeight: 48, paddingVertical: 6, gap: 8 }]}
    >
      <View style={{ flex: 1 }}>
        <T>{title}</T>
        {sub && (
          <T size={13} color={t.muted}>
            {sub}
          </T>
        )}
      </View>
      {active === undefined ? (
        <ChevronRight color={t.muted} size={19} />
      ) : active ? (
        <Check size={19} color={orange} />
      ) : null}
    </Tap>
  );
}
function MonthPicker({ date, pick }: { date: Date; pick: (d: Date) => void }) {
  const [year, set] = useState(date.getFullYear()),
    t = useT();
  return (
    <>
      <View style={between}>
        <Round
          label="Previous year"
          icon={ChevronLeft}
          press={() => set(year - 1)}
        />
        <T weight="Bold" size={22}>
          {year}
        </T>
        <Round
          label="Next year"
          icon={ChevronRight}
          press={() => set(year + 1)}
        />
      </View>
      <View style={[row, { flexWrap: "wrap" }]}>
        {months.map((name, i) => {
          const selected = i === date.getMonth() && date.getFullYear() === year;
          return (
            <View key={name} style={{ width: "33.33%", padding: 4 }}>
              <Tap
                label={name}
                selected={selected}
                onPress={() => pick(new Date(year, i, 1))}
                style={[
                  center,
                  {
                    minHeight: 48,
                    backgroundColor: selected ? t.ink : t.soft,
                    borderRadius: 17,
                  },
                ]}
              >
                <T color={selected ? t.bg : t.ink}>{name.slice(0, 3)}</T>
              </Tap>
            </View>
          );
        })}
      </View>
      <Button title="This month" press={() => pick(new Date())} />
    </>
  );
}
function iso(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
function Editor({
  plan,
  start,
  save,
}: {
  plan?: Plan;
  start: Date;
  save: (p: Plan) => void;
}) {
  const t = useT(),
    [name, setName] = useState(plan?.name ?? ""),
    [amount, setAmount] = useState(plan ? (plan.cents / 100).toFixed(2) : ""),
    [cycle, setCycle] = useState<Cycle>(plan?.cycle ?? "Monthly"),
    [stamp, setStamp] = useState(iso(plan ? next(plan) : start)),
    [tried, attempt] = useState(false);
  const [y, m, d] = stamp.split("-").map(Number),
    date = new Date(y, m - 1, d),
    value = amount.trim().replace(",", ".");
  const priceValid = /^\d{1,7}(\.\d{1,2})?$/.test(value) && Number(value) > 0;
  const dateValid = /^\d{4}-\d\d-\d\d$/.test(stamp) && iso(date) === stamp;
  function commit() {
    attempt(true);
    if (!name.trim() || !priceValid || !dateValid) return;
    const brand = (Object.keys(services) as Brand[]).find(
      (b) => b.toLowerCase() === name.trim().toLowerCase(),
    );
    const unchanged = plan && iso(next(plan)) === stamp && plan.cycle === cycle;
    save({
      id: plan?.id ?? Date.now(),
      name: name.trim(),
      brand,
      active: plan?.active ?? true,
      cycle,
      cents: Math.round(Number(value) * 100),
      day: unchanged ? plan.day : d,
      month: unchanged ? plan.month : m - 1,
      start: unchanged ? plan.start : +date,
      shift: unchanged ? plan.shift : undefined,
    });
  }
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10 }}
      >
        {(Object.keys(services) as Brand[]).map((b) => (
          <Tap
            key={b}
            label={"Choose " + b}
            onPress={() => setName(b)}
            style={{
              padding: 3,
              borderWidth: 2,
              borderColor: name === b ? orange : "transparent",
              borderRadius: 32,
            }}
          >
            <Logo p={{ name: b, brand: b }} size={40} />
          </Tap>
        ))}
      </ScrollView>
      <Field
        title="Service name"
        value={name}
        onChangeText={setName}
        maxLength={40}
        placeholder="e.g. Apple Music"
        error={tried && !name.trim() ? "Enter a service name." : ""}
      />
      <Field
        title="Price in USD"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="9.99"
        error={
          tried && !priceValid
            ? "Enter a positive amount with up to two decimals."
            : ""
        }
      />
      <View style={[row, { gap: 5 }]}>
        {(["Monthly", "Yearly"] as const).map((c) => (
          <View style={{ flex: 1 }} key={c}>
            <Tap
              label={c}
              selected={cycle === c}
              onPress={() => setCycle(c)}
              style={[
                center,
                {
                  minHeight: 44,
                  borderRadius: 24,
                  backgroundColor: cycle === c ? t.ink : t.soft,
                },
              ]}
            >
              <T color={cycle === c ? t.bg : t.ink}>{c}</T>
            </Tap>
          </View>
        ))}
      </View>
      <Field
        title="Renewal date"
        value={stamp}
        onChangeText={setStamp}
        placeholder="YYYY-MM-DD"
        maxLength={10}
        error={
          tried && !dateValid ? "Enter a valid date in YYYY-MM-DD format." : ""
        }
      />
      <T size={13} color={t.muted}>
        Demo only. No charge will be made.
      </T>
      <Button
        title={plan ? "Save changes" : "Save subscription"}
        press={commit}
      />
    </>
  );
}
export default function Tracker({
  page,
  onPage,
  initialPlans,
  onAdd,
  onEditPlan,
  onToggleActive,
  onDeletePlan,
  onBack,
  onOpenCalendar,
}: Props) {
  const colors = useColors();
  const activeOverviewTheme = colors.isDark ? overviewTheme : overviewLightTheme;
  return (
    <Theme.Provider value={page === "overview" ? activeOverviewTheme : calendarTheme}>
      <Dashboard
        {...{
          page,
          onPage,
          initialPlans,
          onAdd,
          onEditPlan,
          onToggleActive,
          onDeletePlan,
          onBack,
          onOpenCalendar,
        }}
      />
    </Theme.Provider>
  );
}
function Dashboard({
  page,
  onPage,
  initialPlans,
  onAdd,
  onEditPlan,
  onToggleActive,
  onDeletePlan,
  onBack,
  onOpenCalendar,
}: Props) {
  const t = useT(),
    [plans, update] = useState<Plan[]>(initialPlans ?? []),
    [day, pick] = useState(calendarDate),
    [filter, choose] = useState<Filter>("All"),
    [sort, order] = useState<Sort>("Price"),
    [sheet, show] = useState<Screen>(""),
    [target, setTarget] = useState(0),
    [start, schedule] = useState(now),
    [search, query] = useState(""),
    [listOrigin, fromList] = useState(false);

  useEffect(() => {
    if (initialPlans) update(initialPlans);
  }, [initialPlans]);
  const plan = plans.find((p) => p.id === target);
  function close() {
    Keyboard.dismiss();
    show("");
  }
  function back() {
    if (sheet === "remove" || sheet === "edit") show("detail");
    else if (sheet === "detail" && listOrigin) show("list");
    else if (sheet) close();
    else if (onBack) onBack();
    else if (page === "calendar") onPage("overview");
    else onPage("");
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      back();
      return true;
    });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") back();
    };
    if (web) window.addEventListener("keydown", key);
    return () => {
      sub.remove();
      if (web) window.removeEventListener("keydown", key);
    };
  });
  function calendar(d: Date) {
    close();
    if (onOpenCalendar && page === "overview") {
      onOpenCalendar();
      return;
    }
    pick(d);
    choose("All");
    onPage("calendar");
  }
  function add(d = now) {
    if (onAdd) {
      close();
      onAdd();
      return;
    }
    schedule(d);
    show("add");
  }
  function open(p: Plan) {
    fromList(sheet === "list");
    setTarget(p.id);
    show("detail");
  }
  function list() {
    query("");
    show("list");
  }
  function save(p: Plan) {
    update((old) =>
      old.some((s) => s.id === p.id)
        ? old.map((s) => (s.id === p.id ? p : s))
        : [...old, p],
    );
    if (page === "calendar") {
      choose("All");
      if (sheet === "add") pick(startFor(p));
      else if (sheet === "edit" && plan && +next(plan) !== +next(p))
        pick(next(p));
    }
    close();
  }
  const titles: Record<Screen, string> = {
    profile: "My subscriptions",
    add: "Add subscription",
    edit: "Edit subscription",
    list: "Subscriptions",
    detail: "Subscription",
    month: "Select month",
    remove: "Remove from tracker?",
    info: "How totals work",
    sort: "Sort subscriptions",
    filter: "Show renewals",
    "": "",
  };
  const filtered = plans
    .filter((p) => p.name.toLowerCase().includes(search.trim().toLowerCase()))
    .sort(bySort(sort));
  const active = filtered.filter((p) => p.active),
    paused = filtered.filter((p) => !p.active);
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Enter key={page} style={{ flex: 1 }}>
        <View
          style={{ flex: 1 }}
          aria-hidden={!!sheet}
          importantForAccessibility={sheet ? "no-hide-descendants" : "auto"}
          {...(web && sheet ? { inert: true } : {})}
        >
          {page === "overview" ? (
            <Overview
              {...{ plans, open, list, add, calendar, sort }}
              back={back}
              chooseSort={() => show("sort")}
              info={() => show("info")}
              profile={() => show("profile")}
            />
          ) : (
            <Calendar
              {...{ plans, day, pick, filter, add, open }}
              overview={() => onPage("overview")}
              choose={() => show("filter")}
              jump={() => show("month")}
            />
          )}
        </View>
      </Enter>
      {!!sheet && (
        <Sheet key={sheet} title={titles[sheet]} close={back}>
          {sheet === "profile" && (
            <>
              <T size={14} color={t.muted}>
                Manage your active and paused subscriptions.
              </T>
              <Option
                title="Calendar"
                sub="See upcoming renewals"
                press={() => calendar(day)}
              />
              <Option
                title="Manage subscriptions"
                sub="Review active and paused plans"
                press={list}
              />
              <Tap
                label="Back to Zeno"
                onPress={() => onPage("")}
                style={[
                  row,
                  center,
                  {
                    gap: 8,
                    minHeight: 50,
                    backgroundColor: t.soft,
                    borderRadius: 26,
                  },
                ]}
              >
                <ArrowLeft color={t.ink} size={18} />
                <T>Back to Zeno</T>
              </Tap>
            </>
          )}
          {sheet === "info" && (
            <>
              <T>
                Monthly average adds up active monthly prices and one twelfth of
                each yearly price. The list sorts plans by this monthly cost.
              </T>
              <T>
                Due this month includes every scheduled payment for the current
                month, including annual renewals at full price.
              </T>
              <T color={t.muted} size={14}>
                Swipe the summary card to switch between monthly and yearly totals.
              </T>
              <Button title="View calendar" press={() => calendar(now)} />
            </>
          )}
          {sheet === "sort" &&
            (["Price", "Renewal", "Name"] as const).map((s, i) => (
              <Option
                key={s}
                title={s}
                sub={
                  [
                    "Highest monthly cost first",
                    "Next payment first",
                    "A to Z",
                  ][i]
                }
                active={sort === s}
                press={() => {
                  order(s);
                  close();
                }}
              />
            ))}
          {sheet === "filter" &&
            (["All", "Monthly", "Yearly"] as const).map((s) => (
              <Option
                key={s}
                title={s}
                active={filter === s}
                press={() => {
                  choose(s);
                  close();
                }}
              />
            ))}
          {sheet === "month" && (
            <MonthPicker
              date={day}
              pick={(d) => {
                pick(d);
                close();
              }}
            />
          )}
          {sheet === "list" && (
            <>
              <TextInput
                accessibilityLabel="Search subscriptions"
                style={{
                  fontFamily: "Book",
                  fontSize: 16,
                  color: t.ink,
                  height: 46,
                  backgroundColor: t.soft,
                  paddingHorizontal: 15,
                  borderRadius: 24,
                }}
                value={search}
                onChangeText={query}
                placeholder="Search subscriptions"
                placeholderTextColor={t.muted}
              />
              <Tap
                label="Add a plan"
                onPress={() => add()}
                style={[row, center, { gap: 6, minHeight: 44 }]}
              >
                <Plus size={18} color={t.ink} />
                <T>Add subscription</T>
              </Tap>
              {!!paused.length && (
                <>
                  <T weight="Bold">Paused</T>
                  <Rows plans={paused} open={open} calendar />
                  <T weight="Bold">Active</T>
                </>
              )}
              <Rows plans={active} open={open} />
            </>
          )}
          {(sheet === "add" || sheet === "edit") && (
            <Editor
              plan={sheet === "edit" ? plan : undefined}
              start={start}
              save={save}
            />
          )}
          {sheet === "detail" && plan && (
            <>
              <View style={[center, { gap: 7 }]}>
                <Logo p={plan} size={65} shadow />
                <T size={21} weight="Bold" align="center">
                  {plan.name}
                </T>
                <T size={34} weight="Bold">
                  {money(plan.cents)}
                </T>
                <T color={t.muted}>
                  {plan.cycle} · {plan.active ? "Active" : "Paused"}
                </T>
              </View>
              {plan.active && (
                <Tap
                  label="Show renewal in calendar"
                  onPress={() => calendar(next(plan))}
                  style={[
                    ...between,
                    { backgroundColor: t.card, borderRadius: 19, padding: 15 },
                  ]}
                >
                  <CalendarDays size={21} color={orange} />
                  <T size={15}>Next renewal</T>
                  <T size={15}>
                    {dateLabel(next(plan))} {next(plan).getFullYear()}
                  </T>
                  <ChevronRight color={t.muted} size={15} />
                </Tap>
              )}
              <T align="center" color={t.muted} size={13}>
                Monthly average {money(monthly(plan))}
              </T>
              <Button
                title="Edit subscription"
                press={() => {
                  if (onEditPlan && plan.recurringId) {
                    close();
                    onEditPlan(plan);
                    return;
                  }
                  show("edit");
                }}
              />
              <Button
                secondary
                title={plan.active ? "Pause tracking" : "Resume tracking"}
                press={() => {
                  const nextActive = !plan.active;
                  if (onToggleActive && plan.recurringId) {
                    onToggleActive(plan, nextActive);
                  }
                  save({ ...plan, active: nextActive });
                }}
              />
              <Tap
                label="Remove subscription"
                onPress={() => show("remove")}
                style={[center, { height: 44 }]}
              >
                <T color={t.dark ? "#ff865f" : "#b73322"}>
                  Remove subscription
                </T>
              </Tap>
            </>
          )}
          {sheet === "remove" && plan && (
            <>
              <T>
                This removes {plan.name} from your tracker. It won’t cancel any
                external billing service.
              </T>
              <Button
                title="Remove"
                press={() => {
                  if (onDeletePlan && plan.recurringId) {
                    onDeletePlan(plan);
                  }
                  update(plans.filter((p) => p.id !== target));
                  close();
                }}
              />
              <Button secondary title="Keep subscription" press={back} />
            </>
          )}
        </Sheet>
      )}
    </View>
  );
}
function startFor(p: Plan) {
  return p.start ? new Date(p.start) : next(p);
}
