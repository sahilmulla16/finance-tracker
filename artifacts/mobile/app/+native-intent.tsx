export function redirectSystemPath({
  path,
}: {
  path: string;
  initial: boolean;
}): string {
  try {
    const normalized = path.trim();
    if (normalized.startsWith("zeno://budgets")) {
      return "/(tabs)/budgets";
    }
    if (normalized.startsWith("zeno://spending")) {
      return "/(tabs)/expenses";
    }
    if (normalized.startsWith("zeno://ai")) {
      const qIdx = normalized.indexOf("?");
      const query = qIdx >= 0 ? normalized.slice(qIdx) : "";
      return `/(tabs)/ai${query}`;
    }
    if (normalized.startsWith("zeno://subscriptions")) {
      const rest = normalized.slice("zeno://subscriptions".length);
      return rest && rest !== "/" ? `/subscriptions${rest}` : "/subscriptions";
    }
  } catch {
    // Fall through to default Expo Router path handling
  }
  return path;
}
