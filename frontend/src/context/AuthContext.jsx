import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../services/api";

const AuthContext = createContext(null);

export const INITIAL_SUPERMARKETS_CATALOG = [];

function decodeJwtPayload(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );
    return JSON.parse(jsonPayload);
  } catch (_) {
    return null;
  }
}

function validateAndBuildSession(rawToken, rawUser) {
  if (!rawToken || rawToken.startsWith("mock_")) return null;
  const payload = decodeJwtPayload(rawToken);
  if (!payload || !payload.id) return null;
  if (payload.exp && payload.exp * 1000 < Date.now()) return null;

  let parsedUser = null;
  try {
    parsedUser = rawUser ? (typeof rawUser === "string" ? JSON.parse(rawUser) : rawUser) : null;
  } catch (_) {
    parsedUser = null;
  }

  if (parsedUser?.role === "SUPER_ADMIN" && !rawToken.startsWith("eyJ")) {
    return null;
  }

  if (parsedUser && payload.role && parsedUser.role !== payload.role) {
    parsedUser = { ...parsedUser, role: payload.role };
  }
  if (!parsedUser) {
    parsedUser = { _id: payload.id, role: payload.role };
  }
  return { token: rawToken, user: parsedUser };
}

function getPortalScope() {
  if (typeof window === "undefined") return null;
  const p = window.location.pathname || "";
  if (p.startsWith("/super-admin")) return "SUPER_ADMIN";
  if (p.startsWith("/admin")) return "STORE_ADMIN";
  return null;
}

function readStoredAuthState() {
  try {
    const portalScope = getPortalScope();

    // 1. Prefer tab-isolated sessionStorage so Store Admin and Super Admin tabs never overwrite each other
    const tabSession =
      typeof sessionStorage !== "undefined"
        ? validateAndBuildSession(
            sessionStorage.getItem("grocerease_tab_token"),
            sessionStorage.getItem("grocerease_tab_user")
          )
        : null;

    if (tabSession) {
      if (
        !portalScope ||
        (portalScope === "SUPER_ADMIN" && tabSession.user?.role === "SUPER_ADMIN") ||
        (portalScope === "STORE_ADMIN" &&
          (tabSession.user?.role === "STORE_ADMIN" ||
            tabSession.user?.role === "STORE_MANAGER" ||
            tabSession.user?.role === "BRANCH_USER" ||
            tabSession.user?.role === "ADMIN" ||
            tabSession.user?.role === "SUPER_ADMIN"))
      ) {
        return tabSession;
      }
    }

    // 2. Check role-specific localStorage session based on active portal
    if (portalScope === "SUPER_ADMIN") {
      const saSession = validateAndBuildSession(
        localStorage.getItem("grocerease_super_admin_token"),
        localStorage.getItem("grocerease_super_admin_user")
      );
      if (saSession && saSession.user?.role === "SUPER_ADMIN") {
        try {
          sessionStorage.setItem("grocerease_tab_token", saSession.token);
          sessionStorage.setItem("grocerease_tab_user", JSON.stringify(saSession.user));
        } catch (_) {}
        return saSession;
      }

      const sharedSa = validateAndBuildSession(
        localStorage.getItem("grocerease_auth_token"),
        localStorage.getItem("grocerease_user")
      );
      if (sharedSa && sharedSa.user?.role === "SUPER_ADMIN") {
        try {
          sessionStorage.setItem("grocerease_tab_token", sharedSa.token);
          sessionStorage.setItem("grocerease_tab_user", JSON.stringify(sharedSa.user));
        } catch (_) {}
        return sharedSa;
      }
      return { token: null, user: null };
    }

    if (portalScope === "STORE_ADMIN") {
      const storeSession = validateAndBuildSession(
        localStorage.getItem("grocerease_store_admin_token"),
        localStorage.getItem("grocerease_store_admin_user")
      );
      const sharedSession = validateAndBuildSession(
        localStorage.getItem("grocerease_auth_token"),
        localStorage.getItem("grocerease_user")
      );
      const chosen = sharedSession || storeSession;
      if (chosen) {
        try {
          sessionStorage.setItem("grocerease_tab_token", chosen.token);
          sessionStorage.setItem("grocerease_tab_user", JSON.stringify(chosen.user));
        } catch (_) {}
        return chosen;
      }
      return { token: null, user: null };
    }

    // 3. General fallback
    const savedToken = localStorage.getItem("grocerease_auth_token");
    const savedUserRaw = localStorage.getItem("grocerease_user");
    const fallbackSession = validateAndBuildSession(savedToken, savedUserRaw);
    if (!fallbackSession) {
      localStorage.removeItem("grocerease_auth_token");
      localStorage.removeItem("grocerease_user");
      return { token: null, user: null };
    }
    return fallbackSession;
  } catch (_) {
    return { token: null, user: null };
  }
}

export function AuthProvider({ children }) {
  // 1. Initial State from localStorage (Strictly requires real authentication; no auto-logged-in mock fallback)
  const [token, setToken] = useState(() => readStoredAuthState().token);
  const [user, setUser] = useState(() => readStoredAuthState().user);

  const [currentSupermarket, setCurrentSupermarket] = useState(() => {
    try {
      const saved = localStorage.getItem("grocerease_current_supermarket");
      if (saved) return JSON.parse(saved);
    } catch (_) {}
    return null;
  });

  const [supermarkets, setSupermarkets] = useState([]);
  const [loading, setLoading] = useState(false);

  // Sync currentSupermarket to localStorage
  useEffect(() => {
    if (currentSupermarket) {
      try {
        localStorage.setItem("grocerease_current_supermarket", JSON.stringify(currentSupermarket));
      } catch (_) {}
    }
  }, [currentSupermarket]);

  // Live session profile sync from backend for authenticated user
  useEffect(() => {
    const syncLiveProfile = async () => {
      const activeToken =
        token ||
        (typeof sessionStorage !== "undefined" ? sessionStorage.getItem("grocerease_tab_token") : null) ||
        localStorage.getItem("grocerease_auth_token");
      if (!activeToken || activeToken.startsWith("mock_")) return;

      try {
        const res = await API.get("/auth/me", {
          headers: { Authorization: `Bearer ${activeToken}` },
        });
        if (res.data?.success && res.data.user) {
          const u = res.data.user;
          const sm = res.data.supermarket;
          setUser((prev) => ({ ...prev, ...u }));
          try {
            sessionStorage.setItem("grocerease_tab_token", activeToken);
            sessionStorage.setItem("grocerease_tab_user", JSON.stringify(u));
          } catch (_) {}
          if (u.role === "SUPER_ADMIN") {
            localStorage.setItem("grocerease_super_admin_token", activeToken);
            localStorage.setItem("grocerease_super_admin_user", JSON.stringify(u));
          } else {
            localStorage.setItem("grocerease_store_admin_token", activeToken);
            localStorage.setItem("grocerease_store_admin_user", JSON.stringify(u));
          }
          if (localStorage.getItem("grocerease_auth_token") === activeToken) {
            localStorage.setItem("grocerease_user", JSON.stringify(u));
          }
          if (sm && u.role === "STORE_ADMIN") {
            setCurrentSupermarket(sm);
            try {
              sessionStorage.setItem("grocerease_tab_supermarket", JSON.stringify(sm));
            } catch (_) {}
            localStorage.setItem("grocerease_current_supermarket", JSON.stringify(sm));
          }
        }
      } catch (err) {
        if (err.response?.status === 401) {
          try {
            sessionStorage.removeItem("grocerease_tab_token");
            sessionStorage.removeItem("grocerease_tab_user");
          } catch (_) {}
          if (localStorage.getItem("grocerease_auth_token") === activeToken) {
            localStorage.removeItem("grocerease_auth_token");
            localStorage.removeItem("grocerease_user");
          }
          setToken(null);
          setUser(null);
        } else {
          console.warn("Session live profile sync notice:", err.message);
        }
      }
    };

    syncLiveProfile();
  }, [token]);

  // Synchronize auth session across browser tabs without letting Store Admin logins overwrite an active Super Admin tab
  useEffect(() => {
    const handleStorageSync = (e) => {
      const tabTok =
        typeof sessionStorage !== "undefined" ? sessionStorage.getItem("grocerease_tab_token") : null;
      const tabRole = tabTok ? decodeJwtPayload(tabTok)?.role : null;

      if (e.key === null) {
        try {
          sessionStorage.removeItem("grocerease_tab_token");
          sessionStorage.removeItem("grocerease_tab_user");
          sessionStorage.removeItem("grocerease_tab_supermarket");
        } catch (_) {}
        setToken(null);
        setUser(null);
        return;
      }

      // If this tab has a dedicated sessionStorage session, only clear it when its own role explicitly logs out
      if (tabTok && tabRole) {
        if (tabRole === "SUPER_ADMIN" && e.key === "grocerease_super_admin_token" && !e.newValue) {
          try {
            sessionStorage.removeItem("grocerease_tab_token");
            sessionStorage.removeItem("grocerease_tab_user");
          } catch (_) {}
          setToken(null);
          setUser(null);
        } else if (tabRole !== "SUPER_ADMIN" && e.key === "grocerease_store_admin_token" && !e.newValue) {
          try {
            sessionStorage.removeItem("grocerease_tab_token");
            sessionStorage.removeItem("grocerease_tab_user");
          } catch (_) {}
          setToken(null);
          setUser(null);
        }
        return;
      }

      if (e.key === "grocerease_auth_token" || e.key === "grocerease_user") {
        const synced = readStoredAuthState();
        setToken(synced.token);
        setUser(synced.user);
      }
      if (e.key === "grocerease_current_supermarket" && tabRole !== "SUPER_ADMIN") {
        try {
          setCurrentSupermarket(e.newValue ? JSON.parse(e.newValue) : null);
        } catch (_) {}
      }
    };
    window.addEventListener("storage", handleStorageSync);
    return () => window.removeEventListener("storage", handleStorageSync);
  }, []);

  // Load all supermarkets from backend
  const loadSupermarkets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await API.get("/super-admin/supermarkets");
      if (res.data?.success && Array.isArray(res.data.supermarkets)) {
        setSupermarkets(res.data.supermarkets);

        // If current supermarket ID matches one from DB, sync updated attributes
        const activeId = currentSupermarket?._id;
        const matched = res.data.supermarkets.find((s) => s._id === activeId || s.code === currentSupermarket?.code);
        if (matched) {
          setCurrentSupermarket(matched);
        } else if (res.data.supermarkets.length > 0 && !currentSupermarket) {
          setCurrentSupermarket(res.data.supermarkets[0]);
        }
      }
    } catch (err) {
      console.warn("Supermarkets load notice:", err.message);
    } finally {
      setLoading(false);
    }
  }, [currentSupermarket?.code, currentSupermarket?._id]);

  useEffect(() => {
    if (user?.role === "SUPER_ADMIN") {
      loadSupermarkets();
    }
  }, [user?.role, loadSupermarkets]);

  // Real-time synchronization via Socket.IO for supermarkets & platform stats
  useEffect(() => {
    let socket;
    try {
      socket = io(SOCKET_URL, {
        transports: ["websocket", "polling"],
      });

      socket.on("supermarket:deleted", (data) => {
        if (!data) return;
        setSupermarkets((prev) =>
          prev.filter((s) => s._id !== data.id && s.code !== data.code)
        );
        setCurrentSupermarket((prev) => {
          if (prev && (prev._id === data.id || prev.code === data.code)) {
            return null;
          }
          return prev;
        });
        window.dispatchEvent(new Event("grocerease_storage_updated"));
      });

      socket.on("supermarket:created", (data) => {
        if (data?.supermarket) {
          setSupermarkets((prev) => {
            const exists = prev.some((s) => s._id === data.supermarket._id || s.code === data.supermarket.code);
            return exists ? prev : [data.supermarket, ...prev];
          });
          window.dispatchEvent(new Event("grocerease_storage_updated"));
        }
      });

      socket.on("supermarket:updated", (data) => {
        if (data?.supermarket) {
          setSupermarkets((prev) =>
            prev.map((s) => (s._id === data.supermarket._id || s.code === data.supermarket.code ? data.supermarket : s))
          );
          setCurrentSupermarket((prev) => {
            if (prev && (prev._id === data.supermarket._id || prev.code === data.supermarket.code)) {
              return data.supermarket;
            }
            return prev;
          });
          window.dispatchEvent(new Event("grocerease_storage_updated"));
        }
      });

      socket.on("supermarket:availability_updated", (data) => {
        if (!data) return;
        const matchesStore = (s) =>
          s &&
          (String(s._id) === String(data.supermarketId) ||
            String(s.code || "").toUpperCase() === String(data.supermarketCode || "").toUpperCase());

        setSupermarkets((prev) =>
          prev.map((s) => {
            if (matchesStore(s)) {
              return {
                ...s,
                onlineDeliveryAvailable: data.onlineDeliveryAvailable === true,
                selfPickupAvailable: data.selfPickupAvailable === true,
                onlineAvailable: data.onlineDeliveryAvailable === true || data.selfPickupAvailable === true || data.onlineAvailable === true,
                offlineAvailable: data.selfPickupAvailable === true || data.offlineAvailable === true,
              };
            }
            return s;
          })
        );
        setCurrentSupermarket((prev) => {
          if (matchesStore(prev)) {
            const updated = {
              ...prev,
              onlineDeliveryAvailable: data.onlineDeliveryAvailable === true,
              selfPickupAvailable: data.selfPickupAvailable === true,
              onlineAvailable: data.onlineDeliveryAvailable === true || data.selfPickupAvailable === true || data.onlineAvailable === true,
              offlineAvailable: data.selfPickupAvailable === true || data.offlineAvailable === true,
            };
            try {
              localStorage.setItem("grocerease_current_supermarket", JSON.stringify(updated));
            } catch (_) {}
            return updated;
          }
          return prev;
        });
        window.dispatchEvent(new Event("grocerease_storage_updated"));
      });

      socket.on("platform:stats_updated", () => {
        loadSupermarkets();
      });
    } catch (_) {}

    return () => {
      if (socket) socket.disconnect();
    };
  }, [loadSupermarkets]);

  // Delete supermarket permanently from database and update state immediately
  const deleteSupermarketById = async (id) => {
    try {
      const res = await API.delete(`/super-admin/supermarkets/${id}`);
      if (res.data?.success) {
        setSupermarkets((prev) => prev.filter((s) => s._id !== id && s.code !== id));
        setCurrentSupermarket((prev) => {
          if (prev && (prev._id === id || prev.code === id)) {
            return null;
          }
          return prev;
        });
        window.dispatchEvent(new Event("grocerease_storage_updated"));
      }
      return res.data;
    } catch (err) {
      throw err;
    }
  };

  // Login handler - Strict server-side authentication with tab + role isolation
  const login = async (username, password) => {
    try {
      const res = await API.post("/auth/login", { username, password });
      if (res.data?.success) {
        const { token: receivedToken, user: receivedUser } = res.data;
        const authenticatedUser = { ...receivedUser, isRealLogin: true };

        try {
          sessionStorage.setItem("grocerease_tab_token", receivedToken);
          sessionStorage.setItem("grocerease_tab_user", JSON.stringify(authenticatedUser));
        } catch (_) {}

        localStorage.setItem("grocerease_auth_token", receivedToken);
        localStorage.setItem("grocerease_user", JSON.stringify(authenticatedUser));

        setToken(receivedToken);
        setUser(authenticatedUser);

        if (authenticatedUser.role === "STORE_ADMIN" || authenticatedUser.role === "STORE_MANAGER" || authenticatedUser.role === "BRANCH_USER" || authenticatedUser.role === "ADMIN") {
          localStorage.setItem("grocerease_store_admin_token", receivedToken);
          localStorage.setItem("grocerease_store_admin_user", JSON.stringify(authenticatedUser));

          const storeObj = res.data.supermarket || (typeof authenticatedUser.supermarket === "object" ? authenticatedUser.supermarket : null) || {
            _id: authenticatedUser.supermarket,
            code: authenticatedUser.supermarketCode || "",
            name: authenticatedUser.supermarketName || "Supermarket",
          };

          try {
            sessionStorage.setItem("grocerease_tab_supermarket", JSON.stringify(storeObj));
          } catch (_) {}
          localStorage.setItem("grocerease_current_supermarket", JSON.stringify(storeObj));
          setCurrentSupermarket(storeObj);
        } else if (authenticatedUser.role === "SUPER_ADMIN") {
          localStorage.setItem("grocerease_super_admin_token", receivedToken);
          localStorage.setItem("grocerease_super_admin_user", JSON.stringify(authenticatedUser));

          try {
            sessionStorage.removeItem("grocerease_tab_supermarket");
          } catch (_) {}
          localStorage.removeItem("grocerease_current_supermarket");
          setCurrentSupermarket(null);
        }

        window.dispatchEvent(new Event("grocerease_storage_updated"));
        return { success: true, user: authenticatedUser };
      }
      return { success: false, message: res.data?.message || "Invalid credentials." };
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Invalid credentials. Please verify your Email and Password.";
      return { success: false, message: msg };
    }
  };

  // Logout handler
  const logout = () => {
    const activeRole = user?.role;
    try {
      sessionStorage.removeItem("grocerease_tab_token");
      sessionStorage.removeItem("grocerease_tab_user");
      sessionStorage.removeItem("grocerease_tab_supermarket");
    } catch (_) {}

    if (activeRole === "SUPER_ADMIN") {
      localStorage.removeItem("grocerease_super_admin_token");
      localStorage.removeItem("grocerease_super_admin_user");
    } else if (activeRole === "STORE_ADMIN" || activeRole === "STORE_MANAGER" || activeRole === "BRANCH_USER" || activeRole === "ADMIN") {
      localStorage.removeItem("grocerease_store_admin_token");
      localStorage.removeItem("grocerease_store_admin_user");
    } else {
      localStorage.removeItem("grocerease_super_admin_token");
      localStorage.removeItem("grocerease_super_admin_user");
      localStorage.removeItem("grocerease_store_admin_token");
      localStorage.removeItem("grocerease_store_admin_user");
    }

    localStorage.removeItem("grocerease_auth_token");
    localStorage.removeItem("grocerease_user");
    localStorage.removeItem("grocerease_current_supermarket");
    setToken(null);
    setUser(null);
    window.location.href = "/login";
  };

  // Switch supermarket (Super Admin privilege)
  const switchSupermarket = (supermarketOrId) => {
    let storeToSet = null;
    if (typeof supermarketOrId === "object" && supermarketOrId !== null) {
      storeToSet = supermarketOrId;
    } else {
      storeToSet = supermarkets.find((s) => s._id === supermarketOrId || s.code === supermarketOrId);
    }

    if (storeToSet) {
      setCurrentSupermarket(storeToSet);
      try {
        sessionStorage.setItem("grocerease_tab_supermarket", JSON.stringify(storeToSet));
        localStorage.setItem("grocerease_current_supermarket", JSON.stringify(storeToSet));
      } catch (_) {}
      window.dispatchEvent(new Event("grocerease_storage_updated"));
      return storeToSet;
    }
    return null;
  };

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isStoreAdmin = user?.role === "STORE_ADMIN";

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        role: user?.role || null,
        isSuperAdmin,
        isStoreAdmin,
        currentSupermarket,
        supermarkets,
        loading,
        login,
        logout,
        switchSupermarket,
        loadSupermarkets,
        deleteSupermarketById,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

