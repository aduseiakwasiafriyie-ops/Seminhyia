import { useColorScheme } from 'react-native';

const light = {
  bg: '#ffffff', card: '#f3f4f6', text: '#111827', sub: '#6b7280',
  accent: '#2563eb', onAccent: '#ffffff', border: '#e5e7eb', danger: '#dc2626',
};
const dark = {
  bg: '#0b0f17', card: '#161b26', text: '#f3f4f6', sub: '#9ca3af',
  accent: '#60a5fa', onAccent: '#0b0f17', border: '#232a38', danger: '#f87171',
};

export function useTheme() {
  return useColorScheme() === 'dark' ? dark : light;
}
