// Shared QuickAdd event system
// Allows the tab bar center button and walkthrough spotlight to trigger the QuickAdd modal in the Home screen

type QuickAddListener = (type?: "EXPENSE" | "INCOME" | "TRANSFER") => void;

const listeners = new Set<QuickAddListener>();
let pendingTriggerType: "EXPENSE" | "INCOME" | "TRANSFER" | null = null;

export function registerQuickAddListener(fn: QuickAddListener) {
  listeners.add(fn);
  if (pendingTriggerType) {
    const typeToOpen = pendingTriggerType;
    pendingTriggerType = null;
    fn(typeToOpen);
  }
  return () => {
    listeners.delete(fn);
  };
}

export function triggerQuickAdd(
  type: "EXPENSE" | "INCOME" | "TRANSFER" = "EXPENSE",
) {
  if (listeners.size === 0) {
    pendingTriggerType = type;
    return;
  }
  listeners.forEach((fn) => fn(type));
}
