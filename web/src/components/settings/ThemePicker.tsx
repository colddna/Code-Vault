"use client";

/**
 * Light, dark, or match the system.
 * Coming with the theme step: useTheme(), saved in localStorage (no API).
 */
export function ThemePicker() {
  return (
    <div className="shell">
      <strong>ThemePicker</strong> <code>components/settings/ThemePicker.tsx</code>
      <p>
        <label><input type="radio" name="theme" disabled /> Light</label>{" "}
        <label><input type="radio" name="theme" disabled /> Dark</label>{" "}
        <label><input type="radio" name="theme" disabled defaultChecked /> Match my system</label>
      </p>
    </div>
  );
}
