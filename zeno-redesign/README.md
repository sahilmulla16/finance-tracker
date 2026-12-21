# Zeno Finance onboarding and Zeno AI

Independent Expo SDK 54 + React Native + TypeScript prototype. This project has its own application ID, local data and bundled artwork. It has no Zeno backend, analytics or production credentials. The privacy link opens the supplied Zeno policy in a browser.

## Run locally

Use Node 22.14+ or 24 with npm.

```sh
npm ci
npm start
```

Open with a compatible Expo Go client or Expo development build. The default Metro port is 8090. For a browser development session run `npm run web`. For a local production-style web preview run `npm run build` followed by `npm run preview`. The static server listens on port 3000.

## Subscription tracker

Open Subscriptions from the Zeno AI menu or the tracker from Home. The direct web routes are `/?subscriptions=overview` and `/?subscriptions=calendar`. The dark overview uses 3 June 2026 as its sample date. The calendar opens on 9 December 2026 to match the second reference.

- Tap **Due this month** for the June calendar, or use the profile menu to reopen the calendar at the last selected date. Tap the chart to return to Overview.
- Swipe between months, select a date, or filter by billing cycle. Tap a plan to edit, pause, resume, or remove it. The full subscriptions list includes paused plans.
- Overview compares monthly costs, dividing annual charges by 12. Calendar shows the full amounts due. Both use USD and a decimal comma. The three decimal places in the calendar follow the reference, so $409,100 represents 409 dollars and 10 cents.

The 16 sample subscriptions are shared between these two views in memory. Closing the tracker or refreshing the page restores the sample. No service, billing account or financial data is connected. The bundled service icons in `assets/services` come from public site favicons and belong to their respective brands.

## Zeno Moments

Open the Moments settings from Home or the Zeno AI menu, or select Preview Zeno Moments during onboarding. On the web, use `/?moments=1` for the shopping popup or `/?moments=settings` for the settings screen. Tap the arrows to browse or tap any example to preview it. The language menu changes the reaction text between English and Hinglish and remembers the selection locally. Zeno’s spoken clips remain in English.

Each reaction uses a self-contained sample. View spending shows the three purchases behind the ₹2,400 example. Budget, UPI and savings examples have their own details. All previews work with floating alerts off. The switch controls the existing simulated Android overlay permission, with no real alerts or monitoring.

## Zeno AI

Open Zeno AI from the welcome screen or Home. In a browser, append `/?chat=1` to the server origin to jump straight to chat. Zeno uses your first name or the example name Laura.

- Tap the mic to play a simulated lunch message. Cancel with the cross or use the waveform to finish early. Try editing the category, date or account on the receipt.
- Try My spending and switch categories to inspect the example merchants. Owed to me lets you mark a sample payment as received or outstanding.
- Open + and choose Log the bills in my email. Review the steps and approve or decline the four example expenses.
- Use @ for mentions or type an example such as `Spent $12 on coffee with Cash`. The top-left menu has New chat and a sound toggle.
- Chat uses local placeholder replies. The 28 financial cards share a December 20 INR snapshot. The earlier logging, email and reimbursement examples use separate USD samples. The examples are independent of onboarding preferences. There is no AI, microphone, camera, email or bank connection. Closing the chat discards its history. Chat actions never write to the demo wallet.

## Financial cards

Tap **Explore cards** on the chat welcome screen, below a response, or in the + menu. Browse Spending, Budget, Savings and More. Each of the 28 options asks a question in the conversation. You can also type the example questions or card names. A local rule-based matcher selects the appropriate reply. Arbitrary financial queries and live data are outside this demo.

- Select a category on Spending Insights, then tap a merchant for its payments. Expand a payment to view account and time. Use Spending Comparison and Spending Change Breakdown to compare the first 20 days of December and November.
- Change the purchase amount in Can I Afford This? or model a different savings reserve in Safe-to-Spend. Forecasts use three spending scenarios. Each scenario is local to its card.
- Browse goals, toggle savings ideas, switch monthly and annual subscription costs, or select subscriptions for review. No transfers, subscription changes or messages are sent.
- Tap a weekday or time of day to inspect the chart. Open Money Wrapped to explore four illustrated stories.
- Direct browser links use `/?chat=1&card=spending`, `/?chat=1&card=afford` or any key from `src/chat/insights/inventory.ts`. Wallet data, financial assumptions, charts and the question matcher are in `src/chat/insights/`.

## Explore

- Tap Zeno to change poses. Drag and release the welcome mascot or flip the rupee coins.
- Change a goal to replace the challenge list. A different goal clears the previous challenge. Back keeps answers. Explicit skips omit the optional answer. Skipping the starting point keeps the selected currency and clears the budget.
- Drag the timeline or tap a label. The suggested check-in is a local calendar date, with no scheduled reminder or promised outcome.
- Type a name to update the card. Drag the budget slider, tap plus or minus, or enter an exact positive amount. A blank field means no budget.
- The feature preview ranks examples by challenge. Expand any feature to see its illustrative INR data. Try the Auto-Track and Quick Add walkthroughs. No preview interaction writes demo expenses.
- Every Android permission and sign-in action is simulated. The Quick Add methods can be managed separately. Setup can be completed, denied, revisited, or skipped. No system service, notification listener or overlay is activated.
- Launch waits for local saves and about 1.5 seconds of demonstration pacing. Add or delete expenses on Home. The monthly total counts this month's items in the selected currency. The list shows all recorded demo expenses with original currency. There is no currency conversion.
- Home → Preferences → Review onboarding reopens the flow with answers preserved. The desktop circular arrow also replays it. In development builds, Home → Preferences → Reset onboarding clears answers and completion while retaining demo expenses.
- Simulated sign-in loads Alex's sample preferences in the same demo wallet. Use fictional data. AsyncStorage stores a single unencrypted prototype profile on the device or in browser storage under `zeno-standalone-demo-v1`. Clearing the app or site data erases it.

## Verify

```sh
npm run check
npx expo export --platform android --platform ios --output-dir native-export
```

Run `npm test` with the web preview already running. The suites launch fresh Chromium contexts, check the five branches and simulated consent flows, and exercise mobile sizes, reduced motion, dark mode, gestures, navigation, validation, persistence, sign-in, wallet actions, chat cards and the mascot’s voice and reactions. Set `CHROMIUM` to your local browser executable if it differs from /usr/bin/chromium. Set `PREVIEW_URL` to test another local port.

## Integration notes

- Replace the simulated functions in src/model.ts with authenticated and permission-aware native adapters. Preserve the disclosure and affirmative consent. Recheck actual Android permission states after returning from Settings.
- Replace the prototype delays in src/Finish.tsx with awaited operations, bind status text to their real state, handle failures and mark completion only after all required operations succeed. Validate storage, encryption, account separation and the current privacy disclosures before production use.
- React Native Reanimated handles native gestures and transitions, with reduced motion support. Native haptics are optional. The illustrative logo came from the supplied Drive folder. The mascot poses were recreated from the supplied Zeno AI screenshot. The 3D category icons were created for this prototype. DM Sans is bundled via Expo Google Fonts.

## Zeno's expressions and voice

- Tap Zeno for different poses and lines. Hold for a hug. Drag to lift, stroke back and forth to pet, or reverse direction several times for a tickle. Try these in chat too. The hand, gaze, eyelids, speech and celebratory particles animate separately. The welcome scene also responds to pointer movement.
- Use the speaker icon to mute or unmute Zeno. The choice stays in the local profile. Sound starts from a user action. A new line interrupts the previous one. No microphone permission or voice service is required.
- The 58 synthetic English clips were made offline with Kokoro-82M, using the af_heart stock voice, then pitch and tempo adjusted. Only the rendered clips ship with the app. Native playback uses Expo Audio. The web player uses embedded audio to avoid streaming delays. If replacing a clip, update its roughly 60 ms energy samples in src/lines.ts and run npm run voice to regenerate the web module.
- The interface reveals each question in stages while preserving layout. System reduced motion suppresses the staggered entrances and idle motion. Native feedback uses Expo Haptics. Browser vibration is available only where the device and browser support it.
- The budget screen offers editable amounts and preset shortcuts. Raising the amount drops a coin into Zeno's piggy bank. The daily equivalent uses a 30-day month and is purely illustrative. Clear leaves the budget unset.
