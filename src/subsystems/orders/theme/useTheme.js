import { useGlobalTheme } from '../../../lib/theme.js';

// Buyer-side theme wrapper backed by the unified global theme store.
export function useTheme() {
  const { theme, isDark, setTheme, toggleTheme } = useGlobalTheme();
  return { theme, isDark, setTheme, toggleTheme };
}
