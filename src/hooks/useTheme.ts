import { useContext } from 'react';
import {
  ThemeContext,
  type ThemeContextValue,
} from '../contexts/themeContextValue';

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }
  return ctx;
}
