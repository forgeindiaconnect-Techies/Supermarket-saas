import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

const ThemeContext = createContext(null);

const SA_THEME_KEY = "grocerease_sa_theme";
const STORE_THEME_KEY = "grocerease_store_theme";

function getInitialTheme(storageKey, fallback = "light") {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === "light" || saved === "dark") {
      return saved;
    }
  } catch (_) {}
  return fallback;
}

export function ThemeProvider({ children }) {
  const [superAdminTheme, setSuperAdminThemeState] = useState(() =>
    getInitialTheme(SA_THEME_KEY, "light")
  );
  const [storeAdminTheme, setStoreAdminThemeState] = useState(() =>
    getInitialTheme(STORE_THEME_KEY, "light")
  );

  const setSuperAdminTheme = useCallback((mode) => {
    const validMode = mode === "light" ? "light" : "dark";
    setSuperAdminThemeState(validMode);
    try {
      localStorage.setItem(SA_THEME_KEY, validMode);
    } catch (_) {}
  }, []);

  const toggleSuperAdminTheme = useCallback(() => {
    setSuperAdminThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(SA_THEME_KEY, next);
      } catch (_) {}
      return next;
    });
  }, []);

  const setStoreAdminTheme = useCallback((mode) => {
    const validMode = mode === "light" ? "light" : "dark";
    setStoreAdminThemeState(validMode);
    try {
      localStorage.setItem(STORE_THEME_KEY, validMode);
    } catch (_) {}
  }, []);

  const toggleStoreAdminTheme = useCallback(() => {
    setStoreAdminThemeState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem(STORE_THEME_KEY, next);
      } catch (_) {}
      return next;
    });
  }, []);

  // Keep cross-tab theme preference in sync if changed in another tab
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === SA_THEME_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setSuperAdminThemeState(e.newValue);
      }
      if (e.key === STORE_THEME_KEY && (e.newValue === "light" || e.newValue === "dark")) {
        setStoreAdminThemeState(e.newValue);
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        superAdminTheme,
        setSuperAdminTheme,
        toggleSuperAdminTheme,
        storeAdminTheme,
        setStoreAdminTheme,
        toggleStoreAdminTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      superAdminTheme: "dark",
      setSuperAdminTheme: () => {},
      toggleSuperAdminTheme: () => {},
      storeAdminTheme: "dark",
      setStoreAdminTheme: () => {},
      toggleStoreAdminTheme: () => {},
    };
  }
  return ctx;
}

