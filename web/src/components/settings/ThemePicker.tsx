"use client";

import { THEMES, useTheme } from "@/lib/theme";

/** Light, dark, or match the system. Saved in this browser only, so guests can choose too. */
export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  return (
    <fieldset className="shell">
      <legend>Appearance</legend>
      <p>Choose how Code Vault looks on this device.</p>
      {THEMES.map((t) => (
        <p key={t.value}>
          <label>
            <input
              type="radio"
              name="theme"
              value={t.value}
              checked={theme === t.value}
              onChange={() => setTheme(t.value)}
            />{" "}
            <strong>{t.label}</strong> · {t.hint}
          </label>
        </p>
      ))}
    </fieldset>
  );
}
