export type ConsentStatus = "granted" | "withdrawn";

export type ConsentRecord = {
  purpose: string;
  title: string;
  description: string;
  category: "required" | "optional";
  status: ConsentStatus;
  grantedAt?: string;
  withdrawnAt?: string;
  policyVersion: string;
  source: string;
};

export type PrivacyRequestType =
  | "access"
  | "correct"
  | "delete"
  | "withdraw"
  | "question"
  | "complaint"
  | "other";

export type PrivacyRequestStatus =
  | "submitted"
  | "under_review"
  | "needs_information"
  | "resolved"
  | "rejected";

export type PrivacyRequest = {
  id: string;
  type: PrivacyRequestType;
  subject: string;
  description: string;
  status: PrivacyRequestStatus;
  createdAt: string;
  updatedAt: string;
  responseNotes?: string;
};

export type NomineeRelationship =
  | "Spouse"
  | "Parent"
  | "Child"
  | "Sibling"
  | "Legal Representative"
  | "Other";

export type NomineeRecord = {
  name: string;
  relationship: NomineeRelationship | string;
  email: string;
  phone: string;
  specialInstructions?: string;
  registeredAt: string;
  updatedAt: string;
};

export type PrivacyAction =
  | "notice_shown"
  | "consent_granted"
  | "consent_withdrawn"
  | "data_export_requested"
  | "data_export_completed"
  | "deletion_requested"
  | "deletion_completed"
  | "privacy_request_created"
  | "privacy_request_resolved"
  | "nominee_updated";

export type PrivacyAuditEvent = {
  id: string;
  action: PrivacyAction;
  timestamp: string;
  details?: Record<string, string | number | boolean>;
};

export type PolicyVersionInfo = {
  version: string;
  effectiveDate: string;
  summary: string;
};

export const CURRENT_POLICY_VERSION: PolicyVersionInfo = {
  version: "v2.0",
  effectiveDate: "December 7, 2026",
  summary:
    "Comprehensive update covering Supabase Auth, Zeno Moments, Smart Renewals, Accounts & Wallet, local Zeno AI, voice entry, Sentry/PostHog/Expo disclosures, and DPDP Act 2023 / Rules 2025 alignment.",
};

export const CURRENT_TERMS_VERSION: PolicyVersionInfo = {
  version: "v2.0",
  effectiveDate: "December 7, 2026",
  summary:
    "Comprehensive Terms & Conditions covering eligibility, financial disclaimers, Smart Auto-Track, Quick Add, Zeno Moments, Zeno Plus & promotional access, and Indian governing law.",
};

export const LEGAL_METADATA = {
  appName: "Zeno Finance",
  developerIdentifier: "sahilpvt (Zeno Finance)",
  androidPackage: "com.sahilmulla.pocketflow",
  officialDomain: "https://zeno.sahiltech.app",
  plannedUrls: {
    privacy: "https://zeno.sahiltech.app/privacy",
    terms: "https://zeno.sahiltech.app/terms",
    deleteAccount: "https://zeno.sahiltech.app/delete-account",
  },
} as const;

export const PRIVACY_CONTACT = {
  name: "Zeno Privacy & Grievance Contact",
  email: "privacy@zeno.app",
  role: "Privacy & Grievance Contact",
  address: "India",
};

