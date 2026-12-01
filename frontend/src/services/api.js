import axios from "axios";

// Smart detection: If running on localhost / private dev IPs, use local backend.
// Otherwise (e.g. Vercel deployment), default to the live Render backend.
const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.startsWith("192.168."));

const LIVE_BACKEND_URL = "https://supermarket-saas-hprw.onrender.com";
const LOCAL_BACKEND_URL = "http://localhost:5001";

const DEFAULT_BACKEND_URL = isLocalhost ? LOCAL_BACKEND_URL : LIVE_BACKEND_URL;

// Determine clean root URL without trailing slashes or /api
const rawBase =
  import.meta.env.VITE_BACKEND_URL ||
  import.meta.env.VITE_API_URL ||
  DEFAULT_BACKEND_URL;

export const BACKEND_URL = String(rawBase)
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/api\/?$/, "");

// GUARANTEED: API_URL always ends with /api
export const API_URL = `${BACKEND_URL}/api`;

export const SOCKET_URL =
  import.meta.env.VITE_SOCKET_URL || BACKEND_URL;

const API = axios.create({
  baseURL: API_URL,
  timeout: 20000,
  headers: {
    "Content-Type": "application/json",
  },
});

// Lightweight tenant-aware GET cache & in-flight deduplication
const GET_CACHE_TTL_MS = 12000;
const responseCache = new Map();
const inFlightRequests = new Map();

export function clearApiCache() {
  responseCache.clear();
}

function decodeJwtRole(token) {
  try {
    if (!token || typeof token !== "string") return null;
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(base64));
    return json?.role || null;
  } catch (_) {
    return null;
  }
}

// Request interceptor: normalize endpoint URLs & attach credentials
API.interceptors.request.use((config) => {
  try {
    // If a request already includes /api, strip it so baseURL (/api) isn't duplicated
    let normalizedUrl = config.url && typeof config.url === "string" ? config.url : "";
    if (normalizedUrl.startsWith("/api/")) {
      normalizedUrl = normalizedUrl.replace(/^\/api/, "");
      config.url = normalizedUrl;
    }

    const tabToken = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("grocerease_tab_token") : null;
    const saToken = localStorage.getItem("grocerease_super_admin_token");
    const storeToken = localStorage.getItem("grocerease_store_admin_token");
    const sharedToken = localStorage.getItem("grocerease_auth_token");

    const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
    const isSuperAdminEndpoint = normalizedUrl.startsWith("/super-admin");
    const isSuperAdminPortal = currentPath.startsWith("/super-admin");

    let token = tabToken || sharedToken;
    if (isSuperAdminEndpoint || (isSuperAdminPortal && !normalizedUrl.startsWith("/auth/login"))) {
      if (tabToken && decodeJwtRole(tabToken) === "SUPER_ADMIN") {
        token = tabToken;
      } else if (saToken && decodeJwtRole(saToken) === "SUPER_ADMIN") {
        token = saToken;
      } else if (sharedToken && decodeJwtRole(sharedToken) === "SUPER_ADMIN") {
        token = sharedToken;
      }
    } else if (currentPath.startsWith("/admin")) {
      if (tabToken) {
        token = tabToken;
      } else if (storeToken) {
        token = storeToken;
      } else {
        token = sharedToken;
      }
    }

    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Skip attaching tenant headers when creating a new supermarket as Super Admin
    const isCreateSupermarket =
      normalizedUrl === "/super-admin/supermarkets" &&
      String(config.method || "get").toLowerCase() === "post";

    if (!isCreateSupermarket) {
      const tabStoreJson =
        typeof sessionStorage !== "undefined" ? sessionStorage.getItem("grocerease_tab_supermarket") : null;
      const currentSupermarketJson = tabStoreJson || localStorage.getItem("grocerease_current_supermarket");
      if (currentSupermarketJson) {
        const store = JSON.parse(currentSupermarketJson);
        if (store?._id) {
          config.headers["x-supermarket-id"] = store._id;
        }
        if (store?.code) {
          config.headers["x-supermarket-code"] = store.code;
        }
      }
    }
  } catch (_) {}

  return config;
});

// Wrap API.get with in-flight deduplication + short-TTL tenant-scoped cache,
// and clear cache automatically on any mutating request.
const rawGet = API.get.bind(API);
API.get = function cachedGet(url, config = {}) {
  const method = "get";
  if (config.noCache) {
    return rawGet(url, config);
  }

  const normalizedUrl = typeof url === "string" ? url.replace(/^\/api/, "") : "";
  const storeId =
    (typeof sessionStorage !== "undefined" && sessionStorage.getItem("grocerease_tab_supermarket")) ||
    localStorage.getItem("grocerease_current_supermarket") ||
    "";
  const cacheKey = `${method}:${normalizedUrl}:${JSON.stringify(config.params || {})}:${storeId.slice(0, 60)}`;

  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < GET_CACHE_TTL_MS) {
    return Promise.resolve(cached.res);
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey);
  }

  const reqPromise = rawGet(url, config)
    .then((res) => {
      if (res && res.status >= 200 && res.status < 300) {
        responseCache.set(cacheKey, { ts: Date.now(), res });
      }
      return res;
    })
    .finally(() => {
      inFlightRequests.delete(cacheKey);
    });

  inFlightRequests.set(cacheKey, reqPromise);
  return reqPromise;
};

API.interceptors.response.use(
  (res) => {
    const method = String(res?.config?.method || "get").toLowerCase();
    if (method !== "get") {
      responseCache.clear();
    }
    return res;
  },
  async (err) => {
    const config = err?.config;
    const isGet = String(config?.method || "").toLowerCase() === "get";
    // Retry once on transient network drop (e.g., Render cold start / ERR_CONNECTION_CLOSED)
    if (isGet && !err?.response && config && !config._retried) {
      config._retried = true;
      await new Promise((r) => setTimeout(r, 1200));
      return API.request(config);
    }
    return Promise.reject(err);
  }
);

export default API;
