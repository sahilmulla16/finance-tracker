# Zeno Finance — Email Authentication & Resend SMTP Configuration Guide

This document provides complete instructions for configuring Supabase Authentication with Resend SMTP for passwordless email OTP verification in Zeno Finance.

---

## 1. Overview of Architecture

Zeno Finance utilizes passwordless 6-digit email OTP authentication:
1. The user enters their email address in the mobile app.
2. The app calls `supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } })`.
3. Supabase generates a cryptographically secure 6-digit OTP and dispatches it via custom SMTP (Resend).
4. The user enters the 6-digit code on the verification screen.
5. `supabase.auth.verifyOtp({ email, token, type: 'email' })` verifies the code and issues an authenticated session token.
6. The session is stored with hardware encryption via `expo-secure-store`.
7. A PostgreSQL trigger (`on_auth_user_created`) provisions the user's profile in `public.profiles`.

> **Note on Resend:** Resend acts purely as an SMTP delivery layer. Supabase Auth remains authoritative for generating OTP codes, validating expiration, rate-limiting, and managing user sessions.

---

## 2. Supabase Custom SMTP Configuration (with Resend)

Follow these steps once you are ready to connect Resend:

### Step 2.1: Obtain Resend SMTP Credentials
1. Sign in to your [Resend Dashboard](https://resend.com).
2. Go to **API Keys** and generate a new Full Access API Key (e.g., `re_abc123...`).
3. Add and verify your custom sending domain under **Domains** in Resend (see Section 3 for DNS records).

### Step 2.2: Enter SMTP Credentials in Supabase
1. Open the [Supabase Dashboard](https://supabase.com/dashboard).
2. Select your Zeno project.
3. In the left navigation, click **Project Settings** (gear icon) → **Authentication**.
4. Scroll down to **SMTP Settings** and toggle **Enable Custom SMTP** to **ON**.
5. Fill in the following connection details:
   - **Sender email**: `auth@yourdomain.com` (or `noreply@yourdomain.com` matching your verified Resend domain)
   - **Sender name**: `Zeno`
   - **Host**: `smtp.resend.com`
   - **Port**: `465` (SSL) or `587` (TLS)
   - **Minimum TLS Version**: `1.2`
   - **User**: `resend`
   - **Password**: Your Resend API Key (`re_...`)
6. Click **Save Changes**.

---

## 3. Domain DNS Configuration (SPF, DKIM, DMARC)

To guarantee that verification codes arrive in users' inboxes (and avoid spam filters), add the following DNS records in your domain registrar (Cloudflare, Namecheap, GoDaddy, AWS Route 53, etc.):

### 1. DKIM (DomainKeys Identified Mail)
Resend will generate two TXT/CNAME records specifically for your domain:
- **Type**: `TXT` (or `CNAME`)
- **Name**: `resend._domainkey` (or provided selector)
- **Value**: (Provided in your Resend domain verification screen)

### 2. SPF (Sender Policy Framework)
If you do not have an existing SPF record:
- **Type**: `TXT`
- **Name**: `@` (or root domain)
- **Value**: `v=spf1 include:amazonses.com ~all` (Resend delivery routing)

If you have an existing SPF record, merge it:
```
v=spf1 include:your-current-provider.com include:amazonses.com ~all
```

### 3. DMARC (Domain-based Message Authentication)
- **Type**: `TXT`
- **Name**: `_dmarc`
- **Value**: `v=DMARC1; p=none; rua=mailto:dmarc-reports@yourdomain.com`

---

## 4. Customizing the Supabase 6-Digit OTP Email Template

To ensure users receive a branded, clear verification email:

1. In Supabase Dashboard, navigate to **Authentication** → **Email Templates**.
2. Select the **Magic Link / Confirmation / OTP** template.
3. Configure the following:

### Subject:
```
{{ .Token }} is your Zeno verification code
```

### Body (HTML):
```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Zeno Verification Code</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&family=JetBrains+Mono:wght@700;800&display=swap');
  </style>
</head>
<body style="margin: 0; padding: 0; background-color: #080A09; font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="background-color: #080A09; padding: 40px 16px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 460px; background-color: #121513; border: 1px solid #202722; border-radius: 20px; overflow: hidden; box-shadow: 0 16px 40px rgba(0,0,0,0.65);">
          
          <!-- Top Neon Accent Line -->
          <tr>
            <td height="4" style="background: linear-gradient(90deg, #12B76A 0%, #B7FF63 100%); line-height: 4px; font-size: 4px;">&nbsp;</td>
          </tr>

          <!-- Brand Header with Zeno Logo -->
          <tr>
            <td align="center" style="padding: 36px 32px 16px 32px;">
              <table role="presentation" border="0" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center">
                    <img src="https://raw.githubusercontent.com/sahilmulla16/finance-tracker/Ui-development/artifacts/mobile/assets/images/zeno-logo.png" alt="Zeno Logo" width="56" height="56" style="display: block; border-radius: 14px; box-shadow: 0 6px 16px rgba(183, 255, 99, 0.15);" />
                  </td>
                </tr>
                <tr>
                  <td align="center" style="padding-top: 14px;">
                    <span style="font-size: 20px; font-weight: 800; letter-spacing: 2.5px; color: #FFFFFF; display: block;">ZENO</span>
                    <span style="font-size: 11px; font-weight: 600; letter-spacing: 1.5px; color: #78827A; text-transform: uppercase; margin-top: 2px; display: block;">Finance</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Title & Subtitle -->
          <tr>
            <td align="center" style="padding: 0 32px;">
              <h2 style="margin: 8px 0 6px 0; color: #FFFFFF; font-size: 21px; font-weight: 700; letter-spacing: -0.3px;">Sign in to your account</h2>
              <p style="margin: 0 0 24px 0; color: #8F9991; font-size: 14px; line-height: 1.5;">
                Enter this 6-digit code in the app to access your dashboard.
              </p>
            </td>
          </tr>

          <!-- Single-Line 6-Digit OTP Box -->
          <tr>
            <td align="center" style="padding: 0 32px 18px 32px;">
              <div style="background-color: #0A0C0B; border: 1.5px solid #27342B; border-radius: 14px; padding: 18px 20px; text-align: center; display: inline-block; box-sizing: border-box; max-width: 100%;">
                <span style="font-family: 'JetBrains Mono', 'SF Mono', Monaco, Consolas, monospace; font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #B7FF63; text-shadow: 0 0 16px rgba(183, 255, 99, 0.3); white-space: nowrap; word-break: keep-all; display: inline-block; margin-left: 8px;">
                  {{ .Token }}
                </span>
              </div>
            </td>
          </tr>

          <!-- Expiry Badge -->
          <tr>
            <td align="center" style="padding: 0 32px 24px 32px;">
              <span style="display: inline-block; background-color: #161B18; border: 1px solid #242D26; color: #88938A; font-size: 12px; font-weight: 600; padding: 6px 14px; border-radius: 20px;">
                ⏱ Expires in 10 minutes • Single-use
              </span>
            </td>
          </tr>

          <!-- Security Tip Callout -->
          <tr>
            <td style="padding: 0 32px 32px 32px;">
              <table role="presentation" border="0" cellspacing="0" cellpadding="0" width="100%" style="background-color: #171C19; border-left: 3px solid #12B76A; border-radius: 8px; padding: 12px 16px;">
                <tr>
                  <td style="color: #8C988F; font-size: 12px; line-height: 1.5;">
                    <strong style="color: #D1D7D2;">Security Notice:</strong> Zeno will never ask for your verification code. Do not share this code with anyone.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Card Bottom Divider -->
          <tr>
            <td height="1" style="background-color: #1E2520; line-height: 1px; font-size: 1px;">&nbsp;</td>
          </tr>

          <!-- Card Bottom Note -->
          <tr>
            <td style="padding: 16px 32px; background-color: #0E110F; text-align: center;">
              <p style="margin: 0; color: #5D665F; font-size: 11px; line-height: 1.4;">
                🔒 Zero plain-text credentials stored. Financial records stay encrypted on your device.
              </p>
            </td>
          </tr>

        </table>

        <!-- Outer Sub-Footer -->
        <table role="presentation" width="100%" border="0" cellspacing="0" cellpadding="0" style="max-width: 460px; margin-top: 20px;">
          <tr>
            <td align="center" style="color: #4D544F; font-size: 11px; line-height: 1.5;">
              © Zeno Finance Inc. • If you didn’t request this email, you can safely ignore it.
            </td>
          </tr>
        </table>

      </td>
    </tr>
  </table>
</body>
</html>
```

---

## 5. Development vs. Production Delivery

| Environment | Delivery Mechanism | Rate Limits | Recommended Usage |
| :--- | :--- | :--- | :--- |
| **Development** | Supabase Built-in Default SMTP | 3–4 emails/hour | Rapid UI testing, sandbox debugging |
| **Production** | Custom Resend SMTP | Based on Resend tier | Production users, custom domain |

To test locally or in development before Resend is connected:
- Supabase provides a built-in default email rate limit (typically 3 emails/hour).
- You can check dispatched OTPs directly in Supabase Dashboard under **Authentication** → **Users** or **Logs** if needed.
- In production, enabling custom SMTP removes Supabase's strict rate limits.

---

## 6. Client Environment Variables

In `artifacts/mobile/.env` (or via EAS Secrets for builds):

```bash
# Supabase Project URL
EXPO_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co

# Supabase Public Anonymous API Key (safe for mobile apps)
EXPO_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

> **Security Warning:** NEVER add `SUPABASE_SERVICE_ROLE_KEY` to the mobile application or `.env` files deployed to clients. The service role key bypasses Row Level Security and must only be used in secure backend environments.

---

## 7. Database Migrations (Profiles & Waitlist Entitlements)

Execute the migration file provided at:
`lib/db/migrations/0002_user_profiles_and_auth_trigger.sql`

This creates:
- `public.profiles`: Stores user id, email, display name, avatar URL, timestamps.
- `public.user_entitlements`: Securely stores waitlist eligibility and 6-month Premium status.
- RLS policies ensuring users can only read/write their own records.
- Trigger `on_auth_user_created` ensuring profiles are populated strictly from authenticated identities.

