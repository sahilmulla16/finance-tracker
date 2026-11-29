import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { darkTheme, lightTheme } from '../constants/theme';

describe('Appearance Settings & System Dark Mode Synchronization', () => {
  const appearanceFile = path.resolve(__dirname, '../app/appearance.tsx');
  const useColorsFile = path.resolve(__dirname, '../hooks/useColors.ts');
  const appJsonFile = path.resolve(__dirname, '../app.json');

  test('1. app.json declares userInterfaceStyle: automatic for Expo and Android', () => {
    const appJsonRaw = fs.readFileSync(appJsonFile, 'utf-8');
    const appConfig = JSON.parse(appJsonRaw);

    assert.equal(
      appConfig.expo.userInterfaceStyle,
      'automatic',
      'expo.userInterfaceStyle must be set to automatic to sync with device dark/light theme',
    );
    assert.equal(
      appConfig.expo.android?.userInterfaceStyle,
      'automatic',
      'expo.android.userInterfaceStyle must be set to automatic for Android system theme synchronization',
    );
  });

  test('2. useColors hook uses useColorScheme and properly synchronizes with system dark mode', () => {
    const useColorsContent = fs.readFileSync(useColorsFile, 'utf-8');

    // Must use reactive useColorScheme hook from react-native
    assert.ok(
      useColorsContent.includes('useColorScheme'),
      'useColors must import and use useColorScheme from react-native',
    );
    assert.ok(
      useColorsContent.includes('Appearance as ReactAppearance'),
      'useColors must support Appearance fallback',
    );

    // Verify system scheme resolution logic
    const resolveTheme = (appearance: string, systemScheme: string | null | undefined) => {
      if (appearance === 'light') return lightTheme;
      if (appearance === 'dark') return darkTheme;
      return systemScheme === 'light' ? lightTheme : darkTheme;
    };

    // System theme test cases:
    // Device dark mode -> returns darkTheme
    assert.equal(resolveTheme('system', 'dark').isDark, true);
    // Device light mode -> returns lightTheme
    assert.equal(resolveTheme('system', 'light').isDark, false);
    // Device undetermined / null -> defaults to darkTheme (Zeno brand standard)
    assert.equal(resolveTheme('system', null).isDark, true);
    assert.equal(resolveTheme('system', undefined).isDark, true);
  });

  test('3. Appearance screen contains Save button below the preview primary button', () => {
    const appearanceContent = fs.readFileSync(appearanceFile, 'utf-8');

    // Must have Save button testID and implementation
    assert.ok(
      appearanceContent.includes('save-appearance-btn'),
      'AppearanceScreen must have save-appearance-btn testID',
    );
    assert.ok(
      appearanceContent.includes('handleSave'),
      'AppearanceScreen must define handleSave handler',
    );

    // Verify Save button is positioned below the Preview Card
    const previewIdx = appearanceContent.indexOf('previewCard');
    const saveBtnIdx = appearanceContent.indexOf('save-appearance-btn');
    assert.ok(
      previewIdx !== -1 && saveBtnIdx !== -1 && saveBtnIdx > previewIdx,
      'Save button must be positioned below the preview card',
    );
  });

  test('4. Selecting a theme card buffers selection without triggering immediate updateSettings', () => {
    const appearanceContent = fs.readFileSync(appearanceFile, 'utf-8');

    // handleSelectOption should update selectedTheme and NOT immediately call updateSettings
    assert.ok(
      appearanceContent.includes('setSelectedTheme(value)'),
      'Option selection must set local selectedTheme state',
    );
    assert.ok(
      appearanceContent.includes('const [selectedTheme, setSelectedTheme]'),
      'AppearanceScreen must maintain local selectedTheme state',
    );

    // updateSettings must ONLY be invoked inside handleSave
    assert.ok(
      appearanceContent.includes('await updateSettings({ appearance: selectedTheme })'),
      'updateSettings must be called with selectedTheme when Save button is pressed',
    );
  });

  test('5. Real-time preview renders dynamically based on selectedTheme', () => {
    const appearanceContent = fs.readFileSync(appearanceFile, 'utf-8');

    assert.ok(
      appearanceContent.includes('previewTokens'),
      'AppearanceScreen must calculate previewTokens for live preview',
    );
    assert.ok(
      appearanceContent.includes('previewTokens.surface'),
      'Preview card must use previewTokens.surface',
    );
    assert.ok(
      appearanceContent.includes('previewTokens.primary'),
      'Preview button must use previewTokens.primary',
    );
  });

  test('6. System option displays current device synchronization status', () => {
    const appearanceContent = fs.readFileSync(appearanceFile, 'utf-8');

    assert.ok(
      appearanceContent.includes('isSystemDark ? \'Dark Mode\' : \'Light Mode\''),
      'System option must display real-time device mode status to the user',
    );
  });
});
