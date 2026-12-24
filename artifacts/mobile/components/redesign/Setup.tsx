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
import { Sheet, LinkButton, Meter } from "./Widgets";
export const features = [
  {
    label: "Quick Add",
    desc: "Log an expense in seconds.",
    icon: Zap,
    permission: "Choose a shortcut",
    detail: "Optional. Enable anytime in Settings.",
  },
  {
    label: "Smart Auto-Track",
    desc: "Auto-capture payment alerts.",
    icon: ScanLine,
    permission: "Notification Access",
    detail:
      "Reads supported payment notifications locally to record expenses. Revoke anytime in Android settings.",
  },
  {
    label: "Zeno Moments",
    desc: "Smart spending nudges.",
    icon: MessagesSquare,
    permission: "Display Over Other Apps",
    detail:
      "Shows contextual floating spending messages over other apps. Optional.",
  },
  {
    label: "Notifications",
    desc: "Budget alerts & reminders.",
    icon: BellRing,
    permission: "Notification permission",
    detail:
      "Sends budget alerts and bill reminders. Does not read other apps' notifications.",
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
  const readyCount = p.features.filter((f) => f.state === "Ready").length;
  const totalCount = features.length;
  const fraction = totalCount > 0 ? readyCount / totalCount : 0;

  return (
    <View style={{ gap: 11 }}>
      {/* Setup progress card */}
      <View
        style={{
          padding: 15,
          borderRadius: 20,
          backgroundColor: t.soft,
          borderWidth: 1,
          borderColor: readyCount === totalCount ? t.green : t.line,
          gap: 10,
        }}
      >
        <View style={[row, { justifyContent: "space-between", alignItems: "center" }]}>
          <T size={14} weight="Heavy" color={t.ink}>
            Setup progress
          </T>
          <View
            style={{
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: 12,
              backgroundColor: readyCount === totalCount ? t.green : t.card,
            }}
          >
            <T
              size={12}
              weight="Heavy"
              color={readyCount === totalCount ? t.bg : t.green}
            >
              {readyCount} of {totalCount} ready
            </T>
          </View>
        </View>
        <Meter height={7} initial={0} fraction={fraction} />
        <T size={12.5} color={t.muted}>
          {readyCount === totalCount
            ? "Everything is set up. You're ready to launch Zeno."
            : "Recommended — enable these so Zeno tracks and guides you automatically."}
        </T>
      </View>

      {features.map(({ label, desc, icon: Icon }, i) => {
        let s = p.features[i].state,
          ready = s === "Ready",
          action = ready
            ? "Manage"
            : s === "Permission needed"
              ? "Continue"
              : "Setup";
        return (
          <Enter key={label} delay={i * 45}>
            <Tap
              label={action + " " + label}
              onPress={() => open(i)}
              style={{
                gap: 6,
                paddingVertical: 13,
                paddingHorizontal: 15,
                backgroundColor: t.card,
                borderRadius: 20,
                borderWidth: ready ? 1.5 : 1,
                borderColor: ready ? t.green : t.line,
              }}
            >
              <View style={[row, { gap: 11 }]}>
                <View
                  style={[
                    center,
                    {
                      width: 36,
                      height: 36,
                      borderRadius: 12,
                      backgroundColor: ready ? t.button : t.soft,
                    },
                  ]}
                >
                  {ready ? (
                    <Check color={t.buttonText} size={18} strokeWidth={2.5} />
                  ) : (
                    <Icon color={t.green} size={19} />
                  )}
                </View>
                <View style={{ flex: 1, gap: 1 }}>
                  <T weight="Heavy" size={16}>
                    {label}
                  </T>
                  <T size={13} color={t.muted} numberOfLines={1}>
                    {desc}
                  </T>
                </View>
                <View style={[row, { gap: 3 }]}>
                  <T
                    size={13}
                    weight="Heavy"
                    color={ready ? t.green : t.muted}
                  >
                    {ready ? "Ready" : action}
                  </T>
                  <ChevronRight size={15} color={ready ? t.green : t.muted} />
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
                    minHeight: 38,
                    borderRadius: 19,
                    gap: 5,
                  },
                ]}
              >
                <T size={13} weight="Bold" color={t.green}>
                  Preview Moments
                </T>
                <ChevronRight size={14} color={t.green} />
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
