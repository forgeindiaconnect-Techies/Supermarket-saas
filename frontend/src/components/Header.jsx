import React, { useState, useEffect, useRef, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  Bell,
  Search,
  Menu,
  ChevronDown,
  ShoppingCart,
  Store,
  Shield,
  ExternalLink,
  Check,
  Clock,
  User,
  CheckCircle2,
  ArrowRight,
  Package,
  Boxes,
  X,
  Sparkles,
  Users,
  Barcode,
  Building2,
  LogOut,
  MessageSquare,
  Home,
  PlusCircle,
  Camera,
  BarChart2,
  Settings,
  Compass,
  Sun,
  Moon,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { useTheme } from "../context/ThemeContext";
import {
  getPersistentProducts,
  mergeApiWithStorage,
} from "../utils/realtimeStorage";

const NOTIF_READ_KEY = "grocerease_notif_read_ids";

// Formats timestamp exactly matching user's image: "11 Nov 2026, 05:48 PM"
const formatNotifTime = (timestamp) => {
  if (!timestamp) return "Just now";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "Just now";

  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
  ];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const hoursStr = String(hours).padStart(2, "0");

  return `${day} ${month} ${year}, ${hoursStr}:${minutes} ${ampm}`;
};

// Formats timestamp matching Image 2 & 3: "05:18 pm" or "24 Nov, 05:18 pm"
const formatNotifTimeShort = (timestamp) => {
  if (!timestamp) return "Just now";
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) return "Just now";

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "pm" : "am";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const hoursStr = String(hours).padStart(2, "0");
  const timePart = `${hoursStr}:${minutes} ${ampm}`;

  const now = new Date();
  const isToday =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();

  if (isToday) {
    return timePart;
  }

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = d.getDate();
  const month = months[d.getMonth()];
  return `${day} ${month}, ${timePart}`;
};

// Sidebar navigation pages for global search matching
const ADMIN_NAV_PAGES = [
  {
    path: "/admin",
    label: "Dashboard",
    description: "Store overview, sales velocity, revenue metrics & fast actions",
    keywords: ["dashboard", "home", "overview", "analytics", "main", "store overview", "dash"],
    icon: Home,
    color: "#2563eb",
    bgColor: "#eff6ff",
    borderColor: "#bfdbfe",
  },
  {
    path: "/admin/barcodes",
    label: "Barcodes",
    description: "Scan barcodes, bulk generator, printable labels & thermal sticker export",
    keywords: ["barcodes", "barcode", "barcode generator", "generate barcode", "labels", "print barcode", "ean", "ean13", "upc", "stickers", "print labels", "qr"],
    icon: Barcode,
    color: "#059669",
    bgColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  {
    path: "/admin/products",
    label: "Products",
    description: "Manage supermarket catalog, pricing, categories & shelf status",
    keywords: ["products", "product", "items", "catalog", "grocery", "item list", "goods"],
    icon: Package,
    color: "#2563eb",
    bgColor: "#eff6ff",
    borderColor: "#bfdbfe",
  },
  {
    path: "/admin/add-product",
    label: "Add Product",
    description: "Create new product record with barcode, image, price & stock",
    keywords: ["add product", "new product", "create product", "add item", "new item", "insert product"],
    icon: PlusCircle,
    color: "#7c3aed",
    bgColor: "#f5f3ff",
    borderColor: "#ddd6fe",
  },
  {
    path: "/admin/scan-enter",
    label: "Scan & Enter",
    description: "AI barcode camera scanner, quick product check-in & stock lookup",
    keywords: ["scan", "scan enter", "scan & enter", "camera", "barcode scanner", "quick scan", "scanner", "camera scan"],
    icon: Camera,
    color: "#d97706",
    bgColor: "#fffbeb",
    borderColor: "#fde68a",
  },
  {
    path: "/admin/inventory",
    label: "Inventory",
    description: "Stock levels, low-stock warnings, reorder alerts & shelf auditing",
    keywords: ["inventory", "stock", "stocks", "units", "quantity", "low stock", "warehouse", "reorder"],
    icon: Boxes,
    color: "#0891b2",
    bgColor: "#ecfeff",
    borderColor: "#a5f3fc",
  },
  {
    path: "/admin/orders",
    label: "Orders",
    description: "Live customer orders, instant gate clearance, payment status & receipts",
    keywords: ["orders", "order", "sales", "transactions", "billing", "receipts", "invoices", "gate clearance", "checkout"],
    icon: ShoppingCart,
    color: "#ea580c",
    bgColor: "#fff7ed",
    borderColor: "#fed7aa",
  },
  {
    path: "/admin/customers",
    label: "Customers",
    description: "Shopper directory, contact details, total spend & transaction history",
    keywords: ["customers", "customer", "shoppers", "users", "clients", "buyers", "directory", "contacts"],
    icon: Users,
    color: "#059669",
    bgColor: "#ecfdf5",
    borderColor: "#a7f3d0",
  },
  {
    path: "/admin/reports",
    label: "Reports",
    description: "Fiscal analytics, daily revenue breakdowns, top products & tax summary",
    keywords: ["reports", "report", "analytics", "metrics", "financials", "revenue", "profit", "sales report"],
    icon: BarChart2,
    color: "#4f46e5",
    bgColor: "#eef2ff",
    borderColor: "#c7d2fe",
  },
  {
    path: "/admin/chat",
    label: "Super Admin Chat",
    description: "Real-time direct chat channel with GrocerEase Super Admin platform support",
    keywords: ["chat", "super admin chat", "support", "help", "message", "messages", "inbox", "contact super admin"],
    icon: MessageSquare,
    color: "#0284c7",
    bgColor: "#f0f9ff",
    borderColor: "#bae6fd",
  },
  {
    path: "/admin/settings",
    label: "Settings / My Profile",
    description: "Store profile information, branch unique code, password & security credentials",
    keywords: ["settings", "profile", "my profile", "account", "store settings", "admin credentials", "password"],
    icon: Settings,
    color: "#475569",
    bgColor: "#f8fafc",
    borderColor: "#e2e8f0",
  },
];

export default function Header({ onMenuClick }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isSuperAdmin, currentSupermarket, logout } = useAuth();
  const { storeAdminTheme, setStoreAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";

  const headerAdminName = useMemo(() => {
    if (isSuperAdmin) return "Super Admin";
    return user?.name || currentSupermarket?.adminName || currentSupermarket?.ownerName || "Store Admin";
  }, [isSuperAdmin, user, currentSupermarket]);
  const [backendOnline, setBackendOnline] = useState(true);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false);
  const [catalogProducts, setCatalogProducts] = useState(getPersistentProducts);
  const [catalogOrders, setCatalogOrders] = useState([]);
  const [catalogCustomers, setCatalogCustomers] = useState([]);
  const [catalogLoaded, setCatalogLoaded] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const notifDropdownRef = useRef(null);
  const profileDropdownRef = useRef(null);
  const searchContainerRef = useRef(null);
  const mobileSearchInputRef = useRef(null);

  // Preload catalog data immediately on mount and on storage events
  const loadSearchCatalog = async () => {
    try {
      const [prodRes, ordRes] = await Promise.allSettled([
        API.get("/products"),
        API.get("/orders"),
      ]);

      let loadedProducts = getPersistentProducts();
      if (
        prodRes.status === "fulfilled" &&
        prodRes.value.data?.success &&
        Array.isArray(prodRes.value.data.products)
      ) {
        loadedProducts = mergeApiWithStorage(prodRes.value.data.products);
      }
      setCatalogProducts(loadedProducts);

      if (ordRes.status === "fulfilled" && ordRes.value.data?.success && Array.isArray(ordRes.value.data.orders)) {
        const ords = ordRes.value.data.orders;
        setCatalogOrders(ords);

        // Derive unique customers from orders
        const customerMap = new Map();
        ords.forEach((o) => {
          if (o.customer && (o.customer.name || o.customer.phone)) {
            const key = o.customer.phone || o.customer.name;
            if (!customerMap.has(key)) {
              customerMap.set(key, {
                name: o.customer.name || "Customer",
                phone: o.customer.phone || "",
                email: o.customer.email || "",
                ordersCount: 1,
                lastOrder: o.orderNumber,
              });
            } else {
              customerMap.get(key).ordersCount += 1;
            }
          }
        });
        setCatalogCustomers(Array.from(customerMap.values()));
      }
      setCatalogLoaded(true);
    } catch (_) {
      setCatalogProducts(getPersistentProducts());
      setCatalogLoaded(true);
    }
  };

  useEffect(() => {
    loadSearchCatalog();

    const handleStorageUpdate = () => {
      setCatalogProducts(getPersistentProducts());
    };
    window.addEventListener("grocerease_storage_updated", handleStorageUpdate);

    return () => {
      window.removeEventListener("grocerease_storage_updated", handleStorageUpdate);
    };
  }, [currentSupermarket]);

  useEffect(() => {
    if (mobileSearchOpen && mobileSearchInputRef.current) {
      mobileSearchInputRef.current.focus();
    }
  }, [mobileSearchOpen]);

  // Filtered Results for Search Dropdown
  const cleanQuery = searchQuery.toLowerCase().trim();

  // 1. Sidebar Navigation Pages (e.g. Barcodes, Products, Orders, Reports, Settings)
  const matchingNavPages = useMemo(() => {
    if (!cleanQuery) return [];
    return ADMIN_NAV_PAGES.filter((page) => {
      const q = cleanQuery.toLowerCase();
      const labelMatch = page.label.toLowerCase().includes(q);
      const pathMatch = page.path.toLowerCase().includes(q);
      const descMatch = page.description.toLowerCase().includes(q);
      const keywordMatch = page.keywords.some((k) =>
        k.toLowerCase().includes(q) || q.includes(k.toLowerCase())
      );
      return labelMatch || pathMatch || descMatch || keywordMatch;
    }).slice(0, 4);
  }, [cleanQuery]);

  const matchingProducts = useMemo(() => {
    if (!cleanQuery) return [];
    return catalogProducts
      .filter((p) =>
        p.name?.toLowerCase().includes(cleanQuery) ||
        p.brand?.toLowerCase().includes(cleanQuery) ||
        p.category?.toLowerCase().includes(cleanQuery) ||
        p.barcode?.toLowerCase().includes(cleanQuery)
      )
      .slice(0, 4);
  }, [catalogProducts, cleanQuery]);

  const matchingOrders = useMemo(() => {
    if (!cleanQuery) return [];
    return catalogOrders
      .filter((o) =>
        o.orderNumber?.toLowerCase().includes(cleanQuery) ||
        o.customer?.name?.toLowerCase().includes(cleanQuery) ||
        o.customer?.phone?.toLowerCase().includes(cleanQuery) ||
        o.paymentStatus?.toLowerCase().includes(cleanQuery) ||
        o.paymentMethod?.toLowerCase().includes(cleanQuery)
      )
      .slice(0, 4);
  }, [catalogOrders, cleanQuery]);

  const matchingCustomers = useMemo(() => {
    if (!cleanQuery) return [];
    return catalogCustomers
      .filter((c) =>
        c.name?.toLowerCase().includes(cleanQuery) ||
        c.phone?.toLowerCase().includes(cleanQuery) ||
        c.email?.toLowerCase().includes(cleanQuery)
      )
      .slice(0, 3);
  }, [catalogCustomers, cleanQuery]);

  const totalResultsCount =
    matchingNavPages.length +
    matchingProducts.length +
    matchingOrders.length +
    matchingCustomers.length;

  const handleSelectNavPage = (nav) => {
    setSearchDropdownOpen(false);
    setSearchQuery("");
    navigate(nav.path);
  };

  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    const trimmed = searchQuery.trim();
    const clean = trimmed.toLowerCase();
    setSearchDropdownOpen(false);

    // 1. Navigation Pages Match (Highest priority when user types a page name like "barcodes", "inventory", etc.)
    if (matchingNavPages.length > 0) {
      const exactMatch = matchingNavPages.find(
        (p) =>
          p.label.toLowerCase() === clean ||
          p.keywords.some((k) => k.toLowerCase() === clean) ||
          clean === p.path.toLowerCase().replace("/admin/", "") ||
          clean.startsWith(p.label.toLowerCase()) ||
          p.label.toLowerCase().startsWith(clean)
      );
      if (exactMatch) {
        setSearchQuery("");
        navigate(exactMatch.path);
        return;
      }
      if (matchingProducts.length === 0 && matchingOrders.length === 0) {
        setSearchQuery("");
        navigate(matchingNavPages[0].path);
        return;
      }
    }

    // 2. Orders Match
    if (
      trimmed.toLowerCase().startsWith("ord") ||
      (matchingOrders.length > 0 && matchingProducts.length === 0)
    ) {
      navigate(`/admin/orders?search=${encodeURIComponent(trimmed)}`);
    } else if (matchingCustomers.length > 0 && matchingProducts.length === 0 && matchingOrders.length === 0) {
      navigate(`/admin/customers?search=${encodeURIComponent(trimmed)}`);
    } else {
      // Default: Search in Products
      navigate(`/admin/products?search=${encodeURIComponent(trimmed)}`);
    }
  };

  const handleSelectProduct = (product) => {
    setSearchDropdownOpen(false);
    navigate(`/admin/products?search=${encodeURIComponent(product.name)}`);
  };

  const handleSelectOrder = (order) => {
    setSearchDropdownOpen(false);
    navigate(`/admin/orders?search=${encodeURIComponent(order.orderNumber)}`);
  };

  const handleSelectCustomer = (customer) => {
    setSearchDropdownOpen(false);
    navigate(`/admin/customers?search=${encodeURIComponent(customer.name)}`);
  };

  // Live Real-Time Notifications: ONLY Cart additions, Payment Pending, Payment Approved
  const [notifications, setNotifications] = useState([]);
  const [socketConnected, setSocketConnected] = useState(false);

  const isNotifPage = location.pathname.startsWith("/admin/notifications");
  const notifReadKey = `grocerease_notif_read_ids_${currentSupermarket?._id || currentSupermarket?.code || "default"}`;
  const notifDismissedKey = `grocerease_notif_dismissed_ids_${currentSupermarket?._id || currentSupermarket?.code || "default"}`;

  // Load ONLY real-time customer cart, pending payment, approved payment, and review notifications
  const loadRealNotifications = async () => {
    try {
      const activeStoreId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : null);
      const activeStoreCode = (currentSupermarket?.code || user?.supermarketCode || "").toUpperCase();

      const [ordersRes, cartRes] = await Promise.allSettled([
        API.get("/orders", {
          headers: {
            "x-supermarket-id": activeStoreId || "",
            "x-supermarket-code": activeStoreCode || "",
          },
        }),
        API.get("/orders/cart-activity", {
          headers: {
            "x-supermarket-id": activeStoreId || "",
            "x-supermarket-code": activeStoreCode || "",
          },
        }),
      ]);

      let readSet = new Set();
      let dismissedSet = new Set();
      try {
        readSet = new Set(JSON.parse(localStorage.getItem(notifReadKey) || "[]"));
        dismissedSet = new Set(JSON.parse(localStorage.getItem(notifDismissedKey) || "[]"));
      } catch (_) {}

      const items = [];

      // 1. Orders: categorized by fulfillment choice and payment status, strictly tenant isolated
      if (
        ordersRes.status === "fulfilled" &&
        ordersRes.value.data?.success &&
        Array.isArray(ordersRes.value.data.orders)
      ) {
        let orderList = ordersRes.value.data.orders;
        // Strict tenant isolation guard
        orderList = orderList.filter((o) => {
          const oId = o.supermarket ? (typeof o.supermarket === "object" ? String(o.supermarket._id || o.supermarket) : String(o.supermarket)) : null;
          const oCode = o.supermarketCode ? String(o.supermarketCode).toUpperCase() : null;
          const matchId = activeStoreId && oId && activeStoreId === oId;
          const matchCode = activeStoreCode && oCode && activeStoreCode === oCode;
          return matchId || matchCode;
        });

        orderList.forEach((o) => {
          const custName = (
            o.customer?.name ||
            o.deliveryCustomerName ||
            o.customerName ||
            "Customer"
          ).trim();
          const rawAmount = Number(o.totalAmount || 0);
          const formattedAmount = rawAmount % 1 === 0 ? rawAmount.toFixed(0) : rawAmount.toFixed(2);
          const storeName = o.supermarket?.name || o.supermarketName || currentSupermarket?.name || "Supermarket";

          const oType = String(o.orderType || "").toUpperCase();
          const fChoice = String(o.fulfillmentChoice || "").toUpperCase();
          const hasPickup = Boolean(o.pickupStatus && String(o.pickupStatus).trim() !== "");
          const isStorePickup =
            oType.includes("PICKUP") ||
            fChoice === "STORE_COLLECTION" ||
            hasPickup;

          const isDelivery =
            !isStorePickup && (
              oType.includes("DELIVERY") ||
              fChoice.includes("DELIVERY") ||
              Boolean(o.deliveryAddress || o.deliveryPartner)
            );

          const isCompletedOrApproved =
            o.paymentStatus === "Completed" ||
            o.paymentStatus === "Approved" ||
            o.status === "Completed" ||
            o.status === "Delivered";

          if (o.paymentStatus === "Pending") {
            const notifId = `pending-${o._id || o.orderNumber}`;
            if (!dismissedSet.has(notifId)) {
              items.push({
                id: notifId,
                type: "pending",
                badgeClass: "pending",
                badge: "PRE-BOOKING",
                title: "New Pre-Booking",
                actor: custName,
                message: `${custName} is waiting for payment approval (₹${formattedAmount}).`,
                timestamp: o.createdAt || new Date().toISOString(),
                read: readSet.has(notifId),
                order: o,
                dotColor: "#D97706",
                storeName,
                isDelivery,
                isStorePickup,
              });
            }
          } else if (isCompletedOrApproved) {
            const notifId = `payment-${o._id || o.orderNumber}`;
            if (!dismissedSet.has(notifId)) {
              let title = "In-Store Payment Successful";
              let badge = "PAYMENT SUCCESSFUL";
              let message = `${custName} successfully paid ₹${formattedAmount} for an In-Store purchase.`;
              let dotColor = "#2563EB";

              if (isDelivery) {
                title = "Online Delivery Payment Successful";
                badge = "PAYMENT SUCCESSFUL";
                message = `${custName} successfully paid ₹${formattedAmount} for an Online Delivery order.`;
                dotColor = "#2563EB";
              } else if (isStorePickup) {
                title = "Store Pickup Payment Successful";
                badge = "PAYMENT SUCCESSFUL";
                message = `${custName} successfully paid ₹${formattedAmount} for a Store Pickup order.`;
                dotColor = "#2563EB";
              }

              items.push({
                id: notifId,
                type: "approved",
                badgeClass: "payment",
                badge,
                title,
                actor: custName,
                message,
                timestamp: o.approvedAt || o.completedAt || o.createdAt || new Date().toISOString(),
                read: readSet.has(notifId),
                order: o,
                dotColor,
                storeName,
                isDelivery,
                isStorePickup,
              });
            }
          }

          // Customer Review Received notification (Real-time from MongoDB order)
          if (o.review && (o.review.rating || o.review.stars)) {
            const notifId = `review-${o._id || o.orderNumber}`;
            if (!dismissedSet.has(notifId)) {
              const reviewRating = Number(o.review.rating || o.review.stars || 0);
              const reviewComment = (o.review.comment || o.review.review || "").trim();
              const reviewerName = o.review.customerName || custName;

              items.push({
                id: notifId,
                type: "review",
                badgeClass: "review",
                badge: `⭐ ${reviewRating.toFixed(1)} REVIEW`,
                title: isDelivery ? "Online Delivery Review Received" : isStorePickup ? "Store Pickup Review Received" : "Customer Review Received",
                actor: reviewerName,
                message: `${reviewerName} rated ${reviewRating.toFixed(1)} Stars${reviewComment ? `: "${reviewComment}"` : ""} for Order #${o.orderNumber || o._id}.`,
                timestamp: o.review.createdAt || o.review.submittedAt || o.updatedAt || o.completedAt || o.createdAt || new Date().toISOString(),
                read: readSet.has(notifId),
                order: o,
                dotColor: "#F59E0B",
                storeName,
                isDelivery,
                isStorePickup,
              });
            }
          }
        });
      }

      // 2. Customer Add to Cart: strictly filtered by tenant
      if (
        cartRes.status === "fulfilled" &&
        cartRes.value.data?.success &&
        Array.isArray(cartRes.value.data.activities)
      ) {
        let actList = cartRes.value.data.activities;
        // Strict tenant isolation guard
        actList = actList.filter((act) => {
          const aId = act.supermarket ? (typeof act.supermarket === "object" ? String(act.supermarket._id || act.supermarket) : String(act.supermarket)) : null;
          const aCode = act.supermarketCode ? String(act.supermarketCode).toUpperCase() : null;
          const matchId = activeStoreId && aId && activeStoreId === aId;
          const matchCode = activeStoreCode && aCode && activeStoreCode === aCode;
          return matchId || matchCode;
        });

        actList.forEach((act) => {
          const notifId = `cart-${act._id || Math.random()}`;
          if (dismissedSet.has(notifId)) return;

          const custName = (act.customerName || "Mobile Shopper").trim();
          const prodName = act.productName || "Product";
          const isPickup =
            String(act.fulfillmentType || act.orderType || "").toUpperCase().includes("PICKUP") ||
            String(act.cartType || "").toUpperCase().includes("PICKUP");
          const typeLabel = isPickup ? "Store Pickup" : "Online Delivery";
          const dotColor = isPickup ? "#2563EB" : "#16A34A";
          const storeName = act.supermarketName || currentSupermarket?.name || "Family Foods Supermarket";

          items.push({
            id: notifId,
            type: "cart",
            badgeClass: "cart",
            badge: "ADDED TO CART",
            title: "Cart Item Added",
            actor: custName,
            message: `${custName} added ${prodName} (Qty: ${act.quantity || 1}) to their ${typeLabel} cart.`,
            timestamp: act.createdAt || new Date().toISOString(),
            read: readSet.has(notifId),
            dotColor,
            storeName,
            isStorePickup: isPickup,
            isDelivery: !isPickup,
          });
        });
      }

      // Sort newest first
      items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      setNotifications(items);
    } catch (err) {
      console.warn("Failed to load notifications:", err.message);
    }
  };

  useEffect(() => {
    const activeStoreId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : null);
    const activeStoreCode = (currentSupermarket?.code || user?.supermarketCode || "").toUpperCase();

    // Clear notifications on store switch so no foreign notifications bleed
    setNotifications([]);
    loadRealNotifications();

    const socket = io(SOCKET_URL, {
      transports: ["polling", "websocket"],
      reconnectionAttempts: 5,
      timeout: 10000,
      query: {
        supermarketId: activeStoreId || "",
        supermarketCode: activeStoreCode || "",
        role: "STORE_ADMIN",
      },
      auth: {
        token: localStorage.getItem("grocerease_auth_token") || "",
        supermarketId: activeStoreId || "",
        supermarketCode: activeStoreCode || "",
        role: "STORE_ADMIN",
      },
    });

    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("leave-tenant", { allTenants: true });
      if (activeStoreId || activeStoreCode) {
        socket.emit("join-tenant", {
          supermarketId: activeStoreId || "",
          supermarketCode: activeStoreCode || "",
          role: "STORE_ADMIN",
        });
      }
    });

    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    // Real-Time Socket Event when Customer Adds to Cart, Places Order, or Payment is Approved
    socket.on("admin:notification", (data) => {
      if (!data) return;

      // Strict tenant isolation guard
      const notifStoreId = data.supermarketId || data.order?.supermarket;
      const notifStoreIdStr = notifStoreId
        ? (typeof notifStoreId === "object" ? String(notifStoreId._id || notifStoreId) : String(notifStoreId))
        : null;
      const notifStoreCode = (data.supermarketCode || data.order?.supermarketCode)
        ? String(data.supermarketCode || data.order?.supermarketCode).toUpperCase()
        : null;

      const matchesId = activeStoreId && notifStoreIdStr && activeStoreId === notifStoreIdStr;
      const matchesCode = activeStoreCode && notifStoreCode && activeStoreCode === notifStoreCode;

      if (!matchesId && !matchesCode) {
        // Foreign store event - reject immediately
        return;
      }

      setNotifications((prev) => {
        const filtered = prev.filter((n) => n.id !== data.id);
        const isCart = data.type === "cart";
        const isPickup =
          String(data.fulfillmentType || data.orderType || "").toUpperCase().includes("PICKUP") ||
          data.isStorePickup;
        const isReview = data.type === "review" || Boolean(data.review);
        const isPending = data.type === "pending";

        const dotColor =
          data.dotColor ||
          (isCart
            ? (isPickup ? "#2563EB" : "#16A34A")
            : isReview
            ? "#F59E0B"
            : isPending
            ? "#D97706"
            : "#16A34A");

        const storeName =
          data.supermarketName ||
          currentSupermarket?.name ||
          "Family Foods Supermarket";

        const newNotif = {
          id: data.id || `notif-${Date.now()}`,
          type: data.type || "approved",
          badgeClass: data.badgeClass || (isCart ? "cart" : isReview ? "review" : isPending ? "pending" : "payment"),
          badge: data.badge || (isCart ? "ADDED TO CART" : isReview ? "⭐ REVIEW" : isPending ? "PRE-BOOKING" : "PAYMENT SUCCESSFUL"),
          title: data.title || (isCart ? "Cart Item Added" : isReview ? "Customer Review Received" : isPending ? "New Pre-Booking" : "Payment Successful"),
          actor: data.actor || data.customerName || "Shopper",
          message: data.message,
          timestamp: data.timestamp || new Date().toISOString(),
          read: false,
          order: data.order,
          dotColor,
          storeName,
          isDelivery: data.isDelivery,
          isStorePickup: isPickup,
        };
        return [newNotif, ...filtered];
      });
    });

    socket.on("new-order", (data) => {
      if (!data || !data.order) return;
      loadRealNotifications();
    });

    socket.on("order:reviewed", (data) => {
      if (!data) return;
      loadRealNotifications();
    });

    socket.on("order:updated", (data) => {
      if (!data) return;
      loadRealNotifications();
    });

    const interval = setInterval(loadRealNotifications, 8000);

    return () => {
      socket.disconnect();
      clearInterval(interval);
    };
  }, [currentSupermarket?._id, currentSupermarket?.code, user?.supermarketCode]);

  const unreadCount = notifications.filter((item) => !item.read).length;

  // Mark all notifications as read
  const handleMarkAllRead = () => {
    try {
      const allIds = notifications.map((n) => n.id);
      localStorage.setItem(notifReadKey, JSON.stringify(allIds));
    } catch (_) {}
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // Clear / dismiss all notifications from dropdown
  const handleClearNotifications = () => {
    try {
      const allIds = notifications.map((n) => n.id);
      const dismissedSet = new Set(JSON.parse(localStorage.getItem(notifDismissedKey) || "[]"));
      allIds.forEach((id) => dismissedSet.add(id));
      localStorage.setItem(notifDismissedKey, JSON.stringify(Array.from(dismissedSet)));
    } catch (_) {}
    setNotifications([]);
  };

  // Click on a notification: mark as read and navigate intelligently
  const handleNotificationClick = (item) => {
    try {
      const readSet = new Set(JSON.parse(localStorage.getItem(notifReadKey) || "[]"));
      readSet.add(item.id);
      localStorage.setItem(notifReadKey, JSON.stringify(Array.from(readSet)));
    } catch (_) {}

    setNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, read: true } : n))
    );
    setNotifDropdownOpen(false);

    if (item.isDelivery || String(item.title || "").includes("Online Delivery")) {
      navigate("/admin/delivery");
    } else if (item.isStorePickup || String(item.title || "").includes("Store Pickup")) {
      navigate("/admin/pickup");
    } else if (item.type === "pending" || item.type === "approved") {
      navigate("/admin/orders");
    } else if (item.type === "cart") {
      navigate("/admin/notifications");
    } else {
      navigate("/admin/orders");
    }
  };

  // Health check for backend
  useEffect(() => {
    const checkHealth = () => {
      API.get("/products")
        .then(() => setBackendOnline(true))
        .catch(() => setBackendOnline(false));
    };

    checkHealth();
    const interval = setInterval(checkHealth, 8000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (
        notifDropdownRef.current &&
        !notifDropdownRef.current.contains(e.target)
      ) {
        setNotifDropdownOpen(false);
      }
      if (
        profileDropdownRef.current &&
        !profileDropdownRef.current.contains(e.target)
      ) {
        setProfileDropdownOpen(false);
      }
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target)
      ) {
        setSearchDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Keyboard shortcut Ctrl+K to focus search and load catalog
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const searchInput = document.getElementById("admin-global-search");
        if (searchInput) {
          searchInput.focus();
          loadSearchCatalog();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <header className="admin-header-bar">
      {/* Compact Global Search Box */}
      <div className="header-left">
        <button
          type="button"
          className="mobile-menu-toggle"
          onClick={onMenuClick}
          aria-label="Toggle navigation"
          title="Toggle Navigation Menu"
        >
          <Menu size={19} />
        </button>

        <div className="mobile-brand-wrap">
          <ShoppingCart size={18} color={isDark ? "#60a5fa" : "#1455D9"} />
          <span className="mobile-brand-title">GrocerEase</span>
        </div>

        {/* Mobile Search Open Trigger Button */}
        <button
          type="button"
          className="header-mobile-search-toggle"
          onClick={() => {
            if (!catalogLoaded) loadSearchCatalog();
            setMobileSearchOpen(true);
            setSearchDropdownOpen(Boolean(searchQuery.trim()));
          }}
          aria-label="Open search"
          title="Search products, orders, customers"
        >
          <Search size={16} />
        </button>

        {/* Full-width Mobile Search Bar (when active) */}
        {mobileSearchOpen && (
          <div className="header-mobile-search-bar">
            <Search size={16} className="search-icon" color={isDark ? "#60a5fa" : "#2563EB"} />
            <input
              ref={mobileSearchInputRef}
              type="text"
              placeholder="Search pages (e.g. Barcodes), products, orders..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim()) {
                  if (!catalogLoaded) loadSearchCatalog();
                  setSearchDropdownOpen(true);
                } else {
                  setSearchDropdownOpen(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSearchSubmit(e);
                if (e.key === "Escape") setMobileSearchOpen(false);
              }}
            />
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSearchDropdownOpen(false);
                }}
              >
                <X size={14} />
              </button>
            )}
            <button
              type="button"
              className="mobile-search-close-btn"
              onClick={() => {
                setMobileSearchOpen(false);
                setSearchDropdownOpen(false);
              }}
            >
              Cancel
            </button>
          </div>
        )}

        {/* Interactive Global Search with Live Dropdown */}
        <div ref={searchContainerRef} className="header-search-container">
          <form onSubmit={handleSearchSubmit} className="header-search-box">
            <Search size={15} className="search-icon" />
            <input
              id="admin-global-search"
              type="text"
              placeholder="Search pages (e.g. Barcodes), products, orders..."
              value={searchQuery}
              onFocus={() => {
                if (!catalogLoaded) loadSearchCatalog();
                if (searchQuery.trim()) setSearchDropdownOpen(true);
              }}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim()) {
                  if (!catalogLoaded) loadSearchCatalog();
                  setSearchDropdownOpen(true);
                } else {
                  setSearchDropdownOpen(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchDropdownOpen(false);
                }
              }}
              aria-label="Global search"
              autoComplete="off"
            />
            {searchQuery ? (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery("");
                  setSearchDropdownOpen(false);
                }}
                title="Clear search"
              >
                <X size={13} />
              </button>
            ) : (
              <div className="kbd-shortcut-pill">Ctrl + K</div>
            )}
          </form>

          {/* Interactive Live Global Search Results Dropdown */}
          {searchDropdownOpen && searchQuery.trim() && (
            <div className="header-search-dropdown">
              <div className="search-dropdown-header">
                <span className="search-dropdown-title">
                  Search Results for "{searchQuery}"
                </span>
                <span className="search-count-badge">
                  {totalResultsCount} found
                </span>
              </div>

              <div className="search-dropdown-body">
                {/* 0. Sidebar Navigation Pages (e.g. Barcodes, Products, Orders, Reports) */}
                {matchingNavPages.length > 0 && (
                  <div className="search-section">
                    <div className="search-section-label">
                      <Compass size={13} color={isDark ? "#60a5fa" : "#1455D9"} />
                      <span>Sidebar Navigation Pages ({matchingNavPages.length})</span>
                    </div>
                    {matchingNavPages.map((nav) => {
                      const NavIcon = nav.icon;
                      return (
                        <div
                          key={nav.path}
                          className="search-result-row nav-page"
                          onClick={() => handleSelectNavPage(nav)}
                          style={{
                            background: isDark ? "rgba(37, 99, 235, 0.14)" : nav.bgColor || "#eff6ff",
                            borderLeft: `3px solid ${isDark ? "#3b82f6" : nav.color || "#2563eb"}`,
                            marginBottom: "2px",
                          }}
                        >
                          <div
                            style={{
                              width: "32px",
                              height: "32px",
                              borderRadius: "8px",
                              background: isDark ? "rgba(37, 99, 235, 0.18)" : "#ffffff",
                              border: `1px solid ${isDark ? "rgba(96, 165, 250, 0.35)" : nav.borderColor || "#bfdbfe"}`,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              color: isDark ? "#60a5fa" : nav.color || "#2563eb",
                              flexShrink: 0,
                            }}
                          >
                            <NavIcon size={17} strokeWidth={2.4} />
                          </div>
                          <div className="search-info">
                            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <strong className="search-name" style={{ color: isDark ? "#eff6ff" : "#0f172a" }}>
                                {nav.label}
                              </strong>
                              <span
                                style={{
                                  fontSize: "9.5px",
                                  fontWeight: 800,
                                  color: isDark ? "#93c5fd" : "#1d4ed8",
                                  background: isDark ? "rgba(37, 99, 235, 0.25)" : "#dbeafe",
                                  padding: "1px 6px",
                                  borderRadius: "4px",
                                  textTransform: "uppercase",
                                  letterSpacing: "0.3px",
                                }}
                              >
                                Sidebar Page
                              </span>
                            </div>
                            <span className="search-meta">
                              {nav.description}
                            </span>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "4px",
                              fontSize: "11px",
                              fontWeight: 700,
                              color: isDark ? "#93c5fd" : "#1d4ed8",
                              background: isDark ? "rgba(37, 99, 235, 0.18)" : "#ffffff",
                              padding: "4px 8px",
                              borderRadius: "6px",
                              border: `1px solid ${isDark ? "rgba(96, 165, 250, 0.35)" : "#bfdbfe"}`,
                              flexShrink: 0,
                            }}
                          >
                            <span>Open</span>
                            <ArrowRight size={12} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 1. Products Section */}
                {matchingProducts.length > 0 && (
                  <div className="search-section">
                    <div className="search-section-label">
                      <Package size={13} color="#2563EB" />
                      <span>Products ({matchingProducts.length})</span>
                    </div>
                    {matchingProducts.map((p) => (
                      <div
                        key={p._id || p.barcode}
                        className="search-result-row product"
                        onClick={() => handleSelectProduct(p)}
                      >
                        <div className="search-thumb">
                          {p.imageUrl && p.imageUrl.trim() ? (
                            <img
                              src={p.imageUrl.trim()}
                              alt={p.name}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                if (e.currentTarget.nextSibling) {
                                  e.currentTarget.nextSibling.style.display = "inline";
                                }
                              }}
                            />
                          ) : null}
                          <span style={{ display: p.imageUrl && p.imageUrl.trim() ? "none" : "inline" }}>
                            🏷️
                          </span>
                        </div>
                        <div className="search-info">
                          <strong className="search-name">{p.name}</strong>
                          <span className="search-meta">
                            {p.category} &bull; ₹{Number(p.price || 0).toFixed(2)} &bull; {p.stock} units
                          </span>
                        </div>
                        {p.barcode && (
                          <span className="search-barcode-pill">
                            {p.barcode}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* 2. Orders Section */}
                {matchingOrders.length > 0 && (
                  <div className="search-section">
                    <div className="search-section-label">
                      <ShoppingCart size={13} color="#D97706" />
                      <span>Orders ({matchingOrders.length})</span>
                    </div>
                    {matchingOrders.map((o) => (
                      <div
                        key={o._id || o.orderNumber}
                        className="search-result-row order"
                        onClick={() => handleSelectOrder(o)}
                      >
                        <div className="search-order-icon">
                          📦
                        </div>
                        <div className="search-info">
                          <strong className="search-name">{o.orderNumber}</strong>
                          <span className="search-meta">
                            {o.customer?.name || "Mobile Shopper"} &bull; ₹{Number(o.totalAmount || 0).toFixed(2)} &bull; {o.paymentMethod}
                          </span>
                        </div>
                        <span className={`search-status-tag ${String(o.paymentStatus).toLowerCase()}`}>
                          {o.paymentStatus}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 3. Customers Section */}
                {matchingCustomers.length > 0 && (
                  <div className="search-section">
                    <div className="search-section-label">
                      <Users size={13} color={isDark ? "#60a5fa" : "#2563eb"} />
                      <span>Customers ({matchingCustomers.length})</span>
                    </div>
                    {matchingCustomers.map((c, idx) => (
                      <div
                        key={c.phone || c.name || idx}
                        className="search-result-row customer"
                        onClick={() => handleSelectCustomer(c)}
                      >
                        <div className="search-avatar-init">
                          {c.name ? c.name[0].toUpperCase() : "C"}
                        </div>
                        <div className="search-info">
                          <strong className="search-name">{c.name}</strong>
                          <span className="search-meta">
                            {c.phone || "No phone"} {c.email ? `• ${c.email}` : ""}
                          </span>
                        </div>
                        <span className="search-badge-pill">
                          {c.ordersCount || 1} orders
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Empty State */}
                {totalResultsCount === 0 && (
                  <div className="search-empty-state">
                    <Search size={22} color="#94A3B8" />
                    <p>No navigation pages, products, orders, or customers found matching "<strong>{searchQuery}</strong>".</p>
                    <div className="search-quick-links">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDropdownOpen(false);
                          setSearchQuery("");
                          navigate("/admin/barcodes");
                        }}
                      >
                        Barcodes Page &rarr;
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDropdownOpen(false);
                          navigate(`/admin/products?search=${encodeURIComponent(searchQuery)}`);
                        }}
                      >
                        All Products &rarr;
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchDropdownOpen(false);
                          navigate(`/admin/orders?search=${encodeURIComponent(searchQuery)}`);
                        }}
                      >
                        All Orders &rarr;
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Dropdown Footer */}
              <div className="search-dropdown-footer">
                <span>Press <strong>Enter</strong> to open &bull; <strong>ESC</strong> to dismiss</span>
                <button
                  type="button"
                  className="search-view-all-btn"
                  onClick={handleSearchSubmit}
                >
                  View All &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Header Right Controls */}
      <div className="header-right">
        {/* Real-time Order & Cart Notifications Dropdown */}
        <div ref={notifDropdownRef} style={{ position: "relative" }}>
          <button
            type="button"
            className={`header-icon-btn ${notifDropdownOpen ? "active" : ""}`}
            onClick={() => setNotifDropdownOpen((prev) => !prev)}
            aria-label="Notifications"
            title={
              unreadCount > 0
                ? `${unreadCount} unread customer notifications`
                : "Customer Notifications"
            }
          >
            <Bell size={16} />
            {unreadCount > 0 && (
              <span className="notification-badge-count">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {/* Exact Notification Modal Panel Matching Reference Image */}
          {notifDropdownOpen && (
            <div className="notif-modal-panel">
              <div className="notif-modal-header">
                <div className="notif-modal-header-left">
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <h3 className="notif-modal-title">Notifications</h3>
                    {unreadCount > 0 && (
                      <span className="notif-header-unread-badge">
                        {unreadCount} New
                      </span>
                    )}
                  </div>
                  <span className="notif-modal-subtitle">
                    Store Orders & Real-time Shopper Activity
                  </span>
                </div>
                <div className="notif-modal-header-actions">
                  <button
                    type="button"
                    className="notif-mark-read-btn"
                    onClick={handleMarkAllRead}
                    title="Mark all notifications as read"
                  >
                    <Check size={13} strokeWidth={2.4} />
                    <span>Mark All Read</span>
                  </button>
                  <button
                    type="button"
                    className="notif-clear-btn"
                    onClick={handleClearNotifications}
                    title="Clear all notifications"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="notif-modal-list">
                {notifications.length === 0 ? (
                  <div className="notif-modal-empty">
                    <Bell size={28} color="#94A3B8" />
                    <p>No new customer activity or payment notifications.</p>
                  </div>
                ) : (
                  notifications.map((item) => (
                    <div
                      key={item.id}
                      className={`notif-card-row ${item.read ? "read" : "unread"}`}
                      onClick={() => handleNotificationClick(item)}
                    >
                      {/* Left Indicator Dot: vibrant for unread, muted for read */}
                      <span
                        className="notif-status-dot"
                        style={{
                          backgroundColor: item.read
                            ? isDark ? "#334155" : "#cbd5e1"
                            : item.dotColor === "#16A34A" || !item.dotColor
                            ? isDark ? "#60a5fa" : "#2563eb"
                            : item.dotColor,
                        }}
                      />

                      {/* Content block */}
                      <div className="notif-content-block">
                        <div className="notif-title-row">
                          <h4 className="notif-card-title">{item.title}</h4>
                          <div className="notif-badges-group">
                            {!item.read && (
                              <span className="notif-unread-pill">NEW</span>
                            )}
                            <span className={`notif-card-badge ${item.badgeClass || item.type || ""}`}>
                              {item.badge}
                            </span>
                          </div>
                        </div>

                        <p className="notif-card-desc">{item.message}</p>

                        <div className="notif-meta-footer-row">
                          <span className="notif-store-tag">
                            🏪 {item.storeName || currentSupermarket?.name || "Family Foods Supermarket"}
                          </span>
                          <span className="notif-time-tag">
                            {item.read && <span className="notif-read-state-tag">Read &bull; </span>}
                            {formatNotifTimeShort(item.timestamp)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="notif-modal-footer">
                <Link
                  to="/admin/notifications"
                  onClick={() => setNotifDropdownOpen(false)}
                  className="notif-modal-footer-link"
                >
                  Open Full Notification Center & Actions →
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Compact Admin Profile: Pooja V / Store Admin */}
        <div
          ref={profileDropdownRef}
          className="user-profile-widget"
          onClick={() => setProfileDropdownOpen((prev) => !prev)}
        >
          <div className="avatar-wrapper">
            <img
              src="https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=100&auto=format&fit=crop&q=80"
              alt={user?.name || "Admin"}
              className="user-avatar"
            />
            <span className="avatar-online-dot" />
          </div>
          <div className="user-meta">
            <span className="user-name">{headerAdminName}</span>
            <span className="user-role">
              {isSuperAdmin
                ? "Super Admin"
                : user?.role === "STORE_MANAGER"
                ? "Branch Manager"
                : user?.role === "BRANCH_USER"
                ? (user?.branchName ? `Branch: ${user.branchName}` : "Branch User")
                : "Store Admin"}
            </span>
          </div>
          <ChevronDown size={13} className="user-chevron" />

          {/* Profile Dropdown */}
          {profileDropdownOpen && (
            <div
              className="profile-dropdown-menu"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="profile-dropdown-header">
                <strong>{headerAdminName}</strong>
                <span>{user?.username ? `@${user.username}` : `${String(currentSupermarket?.code || "store").toLowerCase()}@grocerease.store`}</span>
              </div>
              <hr className="profile-dropdown-divider" />
              <div className="profile-theme-section">
                <span className="profile-theme-label">Theme Mode</span>
                <div className="profile-theme-pill-group" role="group" aria-label="Store Admin Theme Mode">
                  <button
                    type="button"
                    className={`profile-theme-pill-btn ${storeAdminTheme === "light" ? "active" : ""}`}
                    onClick={() => setStoreAdminTheme("light")}
                  >
                    <Sun size={13} />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    className={`profile-theme-pill-btn ${storeAdminTheme === "dark" ? "active" : ""}`}
                    onClick={() => setStoreAdminTheme("dark")}
                  >
                    <Moon size={13} />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
              <hr className="profile-dropdown-divider" />
              {isSuperAdmin && (
                <Link
                  to="/super-admin"
                  className="profile-dropdown-item"
                  onClick={() => setProfileDropdownOpen(false)}
                >
                  <Shield size={14} color="#2563eb" />
                  <span style={{ fontWeight: 700 }}>Super Admin Console</span>
                </Link>
              )}
              <Link
                to="/admin/settings"
                className="profile-dropdown-item"
                onClick={() => setProfileDropdownOpen(false)}
              >
                <User size={14} color="#60a5fa" />
                <span>My Profile</span>
              </Link>
              <Link
                to="/admin/chat"
                className="profile-dropdown-item"
                onClick={() => setProfileDropdownOpen(false)}
              >
                <MessageSquare size={14} color="#60a5fa" />
                <span>Super Admin Chat</span>
              </Link>
              <Link
                to="/customer"
                className="profile-dropdown-item"
                onClick={() => setProfileDropdownOpen(false)}
              >
                <ExternalLink size={14} color="#93c5fd" />
                <span>Customer Self-Checkout</span>
              </Link>
              <hr className="profile-dropdown-divider" />
              <button
                type="button"
                className="profile-dropdown-item profile-dropdown-logout-btn"
                style={{ color: "#ffffff", background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)", border: "1.5px solid #f87171", width: "100%", cursor: "pointer" }}
                onClick={logout}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
