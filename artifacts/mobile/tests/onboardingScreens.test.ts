import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

describe("Zeno Mobile Onboarding — Strict Specification Verification", () => {
  const welcomePath = path.resolve(
    __dirname,
    "../app/welcome.tsx",
  );
  const notificationStepPath = path.resolve(
    __dirname,
    "../components/onboarding/NotificationOnboardingStep.tsx",
  );
  const quickAddStepPath = path.resolve(
    __dirname,
    "../components/onboarding/QuickAddOnboardingStep.tsx",
  );
  const smartAutoTrackStepPath = path.resolve(
    __dirname,
    "../components/onboarding/SmartAutoTrackOnboardingStep.tsx",
  );
  const spendingInsightsStepPath = path.resolve(
    __dirname,
    "../components/onboarding/SpendingInsightsOnboardingStep.tsx",
  );
  const privacyVaultStepPath = path.resolve(
    __dirname,
    "../components/onboarding/PrivacyVaultOnboardingStep.tsx",
  );
  const loadingScreenPath = path.resolve(
    __dirname,
    "../components/onboarding/OnboardingLoadingScreen.tsx",
  );
  const mascotGuidePath = path.resolve(
    __dirname,
    "../components/MascotGuide.tsx",
  );
  const animatedHeadlinePath = path.resolve(
    __dirname,
    "../components/onboarding/AnimatedOnboardingHeadline.tsx",
  );

  test("1. Step sequence and indices: Exactly 9 steps with Spending Insights and Privacy Vault after Smart Track", () => {
    const welcomeContent = fs.readFileSync(welcomePath, "utf-8");

    // Total steps must be 9
    assert.match(
      welcomeContent,
      /totalSteps=\{9\}/,
      "Onboarding must have exactly 9 steps",
    );

    // Carousel track must exist for zero-glitch transitions
    assert.match(
      welcomeContent,
      /carouselTrack/,
      "Must use hardware-accelerated carouselTrack to eliminate glitching",
    );

    // Step 2 is Notifications (3 of 9)
    assert.match(
      welcomeContent,
      /STEP 2: NOTIFICATIONS[\s\S]*?<NotificationOnboardingStep/,
      "Step 2 (3 of 9) must render NotificationOnboardingStep",
    );

    // Step 3 is Quick Add (4 of 9)
    assert.match(
      welcomeContent,
      /STEP 3: QUICK ADD[\s\S]*?<QuickAddOnboardingStep/,
      "Step 3 (4 of 9) must render QuickAddOnboardingStep",
    );

    // Step 4 is Smart Auto Track (5 of 9)
    assert.match(
      welcomeContent,
      /STEP 4: SMART AUTO-TRACK[\s\S]*?<SmartAutoTrackOnboardingStep/,
      "Step 4 (5 of 9) must render SmartAutoTrackOnboardingStep",
    );

    // Step 5 is Spending Insights (6 of 9) — NEW
    assert.match(
      welcomeContent,
      /STEP 5: SPENDING INSIGHTS[\s\S]*?<SpendingInsightsOnboardingStep/,
      "Step 5 (6 of 9) must render SpendingInsightsOnboardingStep",
    );

    // Step 6 is Privacy & Offline Vault (7 of 9) — NEW
    assert.match(
      welcomeContent,
      /STEP 6: PRIVACY & OFFLINE VAULT[\s\S]*?<PrivacyVaultOnboardingStep/,
      "Step 6 (7 of 9) must render PrivacyVaultOnboardingStep",
    );

    // Step 7 is Your Basic Setup (8 of 9)
    assert.match(
      welcomeContent,
      /STEP 7: YOUR BASIC SETUP/,
      "Step 7 (8 of 9) must be Your Basic Setup",
    );

    // Step 8 is All Set & Launch Zeno (9 of 9)
    assert.match(
      welcomeContent,
      /STEP 8: ALL SET & LAUNCH ZENO/,
      "Step 8 (9 of 9) must be All Set & Launch Zeno",
    );
  });

  test("2. 'Skip >' header visibility: visible on screens 2 through 8 (indices 1 through 7), hidden on 1 and 9", () => {
    const welcomeContent = fs.readFileSync(welcomePath, "utf-8");

    // Condition must be currentStep > 0 && currentStep < 8
    assert.match(
      welcomeContent,
      /currentStep > 0 && currentStep < 8/,
      "'Skip >' must be shown strictly on screens 2 through 8 (indices 1 to 7)",
    );

    // Check Skip text and chevron
    assert.match(welcomeContent, /Skip/);
    assert.match(welcomeContent, /chevron-right/);
  });

  test("3. Mascot variants from Zeno-Mascot folder are mapped in MascotGuide", () => {
    const mascotGuideContent = fs.readFileSync(mascotGuidePath, "utf-8");

    assert.ok(
      mascotGuideContent.includes("Joyful Teal Cloud Mascot.webp"),
      "Joyful mascot must be mapped to WebP asset",
    );
    assert.ok(
      mascotGuideContent.includes("Glossy Mint Cloud Mascot Peeking.webp"),
      "Peeking mascot must be mapped to WebP asset",
    );
    assert.ok(
      mascotGuideContent.includes("Glossy Winking Cloud Mascot.webp"),
      "Winking mascot must be mapped to WebP asset",
    );
  });

  test("4. Screen 3 of 9: NotificationOnboardingStep layout and light theme colors", () => {
    const stepContent = fs.readFileSync(notificationStepPath, "utf-8");

    // Title and Subtitle
    assert.ok(
      stepContent.includes("Stay on top of your money."),
      "Must have title 'Stay on top of your money.'",
    );
    assert.ok(
      stepContent.includes("Get budget alerts and daily spending summaries so nothing slips by."),
      "Must have subtitle about budget alerts and daily spending summaries",
    );

    // Mascot
    assert.ok(
      stepContent.includes('mascot="joyful"'),
      "Must use joyful mascot",
    );

    // Ringing bell with motion arcs
    assert.ok(
      stepContent.includes("ringingBellContainer") || stepContent.includes("ringingBellBadge"),
      "Must include ringing bell badge in primary color",
    );

    // Light theme primary color support
    assert.ok(
      stepContent.includes("colors.primary"),
      "Must use colors.primary for light theme primary color adaptation",
    );

    // Stacked glass cards
    assert.ok(
      stepContent.includes("Budget alert"),
      "Front card must have 'Budget alert'",
    );
    assert.ok(
      stepContent.includes("80%"),
      "Must show 80% budget progress",
    );
    assert.ok(
      stepContent.includes("Daily summary"),
      "Back card must have 'Daily summary'",
    );
    assert.ok(
      stepContent.includes("₹840"),
      "Daily summary card must show ₹840",
    );

    // CTAs
    assert.ok(
      stepContent.includes("Allow notifications"),
      "Primary CTA must be 'Allow notifications'",
    );
    assert.ok(
      stepContent.includes("Maybe later"),
      "Secondary CTA must be 'Maybe later'",
    );
  });

  test("5. Screen 4 of 9: QuickAddOnboardingStep improved hero component, side view phone, ×2 indicator, and ₹320 preview", () => {
    const stepContent = fs.readFileSync(quickAddStepPath, "utf-8");

    // Updated Headline and Description
    assert.ok(
      stepContent.includes("Add expenses in seconds."),
      "Must have headline 'Add expenses in seconds.'",
    );
    assert.ok(
      stepContent.includes("Press Volume Down twice to open Quick Add instantly."),
      "Must have description 'Press Volume Down twice to open Quick Add instantly.'",
    );

    // A. Minimal side view of phone
    assert.ok(
      stepContent.includes("phoneSideFrame"),
      "Must render phoneSideFrame for minimal side view of phone",
    );
    assert.ok(
      stepContent.includes("sideKeyDown"),
      "Must render sideKeyDown for highlighted volume down button",
    );
    assert.ok(
      stepContent.includes("×2") || stepContent.includes("timesTwoBadge"),
      "Must render '×2' indicator badge next to volume down button",
    );
    assert.ok(
      stepContent.includes("pulseRing") || stepContent.includes("pulseScale"),
      "Must include restrained two-pulse animation",
    );

    // B. Quick Add floating card with ₹320, Food & Dining, checkmark icon
    assert.ok(
      stepContent.includes("₹320"),
      "Floating card must display amount ₹320",
    );
    assert.ok(
      stepContent.includes("Food & Dining"),
      "Floating card must display category 'Food & Dining'",
    );
    assert.ok(
      stepContent.includes("circleConfirmBtn"),
      "Floating card must include small confirmation icon button",
    );

    // C. Visual connection arrow
    assert.ok(
      stepContent.includes("arrowSection"),
      "Must render visual connection arrow between phone side button and card",
    );

    // CTAs preserved
    assert.ok(
      stepContent.includes("Set up Quick Add"),
      "Primary CTA must be 'Set up Quick Add'",
    );
    assert.ok(
      stepContent.includes("Maybe later"),
      "Secondary CTA must be 'Maybe later'",
    );
  });

  test("6. Screen 5 of 9: SmartAutoTrackOnboardingStep real logos and light theme colors", () => {
    const stepContent = fs.readFileSync(smartAutoTrackStepPath, "utf-8");

    // Title and Subtitle
    assert.ok(
      stepContent.includes("Your expenses, tracked smarter."),
      "Must have title 'Your expenses, tracked smarter.'",
    );
    assert.ok(
      stepContent.includes("Let Zeno keep track of your spending so you can focus on what matters."),
      "Must have correct subtitle",
    );

    // Real brand logos
    assert.ok(
      stepContent.includes("SwiggyPinIcon"),
      "Must render authentic Swiggy pin logo",
    );
    assert.ok(
      stepContent.includes("ZomatoEmblem"),
      "Must render authentic Zomato wordmark logo",
    );
    assert.ok(
      stepContent.includes("AmazonSmileIcon"),
      "Must render authentic Amazon smile logo",
    );

    // Transaction rows
    assert.ok(
      stepContent.includes("Swiggy") && stepContent.includes("-₹320"),
      "Must show Swiggy with -₹320",
    );
    assert.ok(
      stepContent.includes("Zomato") && stepContent.includes("-₹450"),
      "Must show Zomato with -₹450",
    );
    assert.ok(
      stepContent.includes("Amazon") && stepContent.includes("-₹1,299"),
      "Must show Amazon with -₹1,299",
    );

    // CTAs
    assert.ok(
      stepContent.includes("Set up Smart Track"),
      "Primary CTA must be 'Set up Smart Track'",
    );
    assert.ok(
      stepContent.includes("Not now"),
      "Secondary CTA must be 'Not now'",
    );
  });

  test("7. Screen 6 of 9: SpendingInsightsOnboardingStep floating card, 7-day bars, ₹7,860, and category summaries", () => {
    const stepContent = fs.readFileSync(spendingInsightsStepPath, "utf-8");

    // Headline and Supporting text
    assert.ok(
      stepContent.includes("Know where your money goes."),
      "Must have headline 'Know where your money goes.'",
    );
    assert.ok(
      stepContent.includes("Understand your spending with simple, useful insights."),
      "Must have supporting text 'Understand your spending with simple, useful insights.'",
    );

    // Minimal floating insights card
    assert.ok(
      stepContent.includes("THIS WEEK"),
      "Must display 'THIS WEEK' label",
    );
    assert.ok(
      stepContent.includes("₹7,860"),
      "Must display total amount '₹7,860'",
    );

    // 7-day bar chart
    assert.ok(
      stepContent.includes("WEEK_BARS") || stepContent.includes("barsRow"),
      "Must display 7-day bar chart",
    );

    // Exactly 2 category summaries: Food & Dining ₹2,840 and Shopping ₹1,299
    assert.ok(
      stepContent.includes("Food & Dining") && stepContent.includes("₹2,840"),
      "Must display category summary 'Food & Dining — ₹2,840'",
    );
    assert.ok(
      stepContent.includes("Shopping") && stepContent.includes("₹1,299"),
      "Must display category summary 'Shopping — ₹1,299'",
    );

    // Reduced compact card size
    assert.ok(
      stepContent.includes("maxWidth: 270") || stepContent.includes("maxWidth: 280"),
      "Insights card size must be reduced for sleek compact appearance",
    );

    // Padding below Continue button - generous lower padding
    assert.ok(
      stepContent.includes("paddingBottom: spacing[6]") ||
        stepContent.includes("paddingBottom: spacing[4]") ||
        stepContent.includes("paddingBottom: spacing[5]"),
      "Must add lower padding below the Continue button",
    );

    // Layout: contentZone grouping to move text upward directly below component
    assert.ok(
      stepContent.includes("contentZone"),
      "Must group card and text in contentZone to shift text upward directly below component",
    );

    // Smaller mascot integration on Spending Insights screen
    assert.ok(
      stepContent.includes('mascot="insights"') || stepContent.includes("spending-insights"),
      "Must include smaller mascot on spending insights screen",
    );

    // Primary CTA Continue, no secondary CTA
    assert.ok(
      stepContent.includes("Continue"),
      "Must have primary CTA 'Continue'",
    );
    assert.strictEqual(
      stepContent.includes("Maybe later") || stepContent.includes("Skip for now"),
      false,
      "Must not have secondary CTA text below primary button",
    );
  });

  test("8. Screen 7 of 9: PrivacyVaultOnboardingStep official 3D privacy mascot integration", () => {
    const stepContent = fs.readFileSync(privacyVaultStepPath, "utf-8");

    // Headline and Supporting text
    assert.ok(
      stepContent.includes("Your money. Your privacy."),
      "Must have headline 'Your money. Your privacy.'",
    );
    assert.ok(
      stepContent.includes("An offline-first experience designed to keep you in control."),
      "Must have supporting text 'An offline-first experience designed to keep you in control.'",
    );

    // Official 3D privacy mascot guide integration
    assert.ok(
      stepContent.includes('mascot="privacy"'),
      "Must render official 3D privacy mascot instead of vector shield component",
    );
    assert.ok(
      stepContent.includes("MascotGuide"),
      "Must use shared MascotGuide component",
    );

    // Primary CTA and Secondary CTA moved upward below mascot
    assert.ok(
      stepContent.includes("Continue"),
      "Must have primary CTA 'Continue'",
    );
    assert.ok(
      stepContent.includes("Maybe later"),
      "Must have secondary CTA 'Maybe later'",
    );

    // Layout: text and CTAs moved upward with small bottom padding
    assert.ok(
      stepContent.includes("contentZone"),
      "Must group mascot and text in contentZone to shift text upward below mascot",
    );
    assert.ok(
      stepContent.includes("paddingBottom: spacing[3]") ||
        stepContent.includes("paddingBottom: spacing[4]"),
      "Must add small bottom padding to bottom CTA zone",
    );
  });

  test("9. Progressive Loader on Launch Zeno (1.5-second sequence, 25% -> 50% -> 55% -> 70% -> 100%, mascot shifts, real init, retry)", () => {
    const loaderContent = fs.readFileSync(loadingScreenPath, "utf-8");
    const welcomeContent = fs.readFileSync(welcomePath, "utf-8");

    // Progressive milestone sequence: 25% -> 50% -> 55% -> 70% -> 100%
    assert.ok(
      loaderContent.includes("25") &&
        loaderContent.includes("50") &&
        loaderContent.includes("55") &&
        loaderContent.includes("70") &&
        loaderContent.includes("100"),
      "Must include progressive stages: 25% to 50%, then 55%, 70%, then 100%",
    );

    // Sequential status labels
    assert.ok(
      loaderContent.includes("Preparing your space..."),
      "Must have 'Preparing your space...'",
    );
    assert.ok(
      loaderContent.includes("Setting up your wallet..."),
      "Must have 'Setting up your wallet...'",
    );
    assert.ok(
      loaderContent.includes("Securing offline vault..."),
      "Must have 'Securing offline vault...'",
    );
    assert.ok(
      loaderContent.includes("Finalizing your space..."),
      "Must have 'Finalizing your space...'",
    );
    assert.ok(
      loaderContent.includes("Welcome to Zeno!"),
      "Completed phase: Welcome to Zeno!",
    );

    // Only three mascots kept: thinking, checklist, and completed (others removed)
    assert.ok(
      loaderContent.includes("thinking") &&
        loaderContent.includes("checklist") &&
        loaderContent.includes("completed"),
      "Mascot must include only thinking, checklist, and completed",
    );
    assert.strictEqual(
      loaderContent.includes('"winking"') || loaderContent.includes('"joyful"'),
      false,
      "Must remove other mascots (winking, joyful) from OnboardingLoadingScreen.tsx",
    );
    assert.ok(
      loaderContent.includes("setCurrentMascot"),
      "Mascot must shift cleanly across stages",
    );
    assert.strictEqual(
      loaderContent.includes("mascotScaleAnim"),
      false,
      "Pop/scale animation on mascot must be removed per user request",
    );

    // Slim horizontal progress bar
    assert.ok(
      loaderContent.includes("progressTrack") && loaderContent.includes("progressBarFill"),
      "Must render slim horizontal progress bar",
    );

    // Error handling with retry
    assert.ok(
      loaderContent.includes("Something went wrong while setting up Zeno."),
      "Must provide error message on initialization failure",
    );
    assert.ok(
      loaderContent.includes("Retry Setup") || loaderContent.includes("retryPillBtn"),
      "Must provide safe Retry button on error",
    );

    // Integration in welcome.tsx: handleLaunchComplete called after 1.5s sequence
    assert.ok(
      welcomeContent.includes("OnboardingLoadingScreen"),
      "welcome.tsx must integrate OnboardingLoadingScreen",
    );
    assert.ok(
      welcomeContent.includes("handleLaunchZenoPress"),
      "welcome.tsx must trigger loader on Launch Zeno button press",
    );
    assert.ok(
      welcomeContent.includes("handlePerformRealInitialization"),
      "welcome.tsx must pass real initialization work to loader",
    );
    assert.ok(
      welcomeContent.includes("handleLaunchComplete"),
      "welcome.tsx must complete onboarding only upon loader onComplete",
    );
  });

  test("10. Preserves existing screens 1, 2, 8, 9 and design system", () => {
    const welcomeContent = fs.readFileSync(welcomePath, "utf-8");

    // Screen 1: Welcome Hero
    assert.ok(
      welcomeContent.includes("Take control of your money."),
      "Screen 1 headline must be preserved",
    );
    assert.ok(
      welcomeContent.includes("Get Started"),
      "Screen 1 Get Started button must be preserved",
    );

    // Screen 2: What can we call you?
    assert.ok(
      welcomeContent.includes("What can we call you?"),
      "Screen 2 headline must be preserved",
    );

    // Screen 8 (Basic Setup)
    assert.ok(
      welcomeContent.includes("Your basic setup."),
      "Screen 8 headline must be preserved",
    );

    // Screen 9 (You're all set!)
    assert.ok(
      welcomeContent.includes("You're all set!"),
      "Screen 9 headline must be preserved",
    );
    assert.ok(
      welcomeContent.includes("Launch Zeno"),
      "Screen 9 Launch Zeno button must be preserved",
    );
  });

  test("11. Word-by-word fade-up headline animation architecture across all 9 onboarding screens", () => {
    // 1. Verify AnimatedOnboardingHeadline component exists
    assert.ok(
      fs.existsSync(animatedHeadlinePath),
      "AnimatedOnboardingHeadline.tsx must exist",
    );

    const headlineCode = fs.readFileSync(animatedHeadlinePath, "utf-8");

    // 2. Hardware-accelerated native driver
    assert.ok(
      headlineCode.includes("useNativeDriver: true"),
      "Must use hardware-accelerated useNativeDriver: true",
    );

    // 3. Staggered timing: refined deliberate pacing with configurable stagger and duration
    assert.ok(
      headlineCode.includes("index * stagger"),
      "Must calculate entrance delay as index * stagger",
    );
    assert.ok(
      headlineCode.includes("wordDuration = 480"),
      "Must have refined 480ms default word animation duration",
    );
    assert.ok(
      headlineCode.includes("wordStagger = 125"),
      "Must have relaxed 125ms default word stagger",
    );
    assert.ok(
      headlineCode.includes("Easing.out(Easing.cubic)"),
      "Must use Easing.out(Easing.cubic)",
    );

    // 4. Initial values: translateY 12dp -> 0dp, opacity 0 -> 1
    assert.ok(
      headlineCode.includes("outputRange: [12, 0]"),
      "Initial translateY must be 12dp translating to 0dp",
    );
    assert.ok(
      headlineCode.includes("outputRange: [0, 1]"),
      "Initial opacity must be 0 fading to 1",
    );

    // 5. Description delay: (totalWords - 1) * wordStagger + wordDuration + 180
    assert.ok(
      headlineCode.includes("(totalWords - 1) * wordStagger + wordDuration + 180"),
      "Description must reveal comfortably after the final word animation finishes",
    );

    // 6. Reduced-motion accessibility
    assert.ok(
      headlineCode.includes("AccessibilityInfo.isReduceMotionEnabled"),
      "Must respect system reduced-motion settings",
    );

    // 7. Single accessible element for screen readers
    assert.ok(
      headlineCode.includes('accessibilityRole="header"'),
      "Container must declare accessibilityRole='header'",
    );
    assert.ok(
      headlineCode.includes("accessibilityLabel={text}"),
      "Container must announce complete sentence to screen readers",
    );
    assert.ok(
      headlineCode.includes('importantForAccessibility="no"'),
      "Child words must not be individually focused by screen readers",
    );

    // 8. Integration across all 9 onboarding screens:
    const welcomeContent = fs.readFileSync(welcomePath, "utf-8");
    const notificationContent = fs.readFileSync(notificationStepPath, "utf-8");
    const quickAddContent = fs.readFileSync(quickAddStepPath, "utf-8");
    const smartAutoTrackContent = fs.readFileSync(smartAutoTrackStepPath, "utf-8");
    const spendingInsightsContent = fs.readFileSync(spendingInsightsStepPath, "utf-8");
    const privacyVaultContent = fs.readFileSync(privacyVaultStepPath, "utf-8");

    // Screen 1: Welcome Hero
    assert.ok(
      welcomeContent.includes('text="Take control of your money."'),
      "Screen 1 must animate 'Take control of your money.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 0}"),
      "Screen 1 must pass active state",
    );

    // Screen 2: User Name
    assert.ok(
      welcomeContent.includes('text="What can we call you?"'),
      "Screen 2 must animate 'What can we call you?'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 1}"),
      "Screen 2 must pass active state",
    );

    // Screen 3: Notifications
    assert.ok(
      notificationContent.includes('text="Stay on top of your money."'),
      "Screen 3 must animate 'Stay on top of your money.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 2}"),
      "Screen 3 must pass active state",
    );

    // Screen 4: Quick Add
    assert.ok(
      quickAddContent.includes('text="Add expenses in seconds."'),
      "Screen 4 must animate 'Add expenses in seconds.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 3}"),
      "Screen 4 must pass active state",
    );

    // Screen 5: Smart Auto Track
    assert.ok(
      smartAutoTrackContent.includes('text="Your expenses, tracked smarter."'),
      "Screen 5 must animate 'Your expenses, tracked smarter.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 4}"),
      "Screen 5 must pass active state",
    );

    // Screen 6: Spending Insights
    assert.ok(
      spendingInsightsContent.includes('text="Know where your money goes."'),
      "Screen 6 must animate 'Know where your money goes.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 5}"),
      "Screen 6 must pass active state",
    );

    // Screen 7: Privacy & Offline Vault
    assert.ok(
      privacyVaultContent.includes('text="Your money. Your privacy."'),
      "Screen 7 must animate 'Your money. Your privacy.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 6}"),
      "Screen 7 must pass active state",
    );

    // Screen 8: Your basic setup
    assert.ok(
      welcomeContent.includes('text="Your basic setup."'),
      "Screen 8 must animate 'Your basic setup.'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 7}"),
      "Screen 8 must pass active state",
    );

    // Screen 9: You're all set!
    assert.ok(
      welcomeContent.includes("text=\"You're all set!\""),
      "Screen 9 must animate 'You're all set!'",
    );
    assert.ok(
      welcomeContent.includes("active={currentStep === 8}"),
      "Screen 9 must pass active state",
    );
  });
});
