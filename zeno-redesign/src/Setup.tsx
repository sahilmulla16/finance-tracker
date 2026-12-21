import React, { useState } from "react";
import { View, Linking, ActivityIndicator } from "react-native";
import {
  BellRing,
  ScanLine,
  Zap,
  MessagesSquare,
  Check,
  Database,
  ShieldCheck,
  WifiOff,
  SlidersHorizontal,
  ExternalLink,
  ChevronRight,
} from "lucide-react-native";
import { T, Tap, Button, Enter, Radio, useT, center, row } from "./ui";
import { Feature, Profile, Patch, simulate } from "./model";
import { Sheet, LinkButton } from "./Widgets";
export const features = [
  {
    label: "Quick Add",
    desc: "Add an expense in seconds, whenever you need to.",
    icon: Zap,
    permission: "Choose a shortcut",
    detail: "Each method is optional. You can enable more than one.",
  },
  {
    label: "Smart Auto-Track",
    desc: "Automatically record supported payment notifications.",
    icon: ScanLine,
    permission: "Notification Access",
    detail:
      "Notification Access can expose notification content from other apps. Zeno reads supported payment notifications to extract the merchant, amount and transaction details and record expenses, including while the app is not actively being used. You can revoke access in Android settings.",
  },
  {
    label: "Zeno Moments",
    desc: "Receive contextual messages that help you stay aware of your spending habits.",
    icon: MessagesSquare,
    permission: "Display Over Other Apps",
    detail:
      "This allows floating Zeno Moments to appear over other apps when relevant, such as when daily spending rises. A message may show spending details while you use another app.",
  },
  {
    label: "Notifications",
    desc: "Receive budget alerts, bill reminders and useful financial updates.",
    icon: BellRing,
    permission: "Android notification permission",
    detail:
      "Allow Zeno to send alerts and reminders. Android 13 and newer require notification permission. This does not grant access to read any other notifications.",
  },
];
const methods = [
  [
    "Double Volume Down",
    "Requires the Android Accessibility service to detect two volume-down presses, even outside Zeno. Accessibility-based shortcuts may interfere with some security-sensitive payment apps.",
  ],
  [
    "Launcher Shortcut",
    "Pin Quick Add to your home screen. Approve the launcher’s pin request if prompted. No special permission is needed.",
  ],
  [
    "Quick Settings Tile",
    "Add the Zeno tile in Quick Settings and confirm the system prompt if shown. No special permission is needed.",
  ],
  [
    "Lock-screen Quick Add",
    "Requires Android notifications and lock-screen notification visibility. Anyone holding the phone may see the shortcut. Unlocking may still be required.",
  ],
];
export function Setup({
  preview,
  p,
  open,
}: {
  p: Profile;
  preview: () => void;
  open: (index: number) => void;
}) {
  const t = useT();
  return (
    <View style={{ gap: 12 }}>
      <T size={14} weight="Bold" color={t.green}>
        Optional setup · Simulated permissions only
      </T>
      {features.map(({ label, desc, icon: Icon }, i) => {
        let s = p.features[i].state,
          ready = s === "Ready",
          action = ready
            ? "Manage"
            : s === "Permission needed"
              ? "Continue setup"
              : "Setup";
        return (
          <Enter key={label} delay={i * 45}>
            <Tap
              label={action + " " + label}
              onPress={() => open(i)}
              style={{
                gap: 10,
                padding: 16,
                backgroundColor: t.card,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <View style={[row, { gap: 11 }]}>
                <View
                  style={[
                    center,
                    {
                      width: 38,
                      height: 38,
                      borderRadius: 14,
                      backgroundColor: t.soft,
                    },
                  ]}
                >
                  <Icon color={t.green} size={21} />
                </View>
                <T weight="Heavy" size={18} style={{ flex: 1 }}>
                  {label}
                </T>
              </View>
              <T size={15} color={t.muted}>
                {desc}
              </T>
              <View style={[row, { justifyContent: "space-between", gap: 4 }]}>
                <T weight="Bold" color={ready ? t.green : t.muted} size={13}>
                  {s}
                </T>
                <View style={[row, { gap: 4 }]}>
                  <T size={14} weight="Heavy" color={t.green}>
                    {action}
                  </T>
                  <ChevronRight size={16} color={t.green} />
                </View>
              </View>
            </Tap>
            {i === 2 && (
              <Tap
                label="Preview Zeno Moments"
                onPress={preview}
                style={[
                  row,
                  center,
                  {
                    backgroundColor: t.soft,
                    marginTop: 5,
                    minHeight: 42,
                    borderRadius: 21,
                    gap: 6,
                  },
                ]}
              >
                <T size={14} weight="Bold" color={t.green}>
                  Preview Zeno Moments
                </T>
                <ChevronRight size={15} color={t.green} />
              </Tap>
            )}
          </Enter>
        );
      })}
    </View>
  );
}
export function Permission({
  index,
  p,
  patch,
  close,
}: {
  index: number;
  p: Profile;
  patch: Patch;
  close: () => void;
}) {
  const t = useT(),
    feature = features[index],
    current = p.features[index],
    ready = current.state === "Ready",
    quick = index === 0;
  const [pick, select] = useState<number | null>(null),
    [stage, set] = useState<"info" | "ask" | "busy">("info"),
    [consent, agree] = useState(false);
  const update = (v: Feature) =>
    patch({ features: p.features.map((item, i) => (i === index ? v : item)) });
  const skip = () => {
    update({ methods: [], state: "Skipped" });
    close();
  };
  const apply = async (allow: boolean) => {
    set("busy");
    const ok = await simulate.permission(allow);
    update(
      ok
        ? {
            state: "Ready",
            methods: pick !== null ? [...current.methods, pick] : [],
          }
        : ready
          ? current
          : { state: "Permission needed", methods: [] },
    );
    close();
  };
  const remove = (m: number) => {
    let remaining = current.methods.filter((i) => i !== m);
    update({
      methods: remaining,
      state: remaining.length ? "Ready" : "Not configured",
    });
  };
  const requiresConsent = index === 1 || pick === 0;
  const target = pick === null ? feature.permission : methods[pick][0];
  return (
    <Sheet title={feature.label} close={close}>
      <T size={14} color={t.green} weight="Bold">
        Simulation only · No real access will be requested.
      </T>
      {stage === "busy" ? (
        <ActivityIndicator color={t.green} />
      ) : stage === "ask" ? (
        <>
          <T size={20} weight="Heavy">
            {target}
          </T>
          <T color={t.muted}>
            Simulate allowing this Android setup? Only your choice will be
            stored on this device.
          </T>
          <Button title="Simulate allow" onPress={() => apply(true)} />
          <LinkButton label="Simulate denial" action={() => apply(false)} />
        </>
      ) : (
        <>
          <T weight="Heavy" size={18}>
            {feature.permission}
          </T>
          <T size={15} color={t.muted}>
            {feature.detail}
          </T>
          {quick &&
            methods.map(([name, detail], i) => {
              let on = current.methods.includes(i);
              return (
                <Tap
                  key={i}
                  label={(on ? "Remove " : "") + name}
                  onPress={() => {
                    if (on) {
                      remove(i);
                    } else {
                      select(i);
                      agree(false);
                    }
                  }}
                  style={{
                    borderWidth: 1.5,
                    borderColor: on || pick === i ? t.green : t.line,
                    padding: 13,
                    gap: 6,
                    borderRadius: 18,
                  }}
                >
                  <View style={[row, { gap: 8 }]}>
                    <T weight="Heavy" size={15} style={{ flex: 1 }}>
                      {name}
                    </T>
                    {on ? (
                      <T size={13} color={t.green}>
                        Ready · Remove
                      </T>
                    ) : (
                      <Radio active={pick === i} />
                    )}
                  </View>
                  <T size={13} color={t.muted}>
                    {detail}
                  </T>
                </Tap>
              );
            })}
          {(!ready || quick) && (
            <>
              {requiresConsent && (
                <Tap
                  label="I understand and agree"
                  onPress={() => agree(!consent)}
                  style={[row, { gap: 10, minHeight: 48 }]}
                >
                  <View
                    style={[
                      center,
                      {
                        height: 23,
                        width: 23,
                        borderRadius: 7,
                        borderWidth: 1.5,
                        borderColor: t.green,
                        backgroundColor: consent ? t.green : "transparent",
                      },
                    ]}
                  >
                    {consent && <Check size={16} color={t.bg} />}
                  </View>
                  <T weight="Bold" size={14} style={{ flex: 1 }}>
                    I understand and agree to simulate{" "}
                    {index === 1
                      ? "notification access"
                      : "accessibility access"}
                    .
                  </T>
                </Tap>
              )}
              <Button
                title="Continue setup"
                disabled={
                  (quick && pick === null) || (requiresConsent && !consent)
                }
                onPress={() => {
                  if (!ready)
                    update({ state: "Permission needed", methods: [] });
                  set("ask");
                }}
              />
            </>
          )}
          {ready ? (
            <>
              <LinkButton
                label="Turn off"
                action={() => {
                  update({ state: "Not configured", methods: [] });
                  close();
                }}
              />
              <LinkButton label="Done" action={close} />
            </>
          ) : (
            <LinkButton label="Skip this feature" action={skip} />
          )}
        </>
      )}
    </Sheet>
  );
}
export const policy = "https://zeno.sahiltech.app/privacy";
const privacy = [
  [
    Database,
    "Local-first storage",
    "Your everyday financial records are stored locally.",
  ],
  [
    ShieldCheck,
    "No bank linking required",
    "Start tracking expenses without connecting your bank account.",
  ],
  [
    WifiOff,
    "Offline access",
    "Access your locally stored financial records even without an internet connection.",
  ],
  [
    SlidersHorizontal,
    "You're in control",
    "Choose which permissions and features you want to enable.",
  ],
] as const;
export function Privacy() {
  const t = useT(),
    [error, set] = useState(false);
  return (
    <View style={{ gap: 20 }}>
      {privacy.map(([Icon, title, desc], i) => (
        <Enter
          key={title}
          delay={i * 55}
          style={[row, { gap: 14, alignItems: "flex-start" }]}
        >
          <View
            style={[
              center,
              {
                width: 44,
                height: 44,
                borderRadius: 16,
                backgroundColor: t.soft,
              },
            ]}
          >
            <Icon color={t.green} size={23} />
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T weight="Heavy" size={17}>
              {title}
            </T>
            <T color={t.muted} size={15}>
              {desc}
            </T>
          </View>
        </Enter>
      ))}
      <View
        style={{
          backgroundColor: t.soft,
          padding: 16,
          borderRadius: 19,
          gap: 4,
        }}
      >
        <T color={t.muted} size={14}>
          Account authentication and subscription verification may require
          secure online services. Refer to the actual privacy policy for
          details.
        </T>
        <Tap
          style={[row, { minHeight: 44, gap: 7 }]}
          onPress={() => Linking.openURL(policy).catch(() => set(true))}
        >
          <T weight="Heavy" size={14} color={t.green}>
            Privacy Policy
          </T>
          <ExternalLink size={16} color={t.green} />
        </Tap>
        {error && (
          <T selectable size={14}>
            {policy}
          </T>
        )}
      </View>
    </View>
  );
}
