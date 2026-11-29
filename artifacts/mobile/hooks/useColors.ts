import { useColorScheme, Appearance as ReactAppearance } from 'react-native';
import { darkTheme, lightTheme, type ThemeTokens } from '@/constants/theme';
import { useFinance } from '@/context/FinanceContext';

/**
 * Returns the theme tokens based on user's appearance setting.
 * Supports dark, light, and system (follows device setting).
 */
export function useColors(): ThemeTokens {
  const { settings } = useFinance();
  const hookScheme = useColorScheme();
  const appearance = settings.appearance;

  if (appearance === 'light') return lightTheme;
  if (appearance === 'dark') return darkTheme;

  // System — follow device setting
  // Check reactive useColorScheme() first, falling back to Appearance.getColorScheme()
  const systemScheme = hookScheme ?? ReactAppearance.getColorScheme();
  // If explicitly light, return lightTheme; otherwise (dark or undefined), default to darkTheme
  return systemScheme === 'light' ? lightTheme : darkTheme;
}
