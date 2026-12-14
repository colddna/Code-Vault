"use client";

import { THEMES, useTheme } from "@/lib/theme";
import styles from "@/app/settings/settings.module.css";

/** Light, dark, or match the system, each with a small preview. Saved in this browser only, so guests can choose too. */
export function ThemePicker({ labelledBy }: { labelledBy: string }) {
  const { theme, setTheme } = useTheme();
  return (
    <>
      <p className={styles.muted}>Choose how Code Vault looks on this device.</p>
      <div className={styles.themeOptions} role="radiogroup" aria-labelledby={labelledBy}>
        {THEMES.map((t) => (
          <label key={t.value} className={styles.themeOption} data-selected={theme === t.value}>
            <input
              type="radio"
              name="theme"
              value={t.value}
              checked={theme === t.value}
              onChange={() => setTheme(t.value)}
              className="visually-hidden"
            />
            <span className={styles.swatch} data-swatch={t.value} aria-hidden="true" />
            <strong>{t.label}</strong>
            <span className={styles.hint}>{t.hint}</span>
          </label>
        ))}
      </div>
    </>
  );
}
