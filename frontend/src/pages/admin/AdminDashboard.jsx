import React, { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  TrendingUp,
  ShoppingCart,
  ShoppingBag,
  Boxes,
  Users,
  Package,
  Zap,
  AlertTriangle,
  BarChart2,
  ArrowRight,
  ChevronRight,
  Tag,
  Printer,
  X,
  Calendar,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import {
  getPersistentProducts,
  updatePersistentStock,
  mergeApiWithStorage,
} from "../../utils/realtimeStorage";
import { printSupermarketReceipt } from "../../utils/receiptGenerator";
import "./AdminDashboard.css";

let heroBannerImg = "/dashboard-hero-fresh-cart.jpg";
try {
  heroBannerImg = new URL("../../assets/dashboard-hero-fresh-cart.jpg", import.meta.url).href;
} catch (_) {
  heroBannerImg = "/dashboard-hero-fresh-cart.jpg";
}

let blueShoppingBagImg = "/blue-shopping-bag-3d.jpg";
try {
  blueShoppingBagImg = new URL("../../assets/blue-shopping-bag-3d.jpg", import.meta.url).href;
} catch (_) {
  blueShoppingBagImg = "/blue-shopping-bag-3d.jpg";
}

// Universal phone formatter: guarantees standard '+91 XXXXXXXXXX' without duplicated '+91 +91'
const formatPhone = (phone) => {
  if (!phone) return "";
  const cleaned = String(phone).trim();
  const digits = cleaned.replace(/\D/g, "");
  if (digits.length >= 10) {
    return `+91 ${digits.slice(-10)}`;
  }
  return digits ? `+91 ${digits}` : cleaned;
};

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user, currentSupermarket } = useAuth();
  const { storeAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";
  const adminDisplayName = useMemo(() => {
    if (user?.role === "SUPER_ADMIN") return "Super Admin";
    if (currentSupermarket?.code === "SM-7087") {
      return (user?.role === "STORE_ADMIN" && user?.supermarketCode === "SM-7087" && user?.name)
        ? user.name
        : (currentSupermarket?.adminName || "Akshaya Admin");
    }
    if (currentSupermarket?.code === "STR-002") {
      return (user?.role === "STORE_ADMIN" && user?.supermarketCode === "STR-002" && user?.name)
        ? user.name
        : (currentSupermarket?.adminName || "Rohan Gupta");
    }
    if (currentSupermarket?.code === "STR-001") {
      return (user?.role === "STORE_ADMIN" && user?.supermarketCode === "STR-001" && user?.name)
        ? user.name
        : (currentSupermarket?.adminName || "Pooja V");
    }
    return (user?.role === "STORE_ADMIN" && user?.name) || currentSupermarket?.adminName || currentSupermarket?.ownerName || "Store Admin";
  }, [user, currentSupermarket]);

  const storeName = currentSupermarket?.name || user?.supermarketName || "GrocerEase Supermarket";
  const storeCode = currentSupermarket?.code || user?.supermarketCode || "STR-001";
  const storeLogo = currentSupermarket?.logoUrl;
  const storeCity = currentSupermarket?.city || "Bangalore";
  const storeTagline = currentSupermarket?.tagline || "Autonomous Smart Retail & High-Speed Clearance";

  // 1. Live State from Database & Local Realtime Storage
  const [products, setProducts] = useState(getPersistentProducts);
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({
    totalSales: 0,
    totalOrders: 0,
    activeCustomers: 0,
    catalogProducts: 0,
    lowStockCount: 0,
  });

  // Selected period for Sales Analytics spline chart (7D, 1M, 3M, 6M, 1Y)
  const [chartPeriod, setChartPeriod] = useState("7D");

  // Selected order for itemized view modal
  const [selectedOrder, setSelectedOrder] = useState(null);

  // Restock feedback
  const [restockedApple, setRestockedApple] = useState(false);

  // Real-time purchase channels availability state
  const [availability, setAvailability] = useState(() => ({
    onlineDeliveryAvailable: currentSupermarket?.onlineDeliveryAvailable === true,
    selfPickupAvailable: currentSupermarket?.selfPickupAvailable === true,
    onlineAvailable: currentSupermarket?.onlineDeliveryAvailable === true || currentSupermarket?.selfPickupAvailable === true || currentSupermarket?.onlineAvailable === true,
    offlineAvailable: currentSupermarket?.selfPickupAvailable === true || currentSupermarket?.offlineAvailable === true,
  }));

  // Fetch live products, orders, and stats from MongoDB
  const fetchDashboardData = async () => {
    try {
      const [prodRes, statsRes, ordRes] = await Promise.allSettled([
        API.get("/products"),
        API.get("/orders/stats"),
        API.get("/orders"),
      ]);

      // 1. Products
      let loadedProducts = getPersistentProducts();
      if (
        prodRes.status === "fulfilled" &&
        prodRes.value.data?.success &&
        Array.isArray(prodRes.value.data.products)
      ) {
        loadedProducts = mergeApiWithStorage(prodRes.value.data.products);
        setProducts(loadedProducts);
      } else {
        setProducts(loadedProducts);
      }

      // 2. Orders
      let loadedOrders = [];
      if (
        ordRes.status === "fulfilled" &&
        ordRes.value.data?.success &&
        Array.isArray(ordRes.value.data.orders)
      ) {
        const currentTenantId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : (typeof user?.supermarket === "string" ? user.supermarket : null));
        const currentTenantCode = (currentSupermarket?.code || user?.supermarketCode || "").toUpperCase();

        loadedOrders = ordRes.value.data.orders.filter((order) => {
          const orderNum = String(order.orderNumber || "").toUpperCase();
          const custName = String(order.customer?.name || "").toLowerCase().trim();
          const total = Number(order.totalAmount || 0);
          const isNotDummy = !(
            ["ORD-948102-1001", "ORD-772109-2001", "ORD-289409", "ORD-289410"].includes(orderNum) ||
            ["kavitha r", "vikram mehta", "arun kumar", "priya sharma", "neha patel", "rahul verma"].includes(custName) ||
            total === 510 ||
            total === 9450
          );
          if (!isNotDummy) return false;

          // Strict tenant isolation guard for Store Admin
          if (user?.role !== "SUPER_ADMIN") {
            const oId = order.supermarket ? (typeof order.supermarket === "object" ? String(order.supermarket._id || order.supermarket) : String(order.supermarket)) : null;
            const oCode = order.supermarketCode ? String(order.supermarketCode).toUpperCase() : null;
            const matchesId = currentTenantId && oId && currentTenantId === oId;
            const matchesCode = currentTenantCode && oCode && currentTenantCode === oCode;
            return matchesId || matchesCode;
          }
          return true;
        });
        setOrders(loadedOrders);
      }

      // 3. Computed Metrics
      const completed = loadedOrders.filter(
        (o) => o.paymentStatus === "Completed" || o.orderStatus === "Completed" || o.paymentStatus === "Approved"
      );
      const computedSales = completed.reduce(
        (acc, o) => acc + Number(o.totalAmount || 0),
        0
      );

      const customerKeys = loadedOrders
        .map(
          (o) =>
            o.customer?.phone ||
            o.customer?.name ||
            o.user?._id ||
            o.user?.email ||
            o.shippingAddress?.fullName ||
            o.customerName
        )
        .filter(Boolean);

      setStats({
        totalSales: computedSales,
        totalOrders: loadedOrders.length,
        activeCustomers: loadedOrders.length > 0 ? new Set(customerKeys).size : 0,
        catalogProducts: loadedProducts.length,
        lowStockCount: loadedProducts.filter(p => Number(p.stock || p.quantity || 0) < 10).length,
      });
    } catch (err) {
      console.warn("Dashboard sync notice:", err.message);
    }
  };

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);

    let socket;
    try {
      socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
      const currentTenantId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : (typeof user?.supermarket === "string" ? user.supermarket : null));
      const currentTenantCode = currentSupermarket?.code || user?.supermarketCode;

      socket.emit("join-tenant", {
        supermarketId: currentTenantId,
        supermarketCode: currentTenantCode,
        role: user?.role,
      });

      const refresh = () => fetchDashboardData();
      socket.on("product:created", refresh);
      socket.on("product:updated", refresh);
      socket.on("product:deleted", (data) => {
        if (data?.id) {
          setProducts((prev) => prev.filter((p) => p._id !== data.id && p.barcode !== data.barcode));
        }
        refresh();
      });
      socket.on("order:created", refresh);
      socket.on("order:updated", refresh);
      socket.on("order:deleted", (data) => {
        if (data?.id) {
          setOrders((prev) => prev.filter((o) => o._id !== data.id && o.orderNumber !== data.orderNumber));
        }
        refresh();
      });
      socket.on("new-order", refresh);
      socket.on("order-status-update", refresh);
      socket.on("admin:notification", refresh);
      socket.on("platform:stats_updated", refresh);
      socket.on("supermarket:updated", (data) => {
        if (data?.supermarket) {
          const s = data.supermarket;
          const currentTenantId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : (typeof user?.supermarket === "string" ? user.supermarket : null));
          const currentTenantCode = (currentSupermarket?.code || user?.supermarketCode || "").toUpperCase();
          if ((s._id && String(s._id) === currentTenantId) || (s.code && String(s.code).toUpperCase() === currentTenantCode)) {
            const isDel = s.onlineDeliveryAvailable === true;
            const isPick = s.selfPickupAvailable === true;
            setAvailability({
              onlineDeliveryAvailable: isDel,
              selfPickupAvailable: isPick,
              onlineAvailable: isDel || isPick || s.onlineAvailable === true,
              offlineAvailable: isPick || s.offlineAvailable === true,
              onlineStatus: isDel ? "Available" : "Not Available",
              offlineStatus: isPick ? "Available" : "Not Available",
              isConfigured: true,
            });
          }
        }
        refresh();
      });
      socket.on("supermarket:availability_updated", (data) => {
        const currentTenantId = currentSupermarket?._id ? String(currentSupermarket._id) : (user?.supermarket?._id ? String(user.supermarket._id) : (typeof user?.supermarket === "string" ? user.supermarket : null));
        const currentTenantCode = (currentSupermarket?.code || user?.supermarketCode || "").toUpperCase();
        if (
          (data?.supermarketId && String(data.supermarketId) === currentTenantId) ||
          (data?.supermarketCode && String(data.supermarketCode).toUpperCase() === currentTenantCode)
        ) {
          const isDel = data.onlineDeliveryAvailable === true;
          const isPick = data.selfPickupAvailable === true;
          setAvailability({
            onlineDeliveryAvailable: isDel,
            selfPickupAvailable: isPick,
            onlineAvailable: isDel || isPick || data.onlineAvailable === true,
            offlineAvailable: isPick || data.offlineAvailable === true,
            onlineStatus: isDel ? "Available" : "Not Available",
            offlineStatus: isPick ? "Available" : "Not Available",
            isConfigured: true,
          });
        }
      });
    } catch (_) {}

    return () => {
      clearInterval(interval);
      if (socket) socket.disconnect();
    };
  }, [currentSupermarket?._id, currentSupermarket?.code, user?.role, user?.supermarket]);

  // Real-time Low Stock items from live database products
  const lowStockItems = useMemo(() => {
    if (!Array.isArray(products) || products.length === 0) return [];
    return products
      .filter((p) => {
        const qty = Number(p.stock !== undefined ? p.stock : (p.quantity !== undefined ? p.quantity : 0));
        return qty <= 10;
      })
      .slice(0, 3);
  }, [products]);

  const handleRestockApples = async () => {
    setRestockedApple(true);
    updatePersistentStock("Apples", 50);
    setTimeout(() => setRestockedApple(false), 2400);
  };

  // Spline chart dataset for Sales Analytics (Dynamic & 100% Real-Time from Database)
  const splineChartData = useMemo(() => {
    const formatAxisNumber = (n) => {
      if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
      if (n >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, "") + "K";
      return Math.round(n).toString();
    };

    const now = new Date();
    const buckets = [];

    if (chartPeriod === "7D") {
      // 7 Daily Buckets (past 6 days + today)
      for (let i = 6; i >= 0; i--) {
        const dStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 0, 0, 0, 0);
        const dEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 23, 59, 59, 999);
        const label = i === 0
          ? "Today"
          : dStart.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
        buckets.push({
          startTime: dStart.getTime(),
          endTime: dEnd.getTime(),
          label,
          amount: 0,
        });
      }
    } else if (chartPeriod === "1M") {
      // 6 Checkpoints across past 30 days (5 days intervals)
      for (let i = 5; i >= 0; i--) {
        const dEnd = new Date(now.getTime() - i * 6 * 24 * 60 * 60 * 1000);
        const dStart = new Date(dEnd.getTime() - 6 * 24 * 60 * 60 * 1000);
        const label = i === 0
          ? "Today"
          : dEnd.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
        buckets.push({
          startTime: dStart.getTime(),
          endTime: dEnd.getTime(),
          label,
          amount: 0,
        });
      }
    } else if (chartPeriod === "3M") {
      // 6 Checkpoints across past 90 days (18 days intervals)
      for (let i = 5; i >= 0; i--) {
        const dEnd = new Date(now.getTime() - i * 18 * 24 * 60 * 60 * 1000);
        const dStart = new Date(dEnd.getTime() - 18 * 24 * 60 * 60 * 1000);
        const label = i === 0
          ? "Today"
          : dEnd.toLocaleDateString("en-IN", { month: "short", day: "numeric" });
        buckets.push({
          startTime: dStart.getTime(),
          endTime: dEnd.getTime(),
          label,
          amount: 0,
        });
      }
    } else if (chartPeriod === "6M") {
      // 6 Monthly Buckets (past 5 months + current month)
      for (let i = 5; i >= 0; i--) {
        const dStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
        const dEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        const label = dStart.toLocaleDateString("en-IN", { month: "short" });
        buckets.push({
          startTime: dStart.getTime(),
          endTime: i === 0 ? now.getTime() : dEnd.getTime(),
          label,
          amount: 0,
        });
      }
    } else if (chartPeriod === "1Y") {
      // 12 Monthly Buckets (past 11 months + current month)
      for (let i = 11; i >= 0; i--) {
        const dStart = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
        const dEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
        const label = dStart.toLocaleDateString("en-IN", { month: "short" });
        buckets.push({
          startTime: dStart.getTime(),
          endTime: i === 0 ? now.getTime() : dEnd.getTime(),
          label,
          amount: 0,
        });
      }
    }

    // Filter real orders from database belonging to tenant
    const validOrders = (orders || []).filter((o) => {
      const p = String(o.paymentStatus || "").toLowerCase();
      const s = String(o.orderStatus || "").toLowerCase();
      return (
        p === "completed" ||
        p === "approved" ||
        p === "paid" ||
        p === "success" ||
        s === "completed" ||
        s === "delivered" ||
        s === "collected"
      );
    });

    const targetOrders = validOrders.length > 0
      ? validOrders
      : (orders || []).filter((o) => Number(o.totalAmount || o.totalPrice || 0) > 0);

    // Sum matching orders into their respective chronological bucket
    targetOrders.forEach((ord) => {
      const ordDate = ord.createdAt
        ? new Date(ord.createdAt)
        : (ord.date ? new Date(ord.date) : null);
      if (!ordDate || isNaN(ordDate.getTime())) return;
      const time = ordDate.getTime();
      const amt = Number(ord.totalAmount || ord.totalPrice || ord.amount || 0);
      if (amt <= 0) return;

      for (let idx = 0; idx < buckets.length; idx++) {
        const b = buckets[idx];
        const isLast = idx === buckets.length - 1;
        if (time >= b.startTime && (isLast ? true : time <= b.endTime)) {
          b.amount += amt;
          break;
        }
      }
    });

    const periodTotal = buckets.reduce((acc, b) => acc + b.amount, 0);
    const highestBucket = Math.max(...buckets.map((b) => b.amount), 0);

    // Determine adaptive scale max
    let scaleMax = 1000;
    if (highestBucket > 0) {
      if (highestBucket <= 200) scaleMax = 200;
      else if (highestBucket <= 500) scaleMax = 500;
      else if (highestBucket <= 1000) scaleMax = 1000;
      else if (highestBucket <= 2000) scaleMax = 2000;
      else if (highestBucket <= 5000) scaleMax = 5000;
      else if (highestBucket <= 10000) scaleMax = 10000;
      else if (highestBucket <= 25000) scaleMax = 25000;
      else if (highestBucket <= 50000) scaleMax = 50000;
      else if (highestBucket <= 100000) scaleMax = 100000;
      else scaleMax = Math.ceil(highestBucket / 50000) * 50000;
    }

    const yLabels = [
      formatAxisNumber(scaleMax),
      formatAxisNumber(scaleMax * 0.75),
      formatAxisNumber(scaleMax * 0.5),
      formatAxisNumber(scaleMax * 0.25),
      "0",
    ];

    const startX = 45;
    const endX = 445;
    const stepX = buckets.length > 1 ? (endX - startX) / (buckets.length - 1) : 0;

    const points = buckets.map((b, idx) => {
      const x = Math.round(startX + idx * stepX);
      const ratio = scaleMax > 0 ? Math.min(1, Math.max(0, b.amount / scaleMax)) : 0;
      const y = Math.round(155 - ratio * 120);
      return {
        x,
        y,
        amount: b.amount,
        label: b.label,
      };
    });

    // Spline curve smoothing
    let pathD = "";
    if (points.length <= 1) {
      pathD = points.length === 1 ? `M ${points[0].x} ${points[0].y}` : "M 45 155 L 445 155";
    } else {
      pathD = `M ${points[0].x} ${points[0].y}`;
      for (let i = 0; i < points.length - 1; i++) {
        const pCurrent = points[i];
        const pNext = points[i + 1];
        const dx = pNext.x - pCurrent.x;
        const cp1x = pCurrent.x + dx / 2.5;
        const cp1y = pCurrent.y;
        const cp2x = pNext.x - dx / 2.5;
        const cp2y = pNext.y;
        pathD += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${pNext.x.toFixed(1)} ${pNext.y.toFixed(1)}`;
      }
    }

    const areaD = points.length > 0
      ? `${pathD} L ${points[points.length - 1].x} 155 L ${points[0].x} 155 Z`
      : "";

    return {
      peakValue: "₹" + Number(periodTotal).toLocaleString("en-IN"),
      labels: buckets.map((b) => b.label),
      points,
      pathD,
      areaD,
      yLabels,
      scaleMax,
    };
  }, [orders, chartPeriod, stats.totalSales]);

  // 100% Real-Time Orders from Database with Customer Name, Mobile Number & Address
  const displayOrders = useMemo(() => {
    if (Array.isArray(orders) && orders.length > 0) {
      return orders.slice(0, 10).map((ord, idx) => {
        const orderNum = ord.orderNumber || (ord._id ? String(ord._id).slice(-4).toUpperCase() : String(1001 + idx));
        const items = ord.orderItems || ord.items || [];
        const count = items.reduce((sum, it) => sum + (it.quantity || 1), 0);
        const name = (ord.customer?.name || ord.user?.name || ord.shippingAddress?.fullName || ord.customerName || "Customer").trim();
        const phone = formatPhone(ord.customer?.phone || ord.user?.phone || ord.shippingAddress?.phone || ord.customerPhone || "");
        const email = (ord.customer?.email || ord.user?.email || "").trim();
        const address = (ord.customer?.address || ord.shippingAddress?.address || "").trim();
        const dateObj = ord.createdAt ? new Date(ord.createdAt) : null;
        const dateDay = dateObj
          ? dateObj.toLocaleDateString("en-IN", { month: "short", day: "numeric", year: "numeric" })
          : "Recent";
        const dateTime = dateObj
          ? dateObj.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })
          : "";
        const dateStr = dateObj
          ? `${dateDay} • ${dateTime}`
          : "Recent";
        return {
          orderId: String(orderNum).replace(/^#/, ""),
          customerName: name,
          customerPhone: phone,
          customerEmail: email,
          customerAddress: address,
          itemsCount: `${count} item${count !== 1 ? "s" : ""}`,
          amount: Number(ord.totalAmount || ord.totalPrice || 0),
          payment: ord.paymentMethod === "Cash" ? "Cash" : (ord.paymentMethod || "UPI"),
          status: ord.paymentStatus || ord.orderStatus || ord.status || "Completed",
          purchaseMode: ord.purchaseMode || (ord.fulfillmentChoice === "IN_STORE" || ord.orderType === "IN_STORE" ? "OFFLINE" : "ONLINE"),
          date: dateStr,
          dateDay,
          dateTime,
          items: items,
          rawOrder: ord,
        };
      });
    }
    return [];
  }, [orders]);

  // Distinct Registered Customers derived live from real-time customer checkouts & activities
  const registeredCustomers = useMemo(() => {
    if (!Array.isArray(orders) || orders.length === 0) return [];
    const map = new Map();
    orders.forEach((ord) => {
      const name = (ord.customer?.name || ord.user?.name || ord.customerName || "").trim();
      const phone = formatPhone(ord.customer?.phone || ord.user?.phone || "");
      const address = (ord.customer?.address || "").trim();
      const key = phone || name.toLowerCase();
      if (!key) return;

      if (!map.has(key)) {
        map.set(key, {
          name: name || "Registered Shopper",
          phone: phone,
          address: address,
          totalOrders: 1,
          totalSpent: Number(ord.totalAmount || 0),
          lastOrderDate: ord.createdAt ? new Date(ord.createdAt) : new Date(),
          orderNumber: ord.orderNumber || ord._id,
        });
      } else {
        const existing = map.get(key);
        existing.totalOrders += 1;
        existing.totalSpent += Number(ord.totalAmount || 0);
        if (address && !existing.address) existing.address = address;
        if (name && existing.name === "Registered Shopper") existing.name = name;
      }
    });
    return Array.from(map.values()).slice(0, 6);
  }, [orders]);

  return (
    <div className="db-dashboard-container">
      {/* ========================================================================= */}
      {/* 1. HERO BANNER - Exact Recreation with Produce Thumbnail, Welcome Card, Center Script & Cart */}
      {/* ========================================================================= */}
      <section className="db-hero-banner">
        {/* Left Group: Sibling Cards (Matching 88px Parallel Heights) */}
        <div className="db-hero-left">
          <div className="db-storefront-3d-wrap">
            <img
              src={storeLogo || "/dashboard-hero-fresh-cart.jpg"}
              alt={storeName}
              className="db-storefront-3d-img"
              onError={(e) => { e.currentTarget.src = "/dashboard-hero-fresh-cart.jpg"; }}
            />
          </div>

          <div className="db-hero-welcome-card">
            <div className="db-hero-badge-row">
              <span className="db-hero-store-code-badge">
                {storeCode}
              </span>
              <span className="db-hero-city-text">
                &bull; {storeCity}
              </span>
            </div>

            <div className="db-hero-titles-wrap">
              <h1 className="db-hero-title">
                Welcome Back, <span className="db-hero-title-blue">{adminDisplayName}!</span>{" "}
                <span role="img" aria-label="wave">👋</span>
              </h1>
              <p className="db-hero-subtitle">
                {storeName} &bull; {storeTagline || "Autonomous Smart Retail & High-Speed Checkout"}
              </p>
            </div>

            <div className="db-hero-meta-row">
              <div className="db-date-pill">
                <Calendar size={12} color="#2563EB" />
                <span>
                  {new Date().toLocaleDateString("en-US", {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                </span>
              </div>
              <button
                type="button"
                className="db-hero-insights-btn"
                onClick={() => {
                  const el = document.getElementById("sales-analytics-section");
                  if (el) el.scrollIntoView({ behavior: "smooth" });
                }}
              >
                <span>View Insights</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </div>
        </div>

        {/* Center: Script Branding (Exact match to Reference Image) */}
        <div className="db-hero-center-branding">
          <span className="db-hero-script-title">{storeName}</span>
          <span className="db-hero-slogan">AUTONOMOUS SMART RETAIL &amp; HIGH-SPEED CHECKOUT</span>
          <div className="db-hero-orange-bar" />
        </div>

        {/* Right: Full-Bleed Panoramic Background Produce Cart (Confined to right side only, no overlap with center) */}
        <div className="db-hero-panoramic-bg" style={{ backgroundImage: "url('/dashboard-hero-fresh-cart.jpg')" }} />
      </section>

      <section className="db-kpi-grid">
        {/* Card 1: Total Sales (Blue) */}
        <div className="db-kpi-card blue-theme">
          <div className="db-kpi-left-group">
            <div className="db-kpi-halo blue">
              <div className="db-kpi-icon-pill blue">
                <ShoppingCart size={18} color="#FFFFFF" strokeWidth={2.4} />
              </div>
            </div>
            <div className="db-kpi-info">
              <span className="db-kpi-title">Total Sales</span>
              <h2 className="db-kpi-value">₹{Number(stats.totalSales).toLocaleString("en-IN")}</h2>
              <span className={`db-kpi-trend ${stats.totalSales > 0 ? "green" : "neutral"}`}>
                {stats.totalSales > 0 ? "↑ Real-time updated" : "Real-time POS synced"}
              </span>
            </div>
          </div>
          <div className="db-kpi-stepped-bars">
            <div className="db-bar blue active" style={{ height: "35%" }} />
            <div className={`db-bar blue ${stats.totalSales > 0 ? "active" : ""}`} style={{ height: "50%" }} />
            <div className={`db-bar blue ${stats.totalSales > 1000 ? "active" : ""}`} style={{ height: "68%" }} />
            <div className={`db-bar blue ${stats.totalSales > 5000 ? "active" : ""}`} style={{ height: "84%" }} />
            <div className={`db-bar blue ${stats.totalSales > 10000 ? "active" : ""}`} style={{ height: "100%" }} />
          </div>
        </div>

        {/* Card 2: Total Orders (Rose) */}
        <div className="db-kpi-card rose-theme">
          <div className="db-kpi-left-group">
            <div className="db-kpi-halo rose">
              <div className="db-kpi-icon-pill rose">
                <ShoppingBag size={18} color="#FFFFFF" strokeWidth={2.4} />
              </div>
            </div>
            <div className="db-kpi-info">
              <span className="db-kpi-title">Total Orders</span>
              <h2 className="db-kpi-value">{stats.totalOrders}</h2>
              <span className={`db-kpi-trend ${stats.totalOrders > 0 ? "green" : "neutral"}`}>
                {stats.totalOrders > 0 ? `↑ ${stats.totalOrders} order${stats.totalOrders > 1 ? "s" : ""} placed` : "Awaiting checkouts"}
              </span>
            </div>
          </div>
          <div className="db-kpi-stepped-bars">
            <div className="db-bar rose active" style={{ height: "35%" }} />
            <div className={`db-bar rose ${stats.totalOrders > 0 ? "active" : ""}`} style={{ height: "50%" }} />
            <div className={`db-bar rose ${stats.totalOrders > 2 ? "active" : ""}`} style={{ height: "68%" }} />
            <div className={`db-bar rose ${stats.totalOrders > 5 ? "active" : ""}`} style={{ height: "84%" }} />
            <div className={`db-bar rose ${stats.totalOrders > 10 ? "active" : ""}`} style={{ height: "100%" }} />
          </div>
        </div>

        {/* Card 3: Customers (Green) */}
        <div className="db-kpi-card green-theme">
          <div className="db-kpi-left-group">
            <div className="db-kpi-halo green">
              <div className="db-kpi-icon-pill green">
                <Users size={18} color="#FFFFFF" strokeWidth={2.4} />
              </div>
            </div>
            <div className="db-kpi-info">
              <span className="db-kpi-title">Customers</span>
              <h2 className="db-kpi-value">{stats.activeCustomers}</h2>
              <span className={`db-kpi-trend ${stats.activeCustomers > 0 ? "green" : "neutral"}`}>
                {stats.activeCustomers > 0 ? `↑ ${stats.activeCustomers} registered` : "Live shopper sync"}
              </span>
            </div>
          </div>
          <div className="db-kpi-stepped-bars">
            <div className="db-bar green active" style={{ height: "35%" }} />
            <div className={`db-bar green ${stats.activeCustomers > 0 ? "active" : ""}`} style={{ height: "50%" }} />
            <div className={`db-bar green ${stats.activeCustomers > 2 ? "active" : ""}`} style={{ height: "68%" }} />
            <div className={`db-bar green ${stats.activeCustomers > 5 ? "active" : ""}`} style={{ height: "84%" }} />
            <div className={`db-bar green ${stats.activeCustomers > 10 ? "active" : ""}`} style={{ height: "100%" }} />
          </div>
        </div>

        {/* Card 4: Active Products (Purple) */}
        <div className="db-kpi-card purple-theme">
          <div className="db-kpi-left-group">
            <div className="db-kpi-halo purple">
              <div className="db-kpi-icon-pill purple">
                <Package size={18} color="#FFFFFF" strokeWidth={2.4} />
              </div>
            </div>
            <div className="db-kpi-info">
              <span className="db-kpi-title">Active Products</span>
              <h2 className="db-kpi-value">{stats.catalogProducts}</h2>
              <span className={`db-kpi-trend ${stats.catalogProducts > 0 ? "green" : "neutral"}`}>
                {stats.catalogProducts > 0 ? "↑ Active live catalog" : "No products added"}
              </span>
            </div>
          </div>
          <div className="db-kpi-stepped-bars">
            <div className="db-bar purple" style={{ height: "35%" }} />
            <div className="db-bar purple" style={{ height: "50%" }} />
            <div className="db-bar purple" style={{ height: "68%" }} />
            <div className="db-bar purple" style={{ height: "84%" }} />
            <div className="db-bar purple active" style={{ height: "100%" }} />
          </div>
        </div>
      </section>

      <div className="db-main-grid">
        <div className="db-col-left">
          <div className="db-card" id="sales-analytics-section">
            <div className="db-card-header">
              <div className="db-card-title-group">
                <div className="db-card-icon-pill blue">
                  <TrendingUp size={19} color="#2563EB" strokeWidth={2.4} />
                </div>
                <div>
                  <h3 className="db-card-title">Sales Analytics</h3>
                  <p className="db-card-subtitle">Your business performance at a glance</p>
                </div>
              </div>
              <div
                className="db-period-pills"
                style={{
                  display: "flex",
                  background: isDark ? "rgba(15, 39, 86, 0.85)" : "#f1f5f9",
                  padding: "3px",
                  borderRadius: "8px",
                  gap: "3px",
                  border: isDark ? "1px solid rgba(59, 130, 246, 0.22)" : "1px solid #e2e8f0",
                }}
              >
                {["7D", "1M", "3M", "6M", "1Y"].map((period) => {
                  const isActive = chartPeriod === period;
                  return (
                    <button
                      key={period}
                      type="button"
                      className={`db-period-btn ${isActive ? "active" : ""}`}
                      onClick={() => setChartPeriod(period)}
                      style={{
                        padding: "4px 10px",
                        fontSize: "11px",
                        fontWeight: isActive ? "800" : "600",
                        borderRadius: "6px",
                        border: "none",
                        cursor: "pointer",
                        transition: "all 0.15s ease",
                        background: isActive ? "#2563eb" : "transparent",
                        color: isActive ? "#ffffff" : isDark ? "#bfdbfe" : "#475569",
                        boxShadow: isActive ? "0 2px 6px rgba(37, 99, 235, 0.45)" : "none",
                      }}
                    >
                      {period}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="db-chart-container">
              <div className="db-chart-peak-badge">
                <span role="img" aria-label="trophy">🏆</span>
                <span>{splineChartData.peakValue}</span>
              </div>
              <svg viewBox="0 0 480 170" className="db-chart-svg" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="salesSplineGrad" x1="0" y1="0" x2="0" y2="100%">
                    <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.35" />
                    <stop offset="60%" stopColor="#2563EB" stopOpacity="0.1" />
                    <stop offset="100%" stopColor="#1455D9" stopOpacity="0.00" />
                  </linearGradient>
                </defs>
                <line x1="35" y1="35" x2="455" y2="35" className="db-chart-grid-line" />
                <line x1="35" y1="65" x2="455" y2="65" className="db-chart-grid-line" />
                <line x1="35" y1="95" x2="455" y2="95" className="db-chart-grid-line" />
                <line x1="35" y1="125" x2="455" y2="125" className="db-chart-grid-line" />
                <line x1="35" y1="155" x2="455" y2="155" stroke="rgba(59, 130, 246, 0.25)" strokeWidth="1" />
                <text x="28" y="38" textAnchor="end" fontSize="10" fill={isDark ? "#bfdbfe" : "#475569"} fontWeight="600" fontFamily="sans-serif">
                  {splineChartData.yLabels?.[0] || "1K"}
                </text>
                <text x="28" y="68" textAnchor="end" fontSize="10" fill={isDark ? "#bfdbfe" : "#475569"} fontWeight="600" fontFamily="sans-serif">
                  {splineChartData.yLabels?.[1] || "750"}
                </text>
                <text x="28" y="98" textAnchor="end" fontSize="10" fill={isDark ? "#bfdbfe" : "#475569"} fontWeight="600" fontFamily="sans-serif">
                  {splineChartData.yLabels?.[2] || "500"}
                </text>
                <text x="28" y="128" textAnchor="end" fontSize="10" fill={isDark ? "#bfdbfe" : "#475569"} fontWeight="600" fontFamily="sans-serif">
                  {splineChartData.yLabels?.[3] || "250"}
                </text>
                <text x="28" y="158" textAnchor="end" fontSize="10" fill={isDark ? "#bfdbfe" : "#475569"} fontWeight="600" fontFamily="sans-serif">
                  {splineChartData.yLabels?.[4] || "0"}
                </text>
                <path d={splineChartData.areaD} fill="url(#salesSplineGrad)" />
                <path d={splineChartData.pathD} className="db-chart-spline-line" />
                {splineChartData.points.map((pt, idx) => (
                  <circle key={idx} cx={pt.x} cy={pt.y} className="db-chart-dot">
                    <title>{`${pt.label}: ₹${Number(pt.amount || 0).toLocaleString("en-IN")}`}</title>
                  </circle>
                ))}
                {splineChartData.labels.map((lbl, idx) => {
                  const xPos = splineChartData.points[idx]?.x || (45 + idx * 60);
                  return (
                    <text
                      key={idx}
                      x={xPos}
                      y="167"
                      textAnchor="middle"
                      fontSize="9.5"
                      fill={isDark ? "#bfdbfe" : "#475569"}
                      fontWeight="600"
                      fontFamily="sans-serif"
                    >
                      {lbl}
                    </text>
                  );
                })}
              </svg>
            </div>
          </div>

          <div className="db-card">
            <div className="db-card-header">
              <div className="db-card-title-group">
                <div className="db-card-icon-pill blue">
                  <ShoppingCart size={18} color="#2563EB" strokeWidth={2.4} />
                </div>
                <div>
                  <h3 className="db-card-title">Recent Orders</h3>
                  <p className="db-card-subtitle">Latest orders from customers</p>
                </div>
              </div>

              <button
                type="button"
                className="db-card-link"
                onClick={() => navigate("/admin/orders")}
              >
                <span>View All Orders</span>
                <ChevronRight size={14} />
              </button>
            </div>

            <div className="db-orders-table-wrap">
              <table className="db-orders-table">
                <thead className="db-orders-thead">
                  <tr>
                    <th className="th-order-id">ORDER ID</th>
                    <th className="th-customer">CUSTOMER</th>
                    <th className="th-items">ITEMS</th>
                    <th className="th-amount">AMOUNT</th>
                    <th className="th-status">STATUS</th>
                    <th className="th-date">DATE &amp; TIME</th>
                    <th className="th-action">ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {displayOrders.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="db-orders-empty">
                        No orders recorded yet. Real-time orders will display here automatically.
                      </td>
                    </tr>
                  ) : displayOrders.map((ord, idx) => {
                    const statusClass = (ord.status || "").toLowerCase();
                    const paymentClass = (ord.payment || "").toLowerCase();
                    const initial = (ord.customerName || "C").trim().charAt(0).toUpperCase();
                    return (
                      <tr key={ord.orderId || idx}>
                        {/* 1. ORDER ID & CHANNEL */}
                        <td className="td-order-id">
                          <div className="db-order-col">
                            <span
                              className="db-order-id-link"
                              onClick={() => setSelectedOrder(ord)}
                              title="Click to view order details"
                            >
                              #{ord.orderId}
                            </span>
                            <span
                              className={`db-channel-badge ${ord.purchaseMode === "OFFLINE" ? "offline" : "online"}`}
                              style={
                                ord.purchaseMode !== "OFFLINE"
                                  ? {
                                      background: isDark ? "rgba(139, 92, 246, 0.22)" : "#f3e8ff",
                                      color: isDark ? "#c4b5fd" : "#7c3aed",
                                      border: isDark ? "1px solid rgba(167, 139, 250, 0.42)" : "1px solid #ddd6fe",
                                    }
                                  : undefined
                              }
                            >
                              {ord.purchaseMode === "OFFLINE" ? "⚡ In-Store Scan" : "🌐 Online"}
                            </span>
                          </div>
                        </td>

                        {/* 2. CUSTOMER (Sleek uniform 2-line layout) */}
                        <td className="td-customer">
                          <div className="db-customer-col">
                            <div className="db-customer-main-row">
                              <span className="db-customer-avatar">{initial}</span>
                              <span className="db-customer-name" title={ord.customerName}>
                                {ord.customerName}
                              </span>
                            </div>
                            <div
                              className="db-customer-sub-row"
                              title={[ord.customerPhone, ord.customerEmail, ord.customerAddress].filter(Boolean).join(" • ")}
                            >
                              {ord.customerPhone ? (
                                <span className="db-customer-phone">{ord.customerPhone}</span>
                              ) : (
                                <span className="db-customer-phone-none">No mobile</span>
                              )}
                              {ord.customerAddress ? (
                                <>
                                  <span className="db-customer-dot">•</span>
                                  <span className="db-customer-meta">📍 {ord.customerAddress}</span>
                                </>
                              ) : ord.customerEmail ? (
                                <>
                                  <span className="db-customer-dot">•</span>
                                  <span className="db-customer-meta">✉️ {ord.customerEmail}</span>
                                </>
                              ) : null}
                            </div>
                          </div>
                        </td>

                        {/* 3. ITEMS (Centered Count Pill) */}
                        <td className="td-items">
                          <span className="db-items-count-badge">
                            {ord.itemsCount}
                          </span>
                        </td>

                        {/* 4. AMOUNT (Bold Value + Payment Subtitle) */}
                        <td className="td-amount">
                          <div className="db-amount-col">
                            <span className="db-amount-val">
                              ₹{Number(ord.amount).toFixed(2)}
                            </span>
                            <span className={`db-payment-mini-tag ${paymentClass}`}>
                              {ord.payment || "UPI"}
                            </span>
                          </div>
                        </td>

                        {/* 5. STATUS (Centered Status Pill Badge) */}
                        <td className="td-status">
                          <span className={`db-status-badge ${statusClass}`}>
                            {statusClass === "completed" ? "✓ Completed" : ord.status}
                          </span>
                        </td>

                        {/* 6. DATE & TIME (Clean centered display) */}
                        <td className="td-date">
                          <div className="db-date-col">
                            <span className="db-date-day">{ord.dateDay || ord.date}</span>
                            {ord.dateTime ? (
                              <span className="db-date-time">{ord.dateTime}</span>
                            ) : null}
                          </div>
                        </td>

                        {/* 7. ACTION (View button) */}
                        <td className="td-action">
                          <button
                            type="button"
                            className="db-view-btn"
                            onClick={() => setSelectedOrder(ord)}
                            title="View full order details"
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* ----------------------------------------------------------------------- */}
        {/* RIGHT COLUMN: QUICK ACTIONS, INVENTORY ALERTS & BUSINESS INSIGHTS       */}
        {/* ----------------------------------------------------------------------- */}
        <div className="db-col-right">
          {/* Card 1: Quick Actions (Pastel Tinted Backgrounds matching Spec) */}
          <div className="db-card">
            <div className="db-card-header" style={{ marginBottom: "12px" }}>
              <div className="db-card-title-group">
                <div className="db-card-icon-pill amber">
                  <Zap size={18} color="#D97706" strokeWidth={2.4} />
                </div>
                <div>
                  <h3 className="db-card-title">Quick Actions</h3>
                  <p className="db-card-subtitle">Get things done faster</p>
                </div>
              </div>
              <button
                type="button"
                className="db-card-link"
                onClick={() => navigate("/admin/products")}
              >
                <span>View All</span>
                <ChevronRight size={13} />
              </button>
            </div>

            <div className="db-quick-actions-row">
              {/* Tile 1: Add Product (Pastel Blue) */}
              <div
                className="db-action-tile pastel-blue"
                onClick={() => navigate("/admin/add-product")}
              >
                <div className="db-action-icon-wrap blue">
                  <Package size={18} strokeWidth={2.4} />
                </div>
                <span className="db-action-label">Add Product</span>
              </div>

              {/* Tile 2: View Orders (Pastel Green) */}
              <div
                className="db-action-tile pastel-green"
                onClick={() => navigate("/admin/orders")}
              >
                <div className="db-action-icon-wrap green">
                  <ShoppingCart size={18} strokeWidth={2.4} />
                </div>
                <span className="db-action-label">View Orders</span>
              </div>

              {/* Tile 3: Manage Offers (Pastel Orange) */}
              <div
                className="db-action-tile pastel-orange"
                onClick={() => navigate("/admin/barcodes")}
              >
                <div className="db-action-icon-wrap orange">
                  <Tag size={18} strokeWidth={2.4} />
                </div>
                <span className="db-action-label">Manage Offers</span>
              </div>

              {/* Tile 4: View Reports (Pastel Purple) */}
              <div
                className="db-action-tile pastel-purple"
                onClick={() => navigate("/admin/reports")}
              >
                <div className="db-action-icon-wrap purple">
                  <BarChart2 size={18} strokeWidth={2.4} />
                </div>
                <span className="db-action-label">View Reports</span>
              </div>
            </div>
          </div>

          {/* Card 2: Inventory Alerts (Apples + Low Stock red pill) */}
          <div className="db-card">
            <div className="db-card-header" style={{ marginBottom: "12px" }}>
              <div className="db-card-title-group">
                <div className="db-card-icon-pill amber">
                  <AlertTriangle size={18} color="#D97706" strokeWidth={2.4} />
                </div>
                <div>
                  <h3 className="db-card-title">Inventory Alerts</h3>
                </div>
              </div>

              <button
                type="button"
                className="db-card-link"
                onClick={() => navigate("/admin/inventory")}
              >
                <span>View All</span>
                <ChevronRight size={13} />
              </button>
            </div>

            {lowStockItems.length === 0 ? (
              <div
                style={{
                  padding: "12px 14px",
                  background: isDark ? "rgba(37, 99, 235, 0.16)" : "#eff6ff",
                  borderRadius: "10px",
                  border: isDark ? "1px solid rgba(96, 165, 250, 0.32)" : "1px solid #bfdbfe",
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                }}
              >
                <span style={{ fontSize: "14px", color: isDark ? "#60a5fa" : "#2563eb" }}>✓</span>
                <span style={{ fontSize: "12px", color: isDark ? "#dbeafe" : "#1e40af", fontWeight: 600 }}>
                  All inventory levels are healthy! No low stock alerts.
                </span>
              </div>
            ) : (
              lowStockItems.map((item, idx) => {
                const stockQty = Number(item.stock !== undefined ? item.stock : (item.quantity !== undefined ? item.quantity : 0));
                return (
                  <div key={item._id || item.id || idx} className="db-alert-row" style={{ marginBottom: idx < lowStockItems.length - 1 ? "10px" : 0 }}>
                    <div className="db-alert-left">
                      {(item.imageUrl || item.image) ? (
                        <img
                          src={item.imageUrl || item.image}
                          alt={item.name}
                          className="db-alert-thumb"
                          style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "10px",
                            objectFit: "cover",
                            flexShrink: 0,
                            border: isDark ? "1.5px solid rgba(59, 130, 246, 0.3)" : "1.5px solid #e2e8f0",
                            boxShadow: isDark ? "0 2px 6px rgba(0,0,0,0.25)" : "0 2px 6px rgba(15,23,42,0.06)"
                          }}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                            if (e.currentTarget.nextSibling) {
                              e.currentTarget.nextSibling.style.display = "flex";
                            }
                          }}
                        />
                      ) : null}
                      <div
                        style={{
                          width: "42px",
                          height: "42px",
                          borderRadius: "10px",
                          background:
                            stockQty === 0
                              ? isDark ? "rgba(239, 68, 68, 0.18)" : "#fee2e2"
                              : isDark ? "rgba(245, 158, 11, 0.18)" : "#fef3c7",
                          display: (item.imageUrl || item.image) ? "none" : "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color:
                            stockQty === 0
                              ? isDark ? "#fca5a5" : "#dc2626"
                              : isDark ? "#fcd34d" : "#d97706",
                          flexShrink: 0,
                          fontWeight: 800,
                          fontSize: "15px",
                          border: `1.5px solid ${
                            stockQty === 0
                              ? isDark ? "rgba(248, 113, 113, 0.35)" : "#fecaca"
                              : isDark ? "rgba(251, 191, 36, 0.35)" : "#fde68a"
                          }`
                        }}
                      >
                        {item.name ? item.name.charAt(0).toUpperCase() : "P"}
                      </div>
                      <div className="db-alert-details">
                        <h4 style={{ margin: 0, fontSize: "12.5px", fontWeight: 700, color: isDark ? "#eff6ff" : "#0f172a" }}>{item.name}</h4>
                        <p
                          style={{
                            margin: "2px 0 0 0",
                            fontSize: "11px",
                            color:
                              stockQty === 0
                                ? isDark ? "#f87171" : "#dc2626"
                                : isDark ? "#fbbf24" : "#d97706",
                            fontWeight: 700,
                          }}
                        >
                          {stockQty === 0 ? "Out of stock!" : `Only ${stockQty} left in stock!`}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="db-restock-pill-btn"
                      style={{
                        background:
                          stockQty === 0
                            ? isDark ? "rgba(239, 68, 68, 0.2)" : "#fee2e2"
                            : isDark ? "rgba(245, 158, 11, 0.2)" : "#fef3c7",
                        color:
                          stockQty === 0
                            ? isDark ? "#fca5a5" : "#dc2626"
                            : isDark ? "#fcd34d" : "#b45309",
                        border: `1px solid ${
                          stockQty === 0
                            ? isDark ? "rgba(248, 113, 113, 0.38)" : "#fecaca"
                            : isDark ? "rgba(251, 191, 36, 0.38)" : "#fde68a"
                        }`,
                      }}
                      onClick={() => navigate("/admin/inventory")}
                    >
                      {stockQty === 0 ? "Out of Stock" : "Low Stock"}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Card 3: Business Insights with 3 Circular Gauges */}
          <div className="db-card">
            <div className="db-card-header">
              <div className="db-card-title-group">
                <div className="db-card-icon-pill blue">
                  <BarChart2 size={19} color="#FFFFFF" strokeWidth={2.6} />
                </div>
                <div>
                  <h3 className="db-card-title">Business Insights</h3>
                  <p className="db-card-subtitle">Key metrics & growth overview</p>
                </div>
              </div>
            </div>

            <div className="db-insights-rings-row">
              {/* Ring 1: Sales Growth (Blue, 78%) */}
              <div className="db-ring-card">
                <div className="db-gauge-wrap">
                  <svg className="db-gauge-svg" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" className="db-gauge-track" />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      className="db-gauge-fill blue"
                      strokeDasharray="251"
                      strokeDashoffset="55" // 78% fill
                    />
                  </svg>
                  <div className="db-gauge-center">
                    <ShoppingCart size={14} color="#1455D9" />
                    <span className="db-gauge-pct">78%</span>
                  </div>
                </div>
                <span className="db-ring-label">Sales Growth</span>
                <span className="db-ring-trend">↑ 12%</span>
              </div>

              {/* Ring 2: Store Health (Green, 92%) */}
              <div className="db-ring-card">
                <div className="db-gauge-wrap">
                  <svg className="db-gauge-svg" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" className="db-gauge-track" />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      className="db-gauge-fill green"
                      strokeDasharray="251"
                      strokeDashoffset="20" // 92% fill
                    />
                  </svg>
                  <div className="db-gauge-center">
                    <Boxes size={14} color={isDark ? "#60a5fa" : "#2563eb"} />
                    <span className="db-gauge-pct">92%</span>
                  </div>
                </div>
                <span className="db-ring-label">Store Health</span>
                <span className="db-ring-trend">↑ 5%</span>
              </div>

              {/* Ring 3: Customer Ret. (Purple, 84%) */}
              <div className="db-ring-card">
                <div className="db-gauge-wrap">
                  <svg className="db-gauge-svg" viewBox="0 0 100 100">
                    <circle cx="50" cy="50" r="40" className="db-gauge-track" />
                    <circle
                      cx="50"
                      cy="50"
                      r="40"
                      className="db-gauge-fill purple"
                      strokeDasharray="251"
                      strokeDashoffset="40" // 84% fill
                    />
                  </svg>
                  <div className="db-gauge-center">
                    <Users size={14} color="#9333EA" />
                    <span className="db-gauge-pct">84%</span>
                  </div>
                </div>
                <span className="db-ring-label">Customer Ret.</span>
                <span className="db-ring-trend">↑ 8%</span>
              </div>
            </div>
          </div>

          {/* Card 4: Registered Customers (Live Mobile & Web Shoppers) */}
          <div className="db-card">
            <div className="db-card-header" style={{ marginBottom: "12px" }}>
              <div className="db-card-title-group">
                <div className="db-card-icon-pill green">
                  <Users size={19} color="#FFFFFF" strokeWidth={2.6} />
                </div>
                <div>
                  <h3 className="db-card-title">Registered Customers</h3>
                  <p className="db-card-subtitle">Live shopper names & mobile numbers</p>
                </div>
              </div>

              <button
                type="button"
                className="db-card-link"
                onClick={() => navigate("/admin/customers")}
              >
                <span>Directory ({registeredCustomers.length})</span>
                <ChevronRight size={13} />
              </button>
            </div>

            {registeredCustomers.length === 0 ? (
              <div
                style={{
                  padding: "16px",
                  background: isDark ? "#06122a" : "#f8fafc",
                  border: isDark ? "1px solid rgba(59, 130, 246, 0.2)" : "1px solid #e2e8f0",
                  borderRadius: "10px",
                  textAlign: "center",
                  color: isDark ? "#93c5fd" : "#64748b",
                  fontSize: "12px",
                }}
              >
                No registered customers yet. Customer names & mobile numbers entered on checkout will appear here instantly.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {registeredCustomers.map((cust, idx) => (
                  <div
                    key={cust.phone || cust.name || idx}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 12px",
                      background: isDark ? "#07142e" : "#f8fafc",
                      borderRadius: "10px",
                      border: isDark ? "1px solid rgba(59, 130, 246, 0.22)" : "1px solid #e2e8f0",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "18px",
                          background: isDark ? "rgba(37, 99, 235, 0.24)" : "#dbeafe",
                          color: isDark ? "#93c5fd" : "#1d4ed8",
                          fontWeight: 800,
                          fontSize: "13px",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: isDark ? "1px solid rgba(96, 165, 250, 0.35)" : "1px solid #bfdbfe",
                        }}
                      >
                        {cust.name ? cust.name.charAt(0).toUpperCase() : "C"}
                      </div>
                      <div>
                        <span style={{ fontSize: "13px", fontWeight: 700, color: isDark ? "#eff6ff" : "#0f172a", display: "block" }}>
                          {cust.name}
                        </span>
                        {cust.phone ? (
                          <span style={{ fontSize: "11.5px", color: isDark ? "#60a5fa" : "#2563eb", fontWeight: 700, display: "flex", alignItems: "center", gap: "3px" }}>
                            📱 {formatPhone(cust.phone)}
                          </span>
                        ) : (
                          <span style={{ fontSize: "11px", color: isDark ? "#bfdbfe" : "#64748b" }}>No mobile</span>
                        )}
                        {cust.address ? (
                          <span style={{ fontSize: "10px", color: isDark ? "#bfdbfe" : "#475569", display: "block", marginTop: "1px" }} title={cust.address}>
                            📍 {cust.address}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div style={{ textAlign: "right" }}>
                      <span style={{ fontSize: "12px", fontWeight: 800, color: isDark ? "#eff6ff" : "#0f172a", display: "block" }}>
                        ₹{Number(cust.totalSpent).toFixed(2)}
                      </span>
                      <span style={{ fontSize: "10.5px", color: isDark ? "#60a5fa" : "#2563eb", fontWeight: 700 }}>
                        {cust.totalOrders} {cust.totalOrders === 1 ? "order" : "orders"}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. PROFESSIONAL SUPERMARKET TAX INVOICE & RECEIPT MODAL                   */}
      {/* ========================================================================= */}
      {selectedOrder && (
        <div
          className="db-modal-backdrop"
          onClick={() => setSelectedOrder(null)}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(15, 23, 42, 0.65)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
        >
          <div
            className="db-modal-card"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: isDark ? "#091836" : "#ffffff",
              borderRadius: "18px",
              width: "92%",
              maxWidth: "480px",
              maxHeight: "92vh",
              overflowY: "auto",
              boxShadow: isDark ? "0 24px 48px rgba(0, 0, 0, 0.6)" : "0 20px 44px rgba(15, 23, 42, 0.16)",
              border: isDark ? "1.5px solid rgba(59, 130, 246, 0.32)" : "1.5px solid #e2e8f0",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* Header with GrocerEase Supermarket Branding */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                padding: "16px 22px",
                borderBottom: isDark ? "1.5px solid rgba(59, 130, 246, 0.22)" : "1.5px solid #f1f5f9",
                background: isDark ? "linear-gradient(135deg, #06122a 0%, #091836 100%)" : "#f8fafc",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <div
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "10px",
                    background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    color: "#FFFFFF",
                    boxShadow: "0 3px 8px rgba(37, 99, 235, 0.45)",
                    flexShrink: 0,
                  }}
                >
                  <ShoppingCart size={19} color="#FFFFFF" strokeWidth={2.4} />
                </div>
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    <h3 style={{ margin: 0, fontSize: "15px", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a" }}>
                      GrocerEase Supermarket
                    </h3>
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: "800",
                        background: isDark ? "rgba(37, 99, 235, 0.25)" : "#dbeafe",
                        color: isDark ? "#93c5fd" : "#1d4ed8",
                        padding: "2px 8px",
                        borderRadius: "9999px",
                        letterSpacing: "0.5px",
                      }}
                    >
                      TAX INVOICE
                    </span>
                  </div>
                  <p style={{ margin: "2px 0 0 0", fontSize: "11px", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.8 : 1 }}>
                    Verified Digital Self-Checkout Receipt • Lane 02
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                style={{
                  background: isDark ? "rgba(59, 130, 246, 0.16)" : "#f1f5f9",
                  border: isDark ? "1px solid rgba(96, 165, 250, 0.28)" : "1px solid #e2e8f0",
                  width: "30px",
                  height: "30px",
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: isDark ? "#93c5fd" : "#64748b",
                  cursor: "pointer",
                  transition: "all 0.15s ease",
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "14px 18px" }}>
              {/* Receipt Info Card */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: "10px",
                  background: isDark ? "#06122a" : "#f8fafc",
                  padding: "12px 14px",
                  borderRadius: "12px",
                  marginBottom: "14px",
                  border: isDark ? "1px solid rgba(59, 130, 246, 0.22)" : "1px solid #e2e8f0",
                }}
              >
                <div>
                  <span style={{ fontSize: "10px", fontWeight: "700", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.78 : 1, textTransform: "uppercase" }}>
                    INVOICE NO & CHANNEL
                  </span>
                  <span style={{ fontSize: "12.5px", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a", display: "block", marginTop: "2px" }}>
                    #{selectedOrder.orderId}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: "700",
                      padding: "2px 6px",
                      borderRadius: "4px",
                      display: "inline-block",
                      marginTop: "3px",
                      background:
                        selectedOrder.purchaseMode === "OFFLINE"
                          ? isDark ? "rgba(245, 158, 11, 0.18)" : "#fef3c7"
                          : isDark ? "rgba(37, 99, 235, 0.22)" : "#eff6ff",
                      color:
                        selectedOrder.purchaseMode === "OFFLINE"
                          ? isDark ? "#fcd34d" : "#b45309"
                          : isDark ? "#93c5fd" : "#1d4ed8",
                      border: `1px solid ${
                        selectedOrder.purchaseMode === "OFFLINE"
                          ? isDark ? "rgba(251, 191, 36, 0.35)" : "#fde68a"
                          : isDark ? "rgba(96, 165, 250, 0.35)" : "#bfdbfe"
                      }`,
                    }}
                  >
                    {selectedOrder.purchaseMode === "OFFLINE" ? "⚡ OFFLINE (In-Store Barcode Scan)" : "🌐 ONLINE (App Checkout)"}
                  </span>
                </div>
                <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <span style={{ fontSize: "10px", fontWeight: "700", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.78 : 1, textTransform: "uppercase", display: "block", marginBottom: "4px" }}>
                    ORDER STATUS
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: "700",
                      color:
                        selectedOrder.status === "Completed"
                          ? isDark ? "#93c5fd" : "#1d4ed8"
                          : isDark ? "#fcd34d" : "#b45309",
                      background:
                        selectedOrder.status === "Completed"
                          ? isDark ? "rgba(37, 99, 235, 0.22)" : "#dbeafe"
                          : isDark ? "rgba(245, 158, 11, 0.18)" : "#fef3c7",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      display: "inline-block",
                      marginTop: "2px",
                    }}
                  >
                    ✓ {selectedOrder.status || "Completed"}
                  </span>
                </div>
                <div>
                  <span style={{ fontSize: "10px", fontWeight: "700", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.78 : 1, textTransform: "uppercase" }}>
                    CUSTOMER & CONTACT
                  </span>
                  <span style={{ fontSize: "13px", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a", display: "block", marginTop: "2px" }}>
                    👤 {selectedOrder.customerName}
                  </span>
                  {selectedOrder.customerPhone ? (
                    <span style={{ fontSize: "11.5px", fontWeight: "700", color: isDark ? "#60a5fa" : "#2563eb", display: "block", marginTop: "2px" }}>
                      📱 {formatPhone(selectedOrder.customerPhone)}
                    </span>
                  ) : null}
                  {selectedOrder.customerAddress ? (
                    <span style={{ fontSize: "11px", color: isDark ? "#93c5fd" : "#475569", opacity: isDark ? 0.78 : 1, display: "block", marginTop: "2px" }}>
                      📍 {selectedOrder.customerAddress}
                    </span>
                  ) : null}
                </div>
                <div style={{ textAlign: "right", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                  <span style={{ fontSize: "10px", fontWeight: "700", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.78 : 1, textTransform: "uppercase", display: "block", marginBottom: "4px" }}>
                    PAYMENT METHOD
                  </span>
                  <span
                    style={{
                      fontSize: "11px",
                      fontWeight: "700",
                      color: isDark ? "#93c5fd" : "#1d4ed8",
                      background: isDark ? "rgba(37, 99, 235, 0.22)" : "#eff6ff",
                      padding: "2px 8px",
                      borderRadius: "6px",
                      display: "inline-block",
                      marginTop: "2px",
                    }}
                  >
                    {selectedOrder.payment === "COD" ? "Cash on Delivery" : "UPI / Online Paid"}
                  </span>
                </div>
              </div>

              {/* Items Purchased Table */}
              <div style={{ marginBottom: "16px" }}>
                <h4 style={{ margin: "0 0 8px 0", fontSize: "12.5px", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a" }}>
                  Items Purchased
                </h4>
                <div style={{ border: isDark ? "1.5px solid rgba(59, 130, 246, 0.24)" : "1.5px solid #e2e8f0", borderRadius: "10px", overflow: "hidden" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px" }}>
                    <thead>
                      <tr style={{ background: isDark ? "#06122a" : "#f8fafc", borderBottom: isDark ? "1.5px solid rgba(59, 130, 246, 0.24)" : "1.5px solid #e2e8f0" }}>
                        <th style={{ padding: "8px 12px", textAlign: "left", color: isDark ? "#93c5fd" : "#475569", fontWeight: "700" }}>
                          Product Name
                        </th>
                        <th style={{ padding: "8px 12px", textAlign: "center", color: isDark ? "#93c5fd" : "#475569", fontWeight: "700", width: "60px" }}>
                          Qty
                        </th>
                        <th style={{ padding: "8px 12px", textAlign: "right", color: isDark ? "#93c5fd" : "#475569", fontWeight: "700", width: "85px" }}>
                          Price
                        </th>
                        <th style={{ padding: "8px 12px", textAlign: "right", color: isDark ? "#93c5fd" : "#475569", fontWeight: "700", width: "95px" }}>
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items && selectedOrder.items.length > 0 ? (
                        selectedOrder.items.map((item, idx) => {
                          const itemPrice = Number(item.price || item.totalPrice || 10);
                          const itemQty = Number(item.quantity || item.qty || 1);
                          return (
                            <tr
                              key={idx}
                              style={{
                                borderBottom: isDark ? "1px solid rgba(59, 130, 246, 0.14)" : "1px solid #f1f5f9",
                                background: isDark ? (idx % 2 === 0 ? "#091836" : "#07142e") : idx % 2 === 0 ? "#ffffff" : "#f8fafc",
                              }}
                            >
                              <td style={{ padding: "9px 12px", fontWeight: "600", color: isDark ? "#eff6ff" : "#0f172a" }}>
                                {item.name || item.title || "Supermarket Item"}
                              </td>
                              <td style={{ padding: "9px 12px", textAlign: "center", fontWeight: "700", color: isDark ? "#bfdbfe" : "#334155" }}>
                                {itemQty}
                              </td>
                              <td style={{ padding: "9px 12px", textAlign: "right", color: isDark ? "#93c5fd" : "#64748b" }}>
                                ₹{itemPrice.toFixed(2)}
                              </td>
                              <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a" }}>
                                ₹{(itemPrice * itemQty).toFixed(2)}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr style={{ background: isDark ? "#091836" : "#ffffff" }}>
                          <td style={{ padding: "9px 12px", fontWeight: "600", color: isDark ? "#eff6ff" : "#0f172a" }}>Grocery Order Items</td>
                          <td style={{ padding: "9px 12px", textAlign: "center", fontWeight: "700", color: isDark ? "#bfdbfe" : "#334155" }}>1</td>
                          <td style={{ padding: "9px 12px", textAlign: "right", color: isDark ? "#93c5fd" : "#64748b" }}>₹{Number(selectedOrder.amount).toFixed(2)}</td>
                          <td style={{ padding: "9px 12px", textAlign: "right", fontWeight: "800", color: isDark ? "#eff6ff" : "#0f172a" }}>₹{Number(selectedOrder.amount).toFixed(2)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Grand Total Highlight Card */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "12px 18px",
                  background: isDark ? "linear-gradient(135deg, rgba(37, 99, 235, 0.24) 0%, rgba(29, 78, 216, 0.15) 100%)" : "#eff6ff",
                  borderRadius: "12px",
                  border: isDark ? "1.5px solid rgba(96, 165, 250, 0.42)" : "1.5px solid #bfdbfe",
                }}
              >
                <div>
                  <span style={{ fontSize: "11px", fontWeight: "800", color: isDark ? "#93c5fd" : "#1d4ed8", textTransform: "uppercase", letterSpacing: "0.5px" }}>
                    Grand Total Paid (Incl. Taxes)
                  </span>
                  <span style={{ display: "block", fontSize: "11px", color: isDark ? "#bfdbfe" : "#3b82f6", marginTop: "2px" }}>
                    GSTIN: 33AAAAA0000A1Z5 • Thank you for shopping!
                  </span>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span style={{ fontSize: "20px", fontWeight: "900", color: isDark ? "#eff6ff" : "#1e3a8a" }}>
                    ₹{Number(selectedOrder.amount).toFixed(2)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer with High-Visibility Action Buttons */}
            <div
              style={{
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                gap: "10px",
                padding: "14px 22px",
                borderTop: isDark ? "1.5px solid rgba(59, 130, 246, 0.22)" : "1.5px solid #f1f5f9",
                background: isDark ? "#06122a" : "#f8fafc",
                borderBottomLeftRadius: "18px",
                borderBottomRightRadius: "18px",
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                style={{
                  background: isDark ? "#0b1b3a" : "#ffffff",
                  border: isDark ? "1.5px solid rgba(59, 130, 246, 0.35)" : "1.5px solid #cbd5e1",
                  borderRadius: "9px",
                  padding: "7px 18px",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: isDark ? "#bfdbfe" : "#334155",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => printSupermarketReceipt(selectedOrder.rawOrder || selectedOrder)}
                style={{
                  background: "linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)",
                  border: "none",
                  borderRadius: "9px",
                  padding: "7px 20px",
                  fontSize: "12px",
                  fontWeight: "700",
                  color: "#FFFFFF",
                  display: "flex",
                  alignItems: "center",
                  gap: "7px",
                  cursor: "pointer",
                  boxShadow: "0 3px 10px rgba(37, 99, 235, 0.35)",
                }}
              >
                <Printer size={15} color="#FFFFFF" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
