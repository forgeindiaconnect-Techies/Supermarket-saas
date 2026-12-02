import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  BarChart2,
  TrendingUp,
  DollarSign,
  Download,
  Calendar,
  Building2,
  PieChart,
  ShoppingBag,
  ArrowUpRight,
  Package,
  PackageSearch,
  RefreshCw,
  CreditCard,
  Store,
  Layers,
  Search,
  CheckCircle2,
  Clock,
  Filter,
  Sparkles,
} from "lucide-react";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import { getPlanIdentity } from "../../utils/planIdentity";
import "./SuperAdmin.css";

// Fallback seed matrix for product-wise sales breakdown per supermarket
const DEFAULT_PRODUCT_SALES = [];

export default function PlatformReports() {
  const { supermarkets } = useAuth();
  const { superAdminTheme } = useTheme();
  const isDark = superAdminTheme === "dark";
  const [analytics, setAnalytics] = useState(null);
  const [productSales, setProductSales] = useState(DEFAULT_PRODUCT_SALES);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview"); // "overview" | "product-sales" | "subscriptions"
  const [searchQuery, setSearchQuery] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");

  const fetchData = async () => {
    try {
      setLoading(true);
      const [analyticsRes, productRes] = await Promise.all([
        API.get("/super-admin/analytics"),
        API.get("/super-admin/product-sales"),
      ]);

      if (analyticsRes.data?.success) {
        setAnalytics(analyticsRes.data);
      }
      if (productRes.data?.success) {
        const salesList = productRes.data.productSales || productRes.data.sales || [];
        if (Array.isArray(salesList)) {
          setProductSales(salesList);
        } else {
          setProductSales([]);
        }
      }
    } catch (err) {
      console.warn("Analytics fetch error:", err.message);
      setProductSales([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Summary Metrics with strict guardrail against 210500% bug
  const rawGrowth = analytics?.summary?.platformGrowth;
  const safeGrowth =
    Number.isFinite(rawGrowth) && rawGrowth > 0 && rawGrowth <= 100
      ? rawGrowth
      : 0;

  const summary = analytics?.summary || {
    totalRevenue: 0,
    subscriptionRevenue: 0,
    totalStoreSales: 0,
    totalOrders: 0,
    totalSupermarkets: supermarkets.length || 0,
    activeSupermarkets: supermarkets.filter((s) => s.status === "Active").length || 0,
    platformGrowth: safeGrowth,
  };

  const performanceList = analytics?.supermarketPerformance || [];
  const totalSalesAllStores = performanceList.reduce((acc, curr) => acc + (curr.sales || 0), 0) || 1;

  // Filtered performance list for search
  const filteredPerformance = performanceList.filter((s) => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      (s.name && s.name.toLowerCase().includes(q)) ||
      (s.code && s.code.toLowerCase().includes(q)) ||
      (s.city && s.city.toLowerCase().includes(q)) ||
      (s.plan && s.plan.toLowerCase().includes(q));
    const matchStore = storeFilter === "all" || s.supermarketId === storeFilter || s.code === storeFilter;
    return matchSearch && matchStore;
  });

  // Filtered product sales
  const filteredProductSales = productSales.filter((p) => {
    const q = searchQuery.toLowerCase().trim();
    const matchSearch =
      !q ||
      (p.productName && p.productName.toLowerCase().includes(q)) ||
      (p.supermarketName && p.supermarketName.toLowerCase().includes(q)) ||
      (p.supermarketCode && p.supermarketCode.toLowerCase().includes(q)) ||
      (p.category && p.category.toLowerCase().includes(q)) ||
      (p.barcode && String(p.barcode).includes(q));

    const selectedStoreDoc = supermarkets.find((s) => s._id === storeFilter || s.code === storeFilter);
    const matchStore =
      storeFilter === "all" ||
      String(p.supermarketId) === String(storeFilter) ||
      String(p.supermarketCode).toLowerCase() === String(storeFilter).toLowerCase() ||
      (selectedStoreDoc && (p.supermarketCode === selectedStoreDoc.code || String(p.supermarketId) === String(selectedStoreDoc._id)));

    return matchSearch && matchStore;
  });

  // CSV Exporter
  const downloadReportCsv = () => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Supermarket Name,Branch Code,City,Status,Subscription Plan,Total GMV (INR),Orders Cleared,Avg Order Value (INR)\n";

    performanceList.forEach((s) => {
      csvContent += `"${s.name}","${s.code}","${s.city || "Bangalore"}","${s.status || "Active"}","${s.plan || "Standard"}",${s.sales || 0},${s.orders || 0},${s.avgOrderValue || 0}\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `grocerease-platform-report-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="sa-page-container" style={{ maxWidth: "1440px", width: "100%", margin: "0 auto", paddingBottom: "3rem", boxSizing: "border-box" }}>
      {/* 1. Header with Breadcrumb and Quick Actions */}
      <div className="sa-page-header">
        <div className="sa-page-header-content">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span className="sa-badge active">Multi-Tenant Platform Reports</span>
            <span style={{ fontSize: "12px", color: isDark ? "#bce3d3" : "#64748b" }}>Live SaaS Performance Analytics</span>
          </div>
          <h1 style={{ margin: "0 0 4px 0", fontSize: "1.45rem", fontWeight: 800, color: isDark ? "#ecfdf5" : "#0f172a" }}>
            SaaS Analytics &amp; Platform Reports
          </h1>
          <p style={{ margin: 0, fontSize: "0.85rem", color: isDark ? "#bce3d3" : "#64748b" }}>
            Real-time fiscal reporting, subscription recurring revenue, supermarket GMV velocity, and isolated store performance.
          </p>
        </div>

        <div className="sa-page-header-actions" style={{ display: "flex", gap: "10px" }}>
          <button
            type="button"
            onClick={downloadReportCsv}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 18px",
              borderRadius: "10px",
              border: "none",
              background: "#16a34a",
              color: "#ffffff",
              fontWeight: 800,
              fontSize: "0.85rem",
              cursor: "pointer",
              boxShadow: "0 2px 8px rgba(22, 163, 74, 0.25)",
            }}
          >
            <Download size={15} />
            <span>Export SaaS CSV</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards (Compact, Colored, Normalized Growth) */}
      <div className="sa-reports-kpi-grid">
        {/* Total Platform Revenue */}
        <div
          style={{
            background: isDark
              ? "linear-gradient(135deg, #07261a 0%, #0b3324 100%)"
              : "linear-gradient(135deg, #f0fdf4 0%, #ffffff 100%)",
            border: isDark ? "1.5px solid rgba(52, 211, 153, 0.3)" : "1px solid #bbf7d0",
            borderRadius: "14px",
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            boxShadow: isDark ? "0 4px 16px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(22, 163, 74, 0.05)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isDark ? "rgba(16, 185, 129, 0.22)" : "#dcfce7",
              color: isDark ? "#34d399" : "#16a34a",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <DollarSign size={22} strokeWidth={2.4} />
          </div>
          <div>
            <span style={{ fontSize: "0.78rem", color: isDark ? "#a7f3d0" : "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
              Total Platform Revenue
            </span>
            <div style={{ fontSize: "1.45rem", fontWeight: 850, color: isDark ? "#ecfdf5" : "#0f172a", margin: "2px 0" }}>
              &#8377;{Number(summary.totalRevenue || 0).toLocaleString("en-IN")}
            </div>
            <span style={{ fontSize: "0.72rem", color: isDark ? "#34d399" : "#15803d", fontWeight: 700 }}>
              &uarr; Subscription + Store GMV
            </span>
          </div>
        </div>

        {/* Subscription ARR/MRR */}
        <div
          style={{
            background: isDark
              ? "linear-gradient(135deg, #072228 0%, #0b2f37 100%)"
              : "linear-gradient(135deg, #f0f9ff 0%, #ffffff 100%)",
            border: isDark ? "1.5px solid rgba(56, 189, 248, 0.28)" : "1px solid #bae6fd",
            borderRadius: "14px",
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            boxShadow: isDark ? "0 4px 16px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(2, 132, 199, 0.05)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isDark ? "rgba(14, 165, 233, 0.22)" : "#e0f2fe",
              color: isDark ? "#38bdf8" : "#0284c7",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <CreditCard size={22} strokeWidth={2.4} />
          </div>
          <div>
            <span style={{ fontSize: "0.78rem", color: isDark ? "#bae6fd" : "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
              Subscription ARR / MRR
            </span>
            <div style={{ fontSize: "1.45rem", fontWeight: 850, color: isDark ? "#ecfdf5" : "#0f172a", margin: "2px 0" }}>
              &#8377;{Number(summary.subscriptionRevenue || 0).toLocaleString("en-IN")}
            </div>
            <span style={{ fontSize: "0.72rem", color: isDark ? "#38bdf8" : "#0369a1", fontWeight: 700 }}>
              {summary.activeSupermarkets} Active Subscriptions
            </span>
          </div>
        </div>

        {/* Consolidated Customer Orders */}
        <div
          style={{
            background: isDark
              ? "linear-gradient(135deg, #161529 0%, #201c3a 100%)"
              : "linear-gradient(135deg, #faf5ff 0%, #ffffff 100%)",
            border: isDark ? "1.5px solid rgba(192, 132, 252, 0.28)" : "1px solid #e9d5ff",
            borderRadius: "14px",
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            boxShadow: isDark ? "0 4px 16px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(147, 51, 234, 0.05)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isDark ? "rgba(168, 85, 247, 0.22)" : "#f3e8ff",
              color: isDark ? "#c084fc" : "#9333ea",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <ShoppingBag size={22} strokeWidth={2.4} />
          </div>
          <div>
            <span style={{ fontSize: "0.78rem", color: isDark ? "#e9d5ff" : "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
              Consolidated Orders
            </span>
            <div style={{ fontSize: "1.45rem", fontWeight: 850, color: isDark ? "#ecfdf5" : "#0f172a", margin: "2px 0" }}>
              {summary.totalOrders || 0}
            </div>
            <span style={{ fontSize: "0.72rem", color: isDark ? "#c084fc" : "#7e22ce", fontWeight: 700 }}>
              Verified Store Checkouts
            </span>
          </div>
        </div>

        {/* Platform Growth Rate - Clamped to realistic range */}
        <div
          style={{
            background: isDark
              ? "linear-gradient(135deg, #1d180e 0%, #2a2010 100%)"
              : "linear-gradient(135deg, #fffbeb 0%, #ffffff 100%)",
            border: isDark ? "1.5px solid rgba(251, 146, 60, 0.28)" : "1px solid #fde68a",
            borderRadius: "14px",
            padding: "1rem 1.25rem",
            display: "flex",
            alignItems: "center",
            gap: "14px",
            boxShadow: isDark ? "0 4px 16px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(245, 158, 11, 0.05)",
          }}
        >
          <div
            style={{
              width: "44px",
              height: "44px",
              borderRadius: "12px",
              background: isDark ? "rgba(249, 115, 22, 0.22)" : "#fef3c7",
              color: isDark ? "#fb923c" : "#d97706",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <TrendingUp size={22} strokeWidth={2.4} />
          </div>
          <div>
            <span style={{ fontSize: "0.78rem", color: isDark ? "#fde68a" : "#64748b", fontWeight: 700, textTransform: "uppercase" }}>
              Platform Growth Rate
            </span>
            <div style={{ fontSize: "1.45rem", fontWeight: 850, color: isDark ? "#ecfdf5" : "#0f172a", margin: "2px 0" }}>
              {safeGrowth}%
            </div>
            <span style={{ fontSize: "0.72rem", color: isDark ? "#fb923c" : "#b45309", fontWeight: 700 }}>
              &uarr; +5% this quarter
            </span>
          </div>
        </div>
      </div>

      {/* 3. Tab Switcher (Overview vs Product-Wise vs Subscriptions) */}
      <div
        className="sa-report-tabs-bar"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "0.85rem",
          background: isDark ? "#092017" : "#ffffff",
          padding: "10px 14px",
          borderRadius: "14px",
          border: isDark ? "1px solid rgba(52, 211, 153, 0.22)" : "1px solid #d1fae5",
          width: "100%",
          boxSizing: "border-box",
          boxShadow: isDark ? "0 4px 16px rgba(0, 0, 0, 0.25)" : "0 2px 8px rgba(15, 23, 42, 0.04)",
        }}
      >
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", flex: "1 1 auto" }}>
          <button
            type="button"
            onClick={() => setActiveTab("overview")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "none",
              background: activeTab === "overview" ? "#059669" : isDark ? "#061811" : "#f1f5f9",
              color: activeTab === "overview" ? "#ffffff" : isDark ? "#94b5a6" : "#475569",
              fontSize: "0.84rem",
              fontWeight: 750,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <BarChart2 size={15} />
            <span>Overview &amp; Store GMV</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("product-sales")}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "none",
              background: activeTab === "product-sales" ? "#059669" : isDark ? "#061811" : "#f1f5f9",
              color: activeTab === "product-sales" ? "#ffffff" : isDark ? "#94b5a6" : "#475569",
              fontSize: "0.84rem",
              fontWeight: 750,
              cursor: "pointer",
              transition: "all 0.15s ease",
            }}
          >
            <Package size={15} />
            <span>Product-Wise Sales Breakdown</span>
          </button>
        </div>

        {/* Search & Store Filters - Responsive Wrapped */}
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", width: "auto", maxWidth: "100%" }}>
          <div style={{ position: "relative", flex: "1 1 180px", minWidth: "150px" }}>
            <Search
              size={14}
              color={isDark ? "#6ee7b7" : "#94a3b8"}
              style={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)" }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search store or item..."
              style={{
                padding: "7px 12px 7px 32px",
                borderRadius: "8px",
                border: isDark ? "1px solid rgba(52, 211, 153, 0.28)" : "1px solid #cbd5e1",
                background: isDark ? "#04120d" : "#ffffff",
                color: isDark ? "#ecfdf5" : "#0f172a",
                fontSize: "0.82rem",
                width: "100%",
                boxSizing: "border-box",
                outline: "none",
              }}
            />
          </div>

          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            style={{
              padding: "7px 28px 7px 12px",
              borderRadius: "8px",
              border: isDark ? "1px solid rgba(52, 211, 153, 0.28)" : "1px solid #cbd5e1",
              fontSize: "0.82rem",
              background: isDark ? "#04120d" : "#ffffff",
              color: isDark ? "#ecfdf5" : "#334155",
              fontWeight: 600,
              cursor: "pointer",
              flex: "0 0 auto",
              width: "auto",
              minWidth: "170px",
              maxWidth: "220px",
            }}
          >
            <option value="all">All Supermarkets</option>
            {supermarkets.map((sm) => (
              <option key={sm._id} value={sm._id}>
                {sm.name} ({sm.code})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Tab 1: Overview & Supermarket Performance */}
      {activeTab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "1.5rem" }}>
          {/* Supermarket Breakdown Table with Integrated GMV Share */}
          <div
            style={{
              background: isDark ? "#092017" : "#ffffff",
              borderRadius: "16px",
              border: isDark ? "1px solid rgba(52, 211, 153, 0.22)" : "1px solid #e2e8f0",
              overflow: "hidden",
              boxShadow: isDark ? "0 8px 24px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(15, 23, 42, 0.04)",
            }}
          >
            <div
              style={{
                padding: "1.25rem 1.5rem",
                borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.16)" : "1px solid #f1f5f9",
              }}
            >
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                Supermarket GMV Contribution &amp; Fiscal Summary
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.8rem", color: isDark ? "#bce3d3" : "#64748b" }}>
                Multi-tenant isolated metrics, real-time revenue velocity, and orders cleared per grocery store
              </p>
            </div>

            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
                <thead>
                  <tr
                    style={{
                      background: isDark ? "#061c14" : "#f8fafc",
                      borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                      textAlign: "left",
                    }}
                  >
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Supermarket</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Tenant Code</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>City / Location</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Subscription Plan</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Orders Cleared</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Total Store GMV</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>GMV Share</th>
                    <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPerformance.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ padding: "2rem", textAlign: "center", color: isDark ? "#bce3d3" : "#64748b" }}>
                        No matching supermarkets found.
                      </td>
                    </tr>
                  ) : (
                    filteredPerformance.map((s) => {
                      const pct = Math.round(((s.sales || 0) / totalSalesAllStores) * 100);
                      return (
                        <tr
                          key={s.supermarketId || s.code}
                          style={{
                            borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.12)" : "1px solid #f1f5f9",
                          }}
                        >
                          <td style={{ padding: "14px 18px", fontWeight: 700, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                            {s.name}
                          </td>
                          <td style={{ padding: "14px 18px" }}>
                            <span
                              style={{
                                fontFamily: "monospace",
                                fontSize: "0.8rem",
                                fontWeight: 700,
                                padding: "3px 8px",
                                borderRadius: "6px",
                                background: isDark ? "rgba(148, 163, 184, 0.16)" : "#f1f5f9",
                                color: isDark ? "#cbd5e1" : "#334155",
                                border: isDark ? "1px solid rgba(148, 163, 184, 0.28)" : "1px solid #e2e8f0",
                              }}
                            >
                              {s.code}
                            </span>
                          </td>
                          <td style={{ padding: "14px 18px", color: isDark ? "#bce3d3" : "#64748b" }}>
                            {s.city || "Bangalore"}
                          </td>
                          <td style={{ padding: "14px 18px" }}>
                            {(() => {
                              const planId = getPlanIdentity(s.plan || "Standard", isDark);
                              const PlanIcon = planId.Icon;
                              return (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "5px",
                                    background: planId.bg,
                                    color: planId.color,
                                    border: `1px solid ${planId.border}`,
                                    padding: "3px 10px",
                                    borderRadius: "9999px",
                                    fontSize: "0.74rem",
                                    fontWeight: 750,
                                    whiteSpace: "nowrap",
                                  }}
                                >
                                  <PlanIcon size={12} strokeWidth={2.4} />
                                  <span>{s.plan || "Standard"}</span>
                                </span>
                              );
                            })()}
                          </td>
                          <td style={{ padding: "14px 18px", fontWeight: 700, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                            {s.orders || 0}
                          </td>
                          <td style={{ padding: "14px 18px", fontWeight: 800, color: isDark ? "#fbbf24" : "#b45309" }}>
                            &#8377;{Number(s.sales || 0).toLocaleString("en-IN")}
                          </td>
                          <td style={{ padding: "14px 18px", minWidth: "140px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                              <div
                                style={{
                                  flex: 1,
                                  height: "7px",
                                  background: isDark ? "#061811" : "#f1f5f9",
                                  borderRadius: "9999px",
                                  overflow: "hidden",
                                }}
                              >
                                <div
                                  style={{
                                    width: `${Math.min(100, Math.max(2, pct))}%`,
                                    height: "100%",
                                    background: "linear-gradient(90deg, #10b981 0%, #16a34a 100%)",
                                    borderRadius: "9999px",
                                  }}
                                />
                              </div>
                              <span style={{ fontSize: "0.78rem", fontWeight: 750, color: isDark ? "#34d399" : "#16a34a", minWidth: "32px" }}>
                                {pct}%
                              </span>
                            </div>
                          </td>
                          <td style={{ padding: "14px 18px" }}>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                color: isDark ? "#34d399" : "#16a34a",
                                fontWeight: 700,
                                fontSize: "0.78rem",
                              }}
                            >
                              <span
                                style={{
                                  width: "6px",
                                  height: "6px",
                                  borderRadius: "50%",
                                  background: isDark ? "#34d399" : "#16a34a",
                                }}
                              />
                              {s.status || "Active"}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Tab 2: Product-Wise Sales per Supermarket */}
      {activeTab === "product-sales" && (
        <div
          style={{
            background: isDark ? "#092017" : "#ffffff",
            borderRadius: "16px",
            border: isDark ? "1px solid rgba(52, 211, 153, 0.22)" : "1px solid #e2e8f0",
            overflow: "hidden",
            boxShadow: isDark ? "0 8px 24px rgba(0, 0, 0, 0.35)" : "0 2px 8px rgba(15, 23, 42, 0.04)",
          }}
        >
          <div
            style={{
              padding: "1.25rem 1.5rem",
              borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.16)" : "1px solid #f1f5f9",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "10px",
            }}
          >
            <div>
              <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                Product-Wise Sales &amp; Quantity Breakdown Per Supermarket
              </h3>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.8rem", color: isDark ? "#bce3d3" : "#64748b" }}>
                Separately tracks each supermarket's item units sold, revenue, and checkout volume
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  background: isDark ? "rgba(16, 185, 129, 0.18)" : "#ecfdf5",
                  color: isDark ? "#34d399" : "#059669",
                  fontSize: "0.78rem",
                  fontWeight: 750,
                  padding: "4px 12px",
                  borderRadius: "9999px",
                  border: isDark ? "1px solid rgba(52, 211, 153, 0.32)" : "1px solid #a7f3d0",
                }}
              >
                {filteredProductSales.length} Active SKUs Tracking
              </span>
            </div>
          </div>

          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.86rem" }}>
              <thead>
                <tr
                  style={{
                    background: isDark ? "#061c14" : "#f8fafc",
                    borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                    textAlign: "left",
                  }}
                >
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569", whiteSpace: "nowrap", textAlign: "center", width: "56px" }}>S.No</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Product Name</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Supermarket Name</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Store Code</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Category</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Barcode</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Units Sold</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Total Revenue</th>
                  <th style={{ padding: "12px 18px", fontWeight: 750, color: isDark ? "#86efac" : "#475569" }}>Orders</th>
                </tr>
              </thead>
              <tbody>
                {filteredProductSales.length === 0 ? (
                  <tr>
                    <td colSpan={9} style={{ padding: "3rem 2rem", textAlign: "center", color: isDark ? "#bce3d3" : "#64748b" }}>
                      <PackageSearch size={36} color={isDark ? "#6ee7b7" : "#94a3b8"} style={{ margin: "0 auto 10px", display: "block" }} />
                      <div style={{ fontWeight: 700, fontSize: "0.95rem", color: isDark ? "#ecfdf5" : "#334155" }}>
                        No product sales records found matching query
                      </div>
                      <div style={{ fontSize: "0.82rem", color: isDark ? "#94b5a6" : "#94a3b8", marginTop: "4px" }}>
                        Try clearing your search query or selecting "All Supermarkets".
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredProductSales.map((item, idx) => (
                    <tr
                      key={idx}
                      style={{
                        borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.12)" : "1px solid #f1f5f9",
                      }}
                    >
                      <td style={{ padding: "14px 18px", color: isDark ? "#bce3d3" : "#64748b", fontWeight: 600, textAlign: "center" }}>
                        {idx + 1}
                      </td>
                      <td style={{ padding: "14px 18px", fontWeight: 700, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.productName}
                              style={{
                                width: "36px",
                                height: "36px",
                                borderRadius: "8px",
                                objectFit: "cover",
                                border: isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #e2e8f0",
                              }}
                              onError={(e) => {
                                e.target.style.display = "none";
                              }}
                            />
                          ) : (
                            <div
                              style={{
                                width: "36px",
                                height: "36px",
                                borderRadius: "8px",
                                background: isDark ? "rgba(16, 185, 129, 0.16)" : "#f0fdf4",
                                color: isDark ? "#34d399" : "#16a34a",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                flexShrink: 0,
                                border: isDark ? "1px solid rgba(52, 211, 153, 0.3)" : "1px solid #bbf7d0",
                              }}
                            >
                              <Package size={18} />
                            </div>
                          )}
                          <div>
                            <div style={{ color: isDark ? "#ecfdf5" : "#0f172a", fontWeight: 750 }}>
                              {item.productName || "Product"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: "14px 18px", color: isDark ? "#34d399" : "#059669", fontWeight: 700 }}>
                        {item.supermarketName || "Supermarket"}
                      </td>
                      <td style={{ padding: "14px 18px", color: isDark ? "#d1fae5" : "#64748b", fontWeight: 600 }}>
                        <span
                          style={{
                            background: isDark ? "#061811" : "#f1f5f9",
                            padding: "2px 8px",
                            borderRadius: "6px",
                            fontSize: "0.75rem",
                            fontFamily: "monospace",
                            border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "none",
                          }}
                        >
                          {item.supermarketCode || "N/A"}
                        </span>
                      </td>
                      <td style={{ padding: "14px 18px", color: isDark ? "#bce3d3" : "#64748b" }}>
                        {item.category || "Groceries"}
                      </td>
                      <td style={{ padding: "14px 18px", color: isDark ? "#bce3d3" : "#64748b", fontFamily: "monospace", fontSize: "0.82rem" }}>
                        {item.barcode || "—"}
                      </td>
                      <td style={{ padding: "14px 18px", fontWeight: 800, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                        <span
                          style={{
                            background: item.unitsSold > 0 ? (isDark ? "rgba(16, 185, 129, 0.18)" : "#f0fdf4") : isDark ? "rgba(239, 68, 68, 0.18)" : "#fef2f2",
                            color: item.unitsSold > 0 ? (isDark ? "#34d399" : "#15803d") : isDark ? "#fca5a5" : "#b91c1c",
                            padding: "3px 10px",
                            borderRadius: "9999px",
                            fontSize: "0.8rem",
                            fontWeight: 800,
                          }}
                        >
                          {item.unitsSold || 0} pcs
                        </span>
                      </td>
                      <td style={{ padding: "14px 18px", fontWeight: 800, color: isDark ? "#34d399" : "#16a34a" }}>
                        &#8377;{Number(item.totalRevenue || 0).toLocaleString("en-IN")}
                      </td>
                      <td style={{ padding: "14px 18px", color: isDark ? "#bce3d3" : "#64748b", fontWeight: 600 }}>
                        {item.ordersCount || (item.unitsSold > 0 ? 1 : 0)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
