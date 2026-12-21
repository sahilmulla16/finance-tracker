export interface LegalSection {
  number: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

export const PRIVACY_POLICY_SECTIONS: LegalSection[] = [
  {
    number: "1",
    title: "Introduction",
    paragraphs: [
      "This Privacy Policy explains how Zeno Finance (\"Zeno\", \"we\", \"us\", or \"our\"), published by developer sahilpvt (Android package: com.sahilmulla.pocketflow), collects, uses, stores, shares, and protects personal data when you use the Zeno mobile application.",
      "Zeno is engineered as a local-first personal finance application: your financial ledger, budgets, goals, and subscriptions are stored primarily on your device, while specific online services are used for authentication, promotional entitlement checks, app updates, crash diagnostics, and opt-in product analytics.",
      "This policy is drafted in alignment with currently applicable Indian law (Information Technology Act, 2000 and SPDI Rules, 2011), Google Play User Data policies, and the Digital Personal Data Protection Act, 2023 (\"DPDP Act\") and DPDP Rules, 2025 (whose substantive obligations are scheduled to commence on 13 May 2027).",
    ],
  },
  {
    number: "2",
    title: "Information We Process",
    paragraphs: [
      "Depending on the features you use, Zeno processes the following categories of information:",
    ],
    bullets: [
      "Account & Identity Data: Email address, Supabase user ID, display name, session tokens, OTP verification state, and profile photo (stored locally).",
      "User-Entered Financial Data: Bank/cash/card account labels, account holder labels, opening and current balances, credit limits, last 4 card digits, billing/statement/due dates, expense/income/transfer entries, categories, budgets, saving goals, and recurring subscription schedules.",
      "Onboarding & Preferences: Selected financial goals, challenges, target timelines, currency, monthly budget, theme, language, and notification settings.",
      "Notification-Derived Transaction Alerts: When Smart Auto-Track is enabled, notification text from supported banking, UPI, and SMS notification alerts (filtered to exclude OTPs and promotional messages).",
      "Third-Party Data Entered by You: Nominee contact details (name, relationship, email/phone, instructions) and counterparty/merchant names in transactions.",
      "Technical, Diagnostic & Analytics Data: Device/OS metadata, crash stack traces, diagnostic logs, and session replays (via Sentry), plus opt-in non-financial usage event counts (via PostHog) and OTA update checks (via Expo Updates).",
    ],
  },
  {
    number: "3",
    title: "How We Use Your Information",
    paragraphs: [
      "We process personal data strictly for defined purposes:",
    ],
    bullets: [
      "Core Personal Finance Management: Recording transactions, computing balances, tracking budgets, managing saving goals, and calculating Smart Renewals.",
      "Authentication & Entitlements: Verifying your identity via email OTP and checking server-side promotional or waitlist access.",
      "Automation & Convenience: Detecting payment notifications locally (Smart Auto-Track), launching Quick Add via 2x Volume Down, and displaying Zeno Moments.",
      "On-Device Assistant & Voice Entry: Answering financial queries locally via Zeno AI and converting spoken expense commands into text via device speech recognition.",
      "Stability & Improvement: Diagnosing crashes/errors (Sentry), delivering app updates (Expo Updates), and measuring opt-in feature usage without financial values (PostHog).",
    ],
  },
  {
    number: "4",
    title: "Lawful Grounds and Consent",
    paragraphs: [
      "Where required under applicable law, we process your personal data based on your explicit consent (such as enabling Android permissions, onboarding choices, or opting into analytics) or to provide the features and account services you request.",
      "You can review and withdraw optional consents inside Profile -> Privacy & Data -> Privacy Consents. Note that Zeno's in-app preference center is an internal consent control and is not a registered Consent Manager under the DPDP Act.",
      "Both Product Analytics (PostHog) and Crash Diagnostics (Sentry) are disabled by default and gated on your explicit consent; no analytics events or crash diagnostics are transmitted unless you opt in.",
    ],
  },
  {
    number: "5",
    title: "Local Financial Data Storage",
    paragraphs: [
      "Your financial ledger, accounts, transactions, budgets, saving goals, recurring subscriptions, privacy requests, and nominee records are stored locally on your device inside the application sandbox (using AsyncStorage backed by Android SQLite tables RKStorage / AsyncStorage).",
      "Security Distinction: Local financial records and preferences stored in AsyncStorage/SQLite are protected by your operating system's application sandbox, but they are NOT encrypted at the application database level. By contrast, authentication session tokens are stored in hardware-backed encrypted storage via Expo SecureStore (Android Keystore / iOS Keychain) where supported.",
    ],
  },
  {
    number: "6",
    title: "Account and Authentication Information",
    paragraphs: [
      "If you sign in with your email address, Zeno uses Supabase Auth to send a one-time verification code (OTP) and manage your authenticated session. Zeno also queries Supabase and the Zeno API server to evaluate profile details and promotional/waitlist entitlements.",
      "You may also use Zeno in local guest mode without creating an online account, in which case authentication data is not transmitted to Supabase.",
    ],
  },
  {
    number: "7",
    title: "Smart Auto-Track and Transaction Detection",
    paragraphs: [
      "If you grant Android Notification Access (BIND_NOTIFICATION_LISTENER_SERVICE) and enable Smart Auto-Track, Zeno listens to incoming system notifications from supported payment, banking, and messaging apps solely on your device.",
      "Scope & Filtering: Zeno does NOT declare or use Android READ_SMS or RECEIVE_SMS permissions. All notification parsing runs locally using on-device pattern matching. OTPs, promotional messages, collect requests, and unrelated notifications are filtered out and discarded. Short-lived deduplication hashes (retained ~10 minutes) prevent duplicate entries, and raw notification text is not transmitted to external servers.",
      "Note: In debug/development builds, local Android system logs (logcat) may record parsed event metadata for troubleshooting.",
    ],
  },
  {
    number: "8",
    title: "Accessibility Services and Quick Add",
    paragraphs: [
      "Zeno offers an optional Android Accessibility Service solely to detect a rapid double-press of the physical Volume Down key (KEYCODE_VOLUME_DOWN within 50-400 ms) to launch the Quick Add expense entry overlay.",
      "Technical Scope: Zeno's Accessibility configuration (accessibility_service_config.xml) sets accessibilityEventTypes to empty, requests only flagRequestFilterKeyEvents, and does NOT declare canRetrieveWindowContent. Zeno does not read screen content, capture passwords, or perform automated UI gestures. Key events are processed ephemerally in memory and never stored or transmitted.",
      "Alternatives: If you decline Accessibility permission, you can still use Quick Add via the in-app '+' button, Android Quick Settings tile, or launcher shortcut.",
    ],
  },
  {
    number: "9",
    title: "Zeno Moments and Background Operation",
    paragraphs: [
      "Zeno Moments evaluates your local transactions, budgets, credit card due dates, and active subscriptions on your device to display contextual insights and reminders—including floating overlays (if SYSTEM_ALERT_WINDOW is granted) and periodic background checks via Android AlarmManager.",
      "Privacy Controls: Floating overlays respect quiet hours, cooldown intervals, lock-screen suppression (never shown while device is locked), and an optional 'Mask Amounts' setting. Scheduled Renewal Reminders and Upcoming Commitments reflect upcoming schedules, not completed charges.",
    ],
  },
  {
    number: "10",
    title: "Zeno AI, Chat and Voice Entry",
    paragraphs: [
      "Zeno AI Chat: Conversation queries and financial insights are processed 100% locally on your device using Zeno's built-in deterministic intelligence engine. Your chat messages and financial summaries are NOT sent to external LLM providers such as OpenAI, Anthropic, or Google Gemini.",
      "Voice Expense Entry: When you tap the microphone (RECORD_AUDIO permission), Zeno delegates speech-to-text recognition to your device's operating system SpeechRecognizer service (such as Google Speech Services on Android), which may process audio via your OS provider's cloud unless offline speech packs are configured. Zeno does not record or store raw audio files.",
    ],
  },
  {
    number: "11",
    title: "Wallet, Credit Cards and Financial Features",
    paragraphs: [
      "Zeno's Accounts & Wallet, Credit Card summaries, Saving Goals, Budgets, and Smart Renewals operate exclusively on records you enter or approve on your device.",
      "Zeno does NOT connect directly to your bank via Open Banking/Account Aggregator APIs, does NOT hold funds or execute payments, and never collects or stores full card numbers, CVVs, banking passwords, UPI PINs, or OTPs.",
    ],
  },
  {
    number: "12",
    title: "Subscription Purchases and Premium Services",
    paragraphs: [
      "Zeno offers free core tracking alongside Zeno Plus features and server-evaluated promotional access (such as early waitlist rewards or welcome trials stored in Supabase user_entitlements).",
      "Current Billing Status: In the current mobile build, Zeno Plus plan selection is locally simulated for preview/testing without an active Google Play Billing SDK integration. When Google Play Billing is enabled in a future release, payment processing will be handled by Google Play and this policy will be updated accordingly.",
    ],
  },
  {
    number: "13",
    title: "Analytics, Diagnostics and Advertising",
    paragraphs: [
      "Zeno does NOT include any third-party advertising SDKs and does NOT sell your personal data.",
      "Product Analytics (PostHog): Opt-in only (disabled by default, with automatic exception/rejection autocapture disabled). When enabled, Zeno sends strictly allowlisted non-financial event names and your pseudonymous user ID; transaction amounts, balances, merchant names, and chat contents are explicitly excluded.",
      "Crash Diagnostics (Sentry): Opt-in only (disabled by default until Diagnostics consent is granted). Session replay, default PII collection, and remote log streaming are disabled. When enabled, outbound crash events and breadcrumbs are scrubbed to remove authentication credentials, transaction amounts, merchant names, account identifiers, and notification/SMS contents.",
    ],
  },
  {
    number: "14",
    title: "Third-Party Services and Data Sharing",
    paragraphs: [
      "We share limited data only with infrastructure providers necessary to operate Zeno:",
    ],
    bullets: [
      "Supabase (Authentication & Postgres Database): Email address, user ID, display name, and promotional entitlements.",
      "Zeno API Server (artifacts/api-server): Verifies Supabase JWTs to evaluate promotional/welcome entitlements.",
      "Sentry (Opt-In Crash Diagnostics): Scrubbed crash stack traces and device/OS metadata only when Diagnostics consent is granted (session replay and default PII disabled).",
      "PostHog (Opt-In Product Analytics): Sanitized non-financial feature events and pseudonymous user ID.",
      "Expo Updates (u.expo.dev): App bundle/runtime version checks for over-the-air updates.",
      "Operating System Speech Service: Spoken audio during optional Voice Expense Entry.",
    ],
  },
  {
    number: "15",
    title: "International Data Processing",
    paragraphs: [
      "While your financial ledger resides on your device in India (or your local region), external providers—including Sentry (US ingest), PostHog (US cloud), Expo (global CDN), and Supabase (configured cloud region)—may process technical, authentication, or telemetry data outside India.",
      "Under Section 16 of the DPDP Act (upon commencement), cross-border transfers remain permitted except to countries or territories restricted by Central Government notification.",
    ],
  },
  {
    number: "16",
    title: "Data Security",
    paragraphs: [
      "We apply reasonable technical safeguards including TLS encryption in transit for API/auth calls, hardware-backed SecureStore encryption for authentication tokens, Supabase Row Level Security (RLS) policies, and strict analytics property allowlists.",
      "No system is 100% immune to risk. You are encouraged to protect your device with a screen lock and Zeno's biometric app/balance locks.",
    ],
  },
  {
    number: "17",
    title: "Data Retention",
    paragraphs: [
      "Local Financial Data: Retained on your device until you edit it, delete it, wipe app data, or uninstall Zeno.",
      "Account & Entitlement Records: Retained in Supabase for as long as your account remains active or as required to resolve entitlements/legal obligations.",
      "Diagnostic & Analytics Data: Retained according to Sentry and PostHog project retention policies; dedup notification hashes are automatically pruned after 10 minutes.",
    ],
  },
  {
    number: "18",
    title: "Backup and Restoration",
    paragraphs: [
      "Manual Exports: When you export JSON or CSV backups, Zeno generates plaintext files in your device cache for you to share or store. Protect exported files securely.",
      "Android OS Backups: Zeno's Android configuration excludes primary financial databases (RKStorage / AsyncStorage) from Google Drive cloud-backup, though Android device-to-device cable/local transfer rules currently permit transferring those databases when moving to a new phone.",
    ],
  },
  {
    number: "19",
    title: "Account Deletion and Data Erasure",
    paragraphs: [
      "Local Erasure: You can erase local financial data via Profile -> Privacy & Data -> Delete My Data. Note that a few auxiliary local keys (recurring payments, monthly budget, accessibility flag, guest session) and cloud Supabase records are not yet automatically purged by the in-app wipe button.",
      "Cloud Account Deletion: Self-service backend deletion of your Supabase auth account is not yet automated in-app. To request complete deletion of your Supabase account and entitlement records, email privacy@zeno.app from your registered email address.",
      "Uninstalling Zeno removes local app data from your device (subject to any manual backups you exported), and does not by itself cancel any future store-managed subscription.",
    ],
  },
  {
    number: "20",
    title: "Children's Privacy and Eligibility",
    paragraphs: [
      "Zeno Finance is intended strictly for individuals aged 18 years and older. We do not knowingly collect personal data from children under 18. During onboarding, users must confirm they are 18 or older without submitting dates of birth or identity documents, and users selecting Under 18 are blocked from continuing.",
      "If you believe a minor under 18 has provided personal data to Zeno, please contact privacy@zeno.app so we can promptly delete it.",
    ],
  },
  {
    number: "21",
    title: "Your Privacy Rights",
    paragraphs: [
      "Subject to applicable law (including DPDP Act Sections 11-14 upon commencement), you may exercise:",
    ],
    bullets: [
      "Right to Access & Data Portability: View stored categories in Privacy Inventory and export a JSON/CSV archive.",
      "Right to Correction & Updating: Edit accounts, transactions, goals, subscriptions, and profile details directly.",
      "Right to Erasure: Wipe local data in-app or request cloud account deletion via privacy@zeno.app.",
      "Right to Withdraw Consent: Toggle optional consents in Privacy Consents or revoke Android permissions in OS Settings.",
      "Right to Nominate (DPDP Section 14): Register a nominee in Privacy & Data to exercise your personal data rights in the event of death or incapacity. This is NOT a bank nominee or financial inheritance instrument, and proof of identity/incapacity will be required upon exercise.",
      "Right to Grievance Redressal: Submit concerns via our Privacy Contact below.",
    ],
  },
  {
    number: "22",
    title: "Personal Data Breaches",
    paragraphs: [
      "We maintain an internal incident response protocol for security events affecting user data under our control. Where a personal data breach occurs that is subject to statutory reporting, we will notify the Data Protection Board of India and affected users in accordance with applicable Indian law (including CERT-In timelines and DPDP Rule 7 obligations—without delay and detailed Board reporting within 72 hours once in force).",
    ],
  },
  {
    number: "23",
    title: "Changes to This Privacy Policy",
    paragraphs: [
      "We may update this Privacy Policy as Zeno evolves or legal requirements take effect. Material changes will be reflected by an updated version number and effective date in the app, and where required by law we will seek renewed consent.",
    ],
  },
  {
    number: "24",
    title: "Contact and Grievance Redressal",
    paragraphs: [
      "Important Note on In-App Requests: Currently, requests logged in the 'Privacy Requests' screen are stored locally on your device as a personal log and are NOT automatically transmitted to our support inbox. To reach us directly for access, deletion, or grievance redressal, please email us:",
      "Privacy & Grievance Contact: Zeno Privacy & Grievance Contact (Developer: sahilpvt) | Email: privacy@zeno.app | Jurisdiction: India.",
      "We aim to acknowledge privacy inquiries promptly and resolve grievances within 30 days (and within the statutory 90-day maximum under DPDP Rules once effective). If unresolved, you may escalate to the Data Protection Board of India once operational.",
    ],
  },
  {
    number: "25",
    title: "Policy Version and Effective Date",
    paragraphs: [
      "Privacy Policy Version: v2.0 | Effective Date: December 7, 2026.",
    ],
  },
];

export const TERMS_AND_CONDITIONS_SECTIONS: LegalSection[] = [
  {
    number: "1",
    title: "Introduction and Acceptance",
    paragraphs: [
      "These Terms & Conditions (\"Terms\") govern your access to and use of the Zeno Finance mobile application (\"Zeno\", \"App\"), developed and published by sahilpvt (Android package: com.sahilmulla.pocketflow).",
      "By downloading, accessing, or using Zeno, you agree to be bound by these Terms. If you do not agree, please discontinue use and uninstall the App.",
    ],
  },
  {
    number: "2",
    title: "Application Eligibility",
    paragraphs: [
      "Zeno is intended for individuals who are at least 18 years of age and legally capable of entering into a binding agreement under applicable Indian law.",
    ],
  },
  {
    number: "3",
    title: "User Account Responsibilities",
    paragraphs: [
      "You may use Zeno in local guest mode or sign in via email OTP (powered by Supabase Auth). You are responsible for maintaining access to your email account, securing your device, and ensuring any information you provide is accurate.",
    ],
  },
  {
    number: "4",
    title: "Description of Zeno's Services",
    paragraphs: [
      "Zeno is a personal finance tracking, budgeting, goal-planning, subscription reminder, and on-device financial insight application designed for personal informational use.",
    ],
  },
  {
    number: "5",
    title: "Personal Finance Management Functionality",
    paragraphs: [
      "Zeno allows you to log expenses, income, and transfers, categorize spending, set monthly and category budgets, monitor recurring payments, and view local financial summaries.",
    ],
  },
  {
    number: "6",
    title: "User-Entered Financial Information",
    paragraphs: [
      "You retain ownership of the financial records you enter into Zeno. Because calculations depend on the completeness and accuracy of your entries, you are responsible for reviewing and correcting your records.",
    ],
  },
  {
    number: "7",
    title: "Automatic Transaction Detection Limitations",
    paragraphs: [
      "Smart Auto-Track parses supported banking and UPI notifications locally on your device. Notification formats vary across banks and payment apps; therefore, Zeno may occasionally miss a transaction, misidentify a merchant or category, or require manual review and correction.",
    ],
  },
  {
    number: "8",
    title: "Accounts, Wallet and Credit Card Management",
    paragraphs: [
      "Accounts, wallets, debit cards, and credit cards in Zeno are user-entered ledger representations. Zeno does NOT connect to live bank APIs, does NOT verify real-time bank balances, and does NOT initiate bank transfers or credit card bill payments.",
    ],
  },
  {
    number: "9",
    title: "Saving Goals and Financial Projections",
    paragraphs: [
      "Saving Goals, daily averages, and progress indicators are illustrative tracking tools based on your inputs. Zeno does not hold your savings or guarantee that you will reach any financial target.",
    ],
  },
  {
    number: "10",
    title: "Smart Renewals and Reminders",
    paragraphs: [
      "Smart Renewals tracks recurring schedules and displays upcoming commitments and reminders based on dates and amounts you configure or confirm. Reminders are informational aids only; you remain solely responsible for paying, cancelling, or managing third-party subscriptions on time.",
    ],
  },
  {
    number: "11",
    title: "Zeno AI and Informational Insights",
    paragraphs: [
      "Zeno AI runs locally on your device to summarize your tracked data and answer financial questions. Generated responses are informational only—not personalized financial, tax, investment, or legal advice—and may not account for unrecorded expenses or external obligations.",
    ],
  },
  {
    number: "12",
    title: "Native Android Permissions",
    paragraphs: [
      "Optional features require Android OS permissions: Notification Access (Smart Auto-Track), Accessibility Service (2x Volume Down Quick Add shortcut), Display Over Other Apps (Zeno Moments floating overlay), Microphone (Voice Expense Entry), Notifications (reminders), and Biometrics (app/balance lock). You may grant or revoke any permission in Android Settings at any time.",
    ],
  },
  {
    number: "13",
    title: "Zeno Moments and Background Features",
    paragraphs: [
      "With your permissions, Zeno Moments may run background evaluations (via Android AlarmManager and Notification Listener) to surface contextual insights and renewal reminders. You can customize quiet hours, masking, and overlay settings in Zeno Moments preferences.",
    ],
  },
  {
    number: "14",
    title: "Free and Premium Features",
    paragraphs: [
      "Core expense tracking and local accounting features are available free of charge. Certain advanced features or extended benefits may be designated as Zeno Plus.",
    ],
  },
  {
    number: "15",
    title: "Zeno Plus Subscriptions",
    paragraphs: [
      "Zeno Plus plans (monthly and annual) are displayed in-app. In the current application version, in-app paid checkout is locally simulated and not yet connected to live Google Play Billing.",
    ],
  },
  {
    number: "16",
    title: "Promotional Premium Access",
    paragraphs: [
      "Eligible users may receive complimentary promotional premium access (such as early waitlist rewards or welcome access evaluated via Supabase and the Zeno API server). Promotional grants are non-transferable, may expire after their stated period, and do NOT constitute an automatically renewing paid subscription unless you separately subscribe through an official store checkout.",
    ],
  },
  {
    number: "17",
    title: "Billing, Renewal and Cancellation",
    paragraphs: [
      "Once live Google Play Billing is enabled in a future release, recurring Zeno Plus subscriptions will be billed and managed through your Google Play account according to Play Store auto-renewal terms, and may be cancelled at any time via Google Play Subscriptions.",
    ],
  },
  {
    number: "18",
    title: "Refunds and Google Play Purchase Policies",
    paragraphs: [
      "Purchases processed through Google Play are subject to Google Play's refund and billing policies. For locally simulated preview states in pre-billing builds, no real monetary charge occurs.",
    ],
  },
  {
    number: "19",
    title: "Acceptable Use",
    paragraphs: [
      "You agree not to reverse engineer, tamper with, abuse, automate unauthorized access to Zeno's backend APIs, or use the App for any unlawful purpose.",
    ],
  },
  {
    number: "20",
    title: "Intellectual Property and Mascot Ownership",
    paragraphs: [
      "All software, UI designs, trademarks, and original Zeno mascot artwork/animations remain the intellectual property of the developer (sahilpvt). You are granted a limited, non-exclusive, non-transferable license for personal use of the App.",
    ],
  },
  {
    number: "21",
    title: "Local Data, Backups and Device Responsibilities",
    paragraphs: [
      "Because Zeno stores financial records primarily on your device, loss of your device, clearing app storage, or uninstalling the App without an exported backup may result in permanent loss of local financial data. You are responsible for maintaining and securing your own exported backups.",
    ],
  },
  {
    number: "22",
    title: "Account Suspension and Termination",
    paragraphs: [
      "We reserve the right to suspend or terminate online authentication or promotional entitlements if we detect fraud, abuse, or violation of these Terms.",
    ],
  },
  {
    number: "23",
    title: "Account Deletion",
    paragraphs: [
      "Deleting local data in-app does not automatically delete your cloud authentication profile or cancel external store subscriptions. To request deletion of your Supabase account and entitlement data, contact privacy@zeno.app.",
    ],
  },
  {
    number: "24",
    title: "Service Availability and Modifications",
    paragraphs: [
      "We may update, modify, or discontinue features (including via Expo over-the-air updates) to improve stability, security, or compliance.",
    ],
  },
  {
    number: "25",
    title: "Financial Information Disclaimer",
    paragraphs: [
      "Zeno is a personal finance tracking tool only. Zeno is NOT a bank, NBFC, payment aggregator, or registered financial advisor, does NOT hold funds or execute transactions, and does NOT guarantee financial savings or outcomes. Always verify critical figures against your official bank statements.",
    ],
  },
  {
    number: "26",
    title: "Limitations of Liability",
    paragraphs: [
      "To the maximum extent permitted by applicable law, Zeno and its developer shall not be liable for indirect, incidental, or consequential damages, missed bill payments, or financial decisions made in reliance on App estimates or auto-detected entries.",
    ],
  },
  {
    number: "27",
    title: "Applicable Consumer and Statutory Rights",
    paragraphs: [
      "Nothing in these Terms excludes, restricts, or overrides any non-waivable consumer protection rights or statutory data protection rights available to you under Indian law.",
    ],
  },
  {
    number: "28",
    title: "Governing Law and Dispute Resolution",
    paragraphs: [
      "These Terms are governed by and construed in accordance with the laws of India. Any disputes arising out of or relating to these Terms or the App shall be subject to the jurisdiction of competent courts in India.",
    ],
  },
  {
    number: "29",
    title: "Changes to These Terms",
    paragraphs: [
      "We may revise these Terms from time to time. Continued use of Zeno after updated Terms take effect constitutes acceptance of the revised Terms.",
    ],
  },
  {
    number: "30",
    title: "Developer Contact Information",
    paragraphs: [
      "Developer: sahilpvt (Zeno Finance) | Email: privacy@zeno.app | Jurisdiction: India.",
    ],
  },
  {
    number: "31",
    title: "Effective Date and Version",
    paragraphs: [
      "Terms & Conditions Version: v2.0 | Effective Date: December 7, 2026.",
    ],
  },
];
