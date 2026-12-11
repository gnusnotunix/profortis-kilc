import type { CSSProperties } from 'react';
import { Moon, Sun } from 'lucide-react';
import { setTheme, useTheme, type ThemeMode } from '../utils/theme';

const OPTIONS: Array<{ mode: ThemeMode; label: string; Icon: typeof Sun }> = [
  { mode: 'light', label: 'Светлая', Icon: Sun },
  { mode: 'dark', label: 'Тёмная', Icon: Moon },
];

const groupStyle: CSSProperties = {
  display: 'inline-flex',
  alignSelf: 'flex-start',
  gap: '8px',
  padding: '4px',
  borderRadius: '10px',
  background: 'var(--app-surface-subtle)',
  border: '1px solid var(--app-border)',
};

function getButtonStyle(active: boolean): CSSProperties {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 14px',
    borderRadius: '8px',
    border: active
      ? '1px solid var(--color-accent-primary)'
      : '1px solid transparent',
    background: active ? 'var(--app-surface)' : 'transparent',
    color: active ? 'var(--app-text)' : 'var(--app-text-secondary)',
    fontSize: '14px',
    fontWeight: active ? 600 : 500,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease',
  };
}

export function ThemeSelector() {
  const theme = useTheme();

  return (
    <div style={groupStyle} role="group" aria-label="Выбор темы оформления">
      {OPTIONS.map(({ mode, label, Icon }) => {
        const active = theme === mode;
        return (
          <button
            key={mode}
            type="button"
            aria-pressed={active}
            style={getButtonStyle(active)}
            onClick={() => setTheme(mode)}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
