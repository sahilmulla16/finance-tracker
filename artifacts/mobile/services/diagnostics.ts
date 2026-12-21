const REDACTED = "[REDACTED]";

let diagnosticsConsentResolved = false;
let diagnosticsConsentGranted = false;

const SENSITIVE_KEY_PATTERNS = [
  "amount",
  "balance",
  "merchant",
  "description",
  "notes",
  "accountnumber",
  "account_number",
  "accountid",
  "account_id",
  "cardlast4",
  "card_last4",
  "vpa",
  "upi",
  "sms",
  "body",
  "password",
  "token",
  "otp",
  "email",
  "phone",
  "address",
  "authorization",
  "cookie",
  "secret",
  "transcript",
  "notification",
  "rawtext",
  "raw_text",
  "credentials",
  "ifsc",
  "iban",
  "nominee",
  "profilename",
  "profile_name",
  "displayname",
  "display_name",
] as const;

function isSensitiveKey(key: string): boolean {
  const normalized = key.toLowerCase();
  if (normalized === "name" || normalized === "username" || normalized === "ip_address") {
    return true;
  }
  return SENSITIVE_KEY_PATTERNS.some((pattern) => normalized.includes(pattern));
}

export function scrubSensitiveText(input: string): string {
  if (!input) return input;
  return input
    // Bearer / JWT tokens
    .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
    .replace(/\beyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\b/g, REDACTED)
    // Email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, REDACTED)
    // UPI VPAs (e.g., name@okicici)
    .replace(/\b[a-zA-Z0-9._-]+@[a-zA-Z]{3,}\b/g, REDACTED)
    // Currency amounts (₹, Rs., INR, $, €, £)
    .replace(/(?:₹|Rs\.?|INR|\$|€|£)\s*[0-9,]+(?:\.[0-9]{1,2})?/gi, REDACTED)
    // Long digit sequences (phone numbers, bank accounts, OTPs >= 6 digits)
    .replace(/\b\d{6,18}\b/g, REDACTED);
}

export function scrubSensitiveValue(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (depth > 6) return REDACTED;

  if (typeof value === "string") {
    return scrubSensitiveText(value);
  }

  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => scrubSensitiveValue(item, depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(k)) {
        out[k] = REDACTED;
      } else {
        out[k] = scrubSensitiveValue(v, depth + 1);
      }
    }
    return out;
  }

  return REDACTED;
}

export function isDiagnosticsEnabled(): boolean {
  return diagnosticsConsentResolved && diagnosticsConsentGranted;
}

export function isDiagnosticsConsentResolved(): boolean {
  return diagnosticsConsentResolved;
}

export function setDiagnosticsConsent(granted: boolean): void {
  diagnosticsConsentResolved = true;
  diagnosticsConsentGranted = Boolean(granted);

  try {
    // Dynamic require so pure Node unit tests work without native Sentry runtime
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sentry = require("@sentry/react-native");
    const client = Sentry.getClient?.();
    if (client && typeof client.getOptions === "function") {
      const opts = client.getOptions();
      if (opts) {
        opts.enabled = diagnosticsConsentGranted;
      }
    }
    if (!diagnosticsConsentGranted) {
      Sentry.setUser?.(null);
      Sentry.getCurrentScope?.()?.clear?.();
    }
  } catch {
    // Safe fallback in test environments
  }
}

export function resetDiagnosticsState(): void {
  diagnosticsConsentResolved = false;
  diagnosticsConsentGranted = false;
}

export function scrubSentryEvent<T extends Record<string, any>>(event: T): T | null {
  if (!isDiagnosticsEnabled()) {
    return null;
  }

  const scrubbed: Record<string, any> = { ...event };

  // Strip user PII completely
  if (scrubbed.user) {
    delete scrubbed.user;
  }

  // Strip request headers, cookies, and body data
  if (scrubbed.request) {
    const reqCopy = { ...scrubbed.request };
    delete reqCopy.headers;
    delete reqCopy.cookies;
    delete reqCopy.data;
    if (typeof reqCopy.url === "string") {
      reqCopy.url = scrubSensitiveText(reqCopy.url);
    }
    scrubbed.request = reqCopy;
  }

  if (typeof scrubbed.message === "string") {
    scrubbed.message = scrubSensitiveText(scrubbed.message);
  }

  if (scrubbed.exception?.values && Array.isArray(scrubbed.exception.values)) {
    scrubbed.exception = {
      ...scrubbed.exception,
      values: scrubbed.exception.values.map((ex: any) => ({
        ...ex,
        value: typeof ex?.value === "string" ? scrubSensitiveText(ex.value) : ex?.value,
      })),
    };
  }

  if (scrubbed.extra) {
    scrubbed.extra = scrubSensitiveValue(scrubbed.extra);
  }

  if (scrubbed.contexts) {
    scrubbed.contexts = scrubSensitiveValue(scrubbed.contexts);
  }

  if (scrubbed.tags) {
    scrubbed.tags = scrubSensitiveValue(scrubbed.tags);
  }

  if (Array.isArray(scrubbed.breadcrumbs)) {
    scrubbed.breadcrumbs = scrubbed.breadcrumbs
      .map((b: any) => scrubSentryBreadcrumb(b))
      .filter(Boolean);
  }

  return scrubbed as T;
}

export function scrubSentryBreadcrumb<T extends Record<string, any>>(
  breadcrumb: T,
): T | null {
  if (!isDiagnosticsEnabled()) {
    return null;
  }

  const scrubbed: Record<string, any> = { ...breadcrumb };
  if (typeof scrubbed.message === "string") {
    scrubbed.message = scrubSensitiveText(scrubbed.message);
  }
  if (scrubbed.data) {
    scrubbed.data = scrubSensitiveValue(scrubbed.data);
  }
  return scrubbed as T;
}
