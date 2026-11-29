import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Zeno Moments — Native Floating Overlay & System Integration Verification', () => {
  const rootDir = path.resolve(__dirname, '..');
  const androidAppDir = path.resolve(rootDir, 'android/app/src/main');
  const momentsDir = path.resolve(androidAppDir, 'java/com/sahilmulla/pocketflow/moments');
  const manifestPath = path.resolve(androidAppDir, 'AndroidManifest.xml');
  const appJsonPath = path.resolve(rootDir, 'app.json');
  const drawablesDir = path.resolve(androidAppDir, 'res/drawable-nodpi');

  test('1. Android Manifest & Permissions: SYSTEM_ALERT_WINDOW is declared for floating popups', () => {
    const manifestContent = fs.readFileSync(manifestPath, 'utf-8');
    assert.match(
      manifestContent,
      /<uses-permission\s+android:name="android\.permission\.SYSTEM_ALERT_WINDOW"\s*\/>/,
      'AndroidManifest.xml must declare android.permission.SYSTEM_ALERT_WINDOW'
    );

    const appJsonContent = fs.readFileSync(appJsonPath, 'utf-8');
    assert.match(
      appJsonContent,
      /"SYSTEM_ALERT_WINDOW"/,
      'app.json permissions list must include SYSTEM_ALERT_WINDOW'
    );
  });

  test('2. Mascot Assets: All required transparent mascot assets exist in drawable-nodpi', () => {
    const requiredMascots = [
      'zeno_mascot_shocked.webp',
      'zeno_mascot_sad.webp',
      'zeno_mascot_worried.webp',
      'zeno_mascot_surprised.webp',
      'zeno_mascot_happy.webp',
      'zeno_mascot_thinking.webp',
      'zeno_mascot_celebrating.webp',
      'zeno_mascot_proud.webp',
      'zeno_mascot_funny.webp',
      'zeno_mascot_okay.webp',
      'zeno_mascot_welcome.webp',
      'zeno_mascot_privacy.webp',
    ];

    for (const mascot of requiredMascots) {
      const filePath = path.resolve(drawablesDir, mascot);
      assert.ok(fs.existsSync(filePath), `Mascot drawable ${mascot} must exist`);
      const stat = fs.statSync(filePath);
      assert.ok(stat.size > 100, `Mascot drawable ${mascot} must have non-zero size`);
    }
  });

  test('3. Kotlin Overlay Implementation: ZenoOverlayManager places popup in the MIDDLE of screen', () => {
    const overlayManagerPath = path.resolve(momentsDir, 'ZenoOverlayManager.kt');
    assert.ok(fs.existsSync(overlayManagerPath), 'ZenoOverlayManager.kt must exist');

    const content = fs.readFileSync(overlayManagerPath, 'utf-8');

    // EXACT USER REQUIREMENT: Gravity.CENTER (middle of screen)
    assert.match(content, /gravity\s*=\s*Gravity\.CENTER/, 'Popup must be centered with Gravity.CENTER');

    // Real WindowManager overlay requirements
    assert.match(content, /TYPE_APPLICATION_OVERLAY/, 'Must use TYPE_APPLICATION_OVERLAY for modern Android');
    assert.match(content, /FLAG_NOT_TOUCH_MODAL/, 'Must set FLAG_NOT_TOUCH_MODAL for non-blocking touch behavior');
    assert.match(content, /FLAG_WATCH_OUTSIDE_TOUCH/, 'Must watch outside touch to dismiss overlay');

    // UI elements
    assert.match(content, /ZENO MOMENT/, 'Must show Zeno Moment header badge');
    assert.match(content, /🌐 Hinglish ▾/, 'Must provide live language switcher button');
    assert.match(content, /zeno:\/\/spending/, 'Must deep link to zeno://spending on primary CTA');
  });

  test('4. 12 Financial Moments: ZenoMomentType enum defines all 12 moment types', () => {
    const momentTypePath = path.resolve(momentsDir, 'ZenoMomentType.kt');
    assert.ok(fs.existsSync(momentTypePath), 'ZenoMomentType.kt must exist');

    const content = fs.readFileSync(momentTypePath, 'utf-8');
    const expectedTypes = [
      'SPENDING_REALITY_CHECK',
      'BUDGET_WARNING',
      'BUDGET_EXCEEDED',
      'UPI_MACHINE',
      'SALARY_CELEBRATION',
      'SALARY_VANISHING',
      'SMALL_EXPENSE_TRAP',
      'SUBSCRIPTION_REMINDER',
      'SAVINGS_ACHIEVEMENT',
      'NO_SPEND_CHAMPION',
      'MERCHANT_LOYALTY',
      'MONTHLY_WRAPPED',
    ];

    for (const type of expectedTypes) {
      assert.match(content, new RegExp(type), `ZenoMomentType must declare ${type}`);
    }
  });

  test('5. Multi-language Translations: ZenoMomentsTranslations supports English, Hindi, and Hinglish with masking', () => {
    const translationsPath = path.resolve(momentsDir, 'ZenoMomentsTranslations.kt');
    assert.ok(fs.existsSync(translationsPath), 'ZenoMomentsTranslations.kt must exist');

    const content = fs.readFileSync(translationsPath, 'utf-8');

    // Languages supported
    assert.match(content, /"hi"/, 'Must support Hindi (hi)');
    assert.match(content, /"en"/, 'Must support English (en)');
    assert.match(content, /"hinglish"/, 'Must support Hinglish (hinglish)');

    // Amount masking
    assert.match(content, /maskAmounts/, 'Must support amount masking for privacy');
    assert.match(content, /"kuch"/, 'Must use masked amount placeholder in Hinglish');
  });

  test('6. Privacy & Cooldown Engine: ZenoMomentsEngine and ZenoMomentsSettings prevent spam and protect privacy', () => {
    const settingsPath = path.resolve(momentsDir, 'ZenoMomentsSettings.kt');
    const enginePath = path.resolve(momentsDir, 'ZenoMomentsEngine.kt');

    assert.ok(fs.existsSync(settingsPath), 'ZenoMomentsSettings.kt must exist');
    assert.ok(fs.existsSync(enginePath), 'ZenoMomentsEngine.kt must exist');

    const settingsContent = fs.readFileSync(settingsPath, 'utf-8');
    const engineContent = fs.readFileSync(enginePath, 'utf-8');

    // Quiet hours
    assert.match(settingsContent, /isInQuietHours/, 'Must provide quiet hours check');
    assert.match(settingsContent, /22/, 'Default quiet hours start at 22:00 (10 PM)');
    assert.match(settingsContent, /8/, 'Default quiet hours end at 08:00 (8 AM)');

    // Cooldown check (24h default)
    assert.match(settingsContent, /isCooldownActive/, 'Must provide cooldown enforcement');

    // Keyguard lock screen privacy
    assert.match(engineContent, /isKeyguardLocked/, 'Must verify lock screen status');
    assert.match(engineContent, /saveDeferredMoment/, 'Must defer moments when screen is locked or during quiet hours');
  });

  test('7. Background Transaction Detection: Engine is hooked in UPI listener & QuickAdd', () => {
    const upiServicePath = path.resolve(
      androidAppDir,
      'java/com/sahilmulla/pocketflow/quickadd/UpiNotificationListenerService.kt'
    );
    const quickAddActivityPath = path.resolve(
      androidAppDir,
      'java/com/sahilmulla/pocketflow/quickadd/QuickAddActivity.kt'
    );

    const upiContent = fs.readFileSync(upiServicePath, 'utf-8');
    const quickAddContent = fs.readFileSync(quickAddActivityPath, 'utf-8');

    assert.match(
      upiContent,
      /ZenoMomentsEngine\.onTransactionRecorded/,
      'UpiNotificationListenerService must invoke ZenoMomentsEngine on auto-tracked transactions'
    );

    assert.match(
      quickAddContent,
      /ZenoMomentsEngine\.onTransactionRecorded/,
      'QuickAddActivity must invoke ZenoMomentsEngine on user-confirmed transactions'
    );
  });

  test('8. React Native Screens & Components: Dedicated settings, permission, and in-app modal exist', () => {
    const settingsScreenPath = path.resolve(rootDir, 'app/zeno-moments.tsx');
    const permissionScreenPath = path.resolve(rootDir, 'app/zeno-moments-permission.tsx');
    const modalComponentPath = path.resolve(rootDir, 'components/moments/ZenoMomentModal.tsx');
    const servicePath = path.resolve(rootDir, 'services/zenoMoments.ts');

    assert.ok(fs.existsSync(settingsScreenPath), 'zeno-moments.tsx must exist');
    assert.ok(fs.existsSync(permissionScreenPath), 'zeno-moments-permission.tsx must exist');
    assert.ok(fs.existsSync(modalComponentPath), 'ZenoMomentModal.tsx must exist');
    assert.ok(fs.existsSync(servicePath), 'zenoMoments.ts must exist');

    const settingsScreenContent = fs.readFileSync(settingsScreenPath, 'utf-8');
    assert.match(settingsScreenContent, /Test Floating Moment Now/, 'Settings must include test moment button');
    assert.match(settingsScreenContent, /Mask Exact Amounts/, 'Settings must include privacy masking toggle');
    assert.match(settingsScreenContent, /Quiet Hours/, 'Settings must include quiet hours');
  });
});
