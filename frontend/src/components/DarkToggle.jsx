import React, { useEffect, useState } from "react";

export default function DarkToggle() {
  const [isDark, setIsDark] = useState(() => {
    try {
      return localStorage.getItem("prefers-dark") === "1";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      localStorage.setItem("prefers-dark", "1");
    } else {
      root.classList.remove("dark");
      localStorage.setItem("prefers-dark", "0");
    }
  }, [isDark]);

  return (
    <button
      onClick={() => setIsDark(v => !v)}
      className="px-3 py-2 rounded-md bg-slate-700 hover:bg-slate-600 text-slate-100"
      aria-label="Toggle dark mode"
    >
      {isDark ? "🌙 Dark" : "☀️ Light"}
    </button>
  );
}
