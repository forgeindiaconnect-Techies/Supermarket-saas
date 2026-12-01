import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  PackageSearch,
  Building2,
  Search,
  Filter,
  Download,
  Printer,
  TrendingUp,
  Boxes,
  DollarSign,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import "./SuperAdmin.css";

// Offline fallback matrix demonstrating the user's exact requirement:
// "For example, if one supermarket sells 50 apples, the dashboard should display the supermarket name and the apple sales count separately."
const DEMO_PRODUCT_SALES = [];

const CATEGORIES = [
  "All Categories",
  "Fruits & Vegetables",
  "Beverages",
  "Snacks",
  "Dairy",
  "Groceries",
  "Household",
  "Personal Care",
];

export default function ProductWiseSalesReport() {
  const { supermarkets } = useAuth();
  const { superAdminTheme } = useTheme();
  const isDark = superAdminTheme === "dark";
  const [salesData, setSalesData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedStore, setSelectedStore] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [search, setSearch] = useState("");

  const fetchProductSales = async () => {
    try {
      setLoading(true);
      const params = {};
      if (selectedStore !== "all") params.supermarketId = selectedStore;
      if (selectedCategory !== "All Categories") params.category = selectedCategory;
      if (search.trim()) params.search = search.trim();

      const res = await API.get("/super-admin/product-sales", { params });
      const list = res.data?.productSales || res.data?.sales || [];
      if (Array.isArray(list)) {
        setSalesData(list);
      } else {
        setSalesData([]);
      }
    } catch (err) {
      console.warn("Product sales fetch notice:", err.message);
      setSalesData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProductSales();
  }, [selectedStore, selectedCategory]);

  // Client filtering
  const filteredSales = salesData.filter((item) => {
    const matchStore = selectedStore === "all" || item.supermarketId === selectedStore || item.supermarketCode === selectedStore;
    const matchCat = selectedCategory === "All Categories" || item.category === selectedCategory;
    const matchSearch =
      (item.productName || "").toLowerCase().includes(search.toLowerCase()) ||
      (item.supermarketName || "").toLowerCase().includes(search.toLowerCase()) ||
      (item.supermarketCode || "").toLowerCase().includes(search.toLowerCase()) ||
      (item.barcode || "").includes(search);

    return matchStore && matchCat && matchSearch;
  });

  // Calculate totals
  const totalUnits = filteredSales.reduce((acc, curr) => acc + (curr.unitsSold || 0), 0);
  const totalRevenue = filteredSales.reduce((acc, curr) => acc + (curr.totalRevenue || 0), 0);

  // Top product across stores dynamically
  const topProduct = salesData.length > 0
    ? [...salesData].sort((a, b) => (b.unitsSold || 0) - (a.unitsSold || 0))[0]
    : null;
  const topProductName = topProduct?.productName || "Top Grocery Item";
  const storesForTopProduct = topProduct
    ? salesData.filter((s) => s.productName === topProduct.productName)
    : [];

  // Export CSV handler
  const handleExportCSV = () => {
    if (filteredSales.length === 0) return;
    const headers = ["Supermarket Name", "Branch Code", "Product Name", "Category", "Barcode", "Units Sold", "Unit Price", "Total Revenue"];
    const rows = filteredSales.map((item) => [
      `"${item.supermarketName || ""}"`,
      `"${item.supermarketCode || ""}"`,
      `"${item.productName || ""}"`,
      `"${item.category || ""}"`,
      `"${item.barcode || ""}"`,
      item.unitsSold || 0,
      item.avgUnitPrice || 0,
      item.totalRevenue || 0,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Product_Sales_Matrix_Report_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="sa-page-container">
      {/* 1. Page Header */}
      <div className="sa-page-header">
        <div className="sa-page-header-content">
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span className="sa-badge plan">SaaS Analytics Matrix</span>
            <span style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>Multi-Store Itemized Breakdown</span>
          </div>
          <h1>Supermarket Product-Wise Sales Report</h1>
          <p>
            Centralized matrix displaying each supermarket's name alongside its individual product units sold and generated revenue.
          </p>
        </div>

        <div className="sa-page-header-actions">
          <button
            type="button"
            className="sa-btn-primary"
            onClick={handleExportCSV}
          >
            <Download size={15} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 2. Apple Sales Spotlight Banner (User's Exact Example) */}
      <div
        style={{
          background: isDark
            ? "linear-gradient(135deg, #09271c, #061c14)"
            : "linear-gradient(135deg, #ecfdf5, #f0fdf4)",
          border: isDark ? "1.5px solid rgba(52, 211, 153, 0.28)" : "1.5px solid #86efac",
          borderRadius: "16px",
          padding: "1.25rem 1.5rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: isDark ? "rgba(16, 185, 129, 0.18)" : "#dcfce7",
              border: isDark ? "1px solid rgba(52, 211, 153, 0.3)" : "1px solid #86efac",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "24px",
              boxShadow: isDark ? "0 4px 12px rgba(0, 0, 0, 0.3)" : "0 2px 8px rgba(16, 185, 129, 0.12)",
              flexShrink: 0,
            }}
          >
            🔥
          </div>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: isDark ? "#ecfdf5" : "#064e3b", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "420px" }} title={topProductName}>
              Store-Wise Spotlight: {topProductName}
            </h3>
            <span style={{ fontSize: "12.5px", color: isDark ? "#86efac" : "#047857", opacity: isDark ? 0.8 : 1 }}>
              Individually tracked units sold per supermarket tenant
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
          {storesForTopProduct.length === 0 ? (
            <div
              style={{
                background: isDark ? "#092017" : "#ffffff",
                padding: "8px 16px",
                borderRadius: "10px",
                border: isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #a7f3d0",
              }}
            >
              <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#34d399" : "#059669", display: "block" }}>
                Multi-Tenant Tracking
              </span>
              <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "2px" }}>
                <strong style={{ fontSize: "1.25rem", color: isDark ? "#ecfdf5" : "#0f172a" }}>0</strong>
                <span style={{ fontSize: "12px", color: isDark ? "#86efac" : "#64748b", opacity: 0.85 }}>units sold</span>
              </div>
            </div>
          ) : (
            storesForTopProduct.slice(0, 3).map((st, i) => (
              <div
                key={st.supermarketCode || i}
                style={{
                  background: isDark ? "#092017" : "#ffffff",
                  padding: "8px 16px",
                  borderRadius: "10px",
                  border: isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #a7f3d0",
                  minWidth: "150px",
                }}
              >
                <span
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    color: isDark ? (i === 0 ? "#34d399" : i === 1 ? "#6ee7b7" : "#a7f3d0") : "#059669",
                    display: "block",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    maxWidth: "180px",
                  }}
                  title={st.supermarketName}
                >
                  {st.supermarketName} ({st.supermarketCode})
                </span>
                <div style={{ display: "flex", alignItems: "baseline", gap: "6px", marginTop: "2px" }}>
                  <strong style={{ fontSize: "1.25rem", color: isDark ? "#ecfdf5" : "#0f172a" }}>{st.unitsSold || 0}</strong>
                  <span style={{ fontSize: "12px", color: isDark ? "#86efac" : "#64748b", opacity: 0.85 }}>units sold</span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 3. KPI Summary Ribbon */}
      <section className="sa-kpi-grid">
        <div className="sa-kpi-card">
          <div className="sa-kpi-icon-pill blue">
            <Boxes size={22} />
          </div>
          <div className="sa-kpi-details">
            <h3 className="sa-kpi-number">{totalUnits}</h3>
            <span className="sa-kpi-label">Total Units Dispensed</span>
          </div>
        </div>

        <div className="sa-kpi-card">
          <div className="sa-kpi-icon-pill green">
            <DollarSign size={22} />
          </div>
          <div className="sa-kpi-details">
            <h3 className="sa-kpi-number">&#8377;{Number(totalRevenue).toLocaleString("en-IN")}</h3>
            <span className="sa-kpi-label">Itemized Platform GMV</span>
          </div>
        </div>

        <div className="sa-kpi-card">
          <div className="sa-kpi-icon-pill purple">
            <Building2 size={22} />
          </div>
          <div className="sa-kpi-details">
            <h3 className="sa-kpi-number">
              {selectedStore === "all" ? supermarkets.length : 1}
            </h3>
            <span className="sa-kpi-label">Filtered Supermarket(s)</span>
          </div>
        </div>

        <div className="sa-kpi-card">
          <div className="sa-kpi-icon-pill amber">
            <PackageSearch size={22} />
          </div>
          <div className="sa-kpi-details">
            <h3 className="sa-kpi-number">{filteredSales.length}</h3>
            <span className="sa-kpi-label">Distinct Item Records</span>
          </div>
        </div>
      </section>

      {/* 4. Table Filter Toolbar */}
      <div className="sa-section-card">
        <div className="sa-filter-bar">
          <div className="sa-search-input-wrap">
            <Search size={17} className="sa-search-icon" />
            <input
              type="text"
              className="sa-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search product name, supermarket name or barcode..."
            />
          </div>

          <div className="sa-filter-controls">
            {/* Filter by Supermarket */}
            <select
              className="sa-select-input"
              value={selectedStore}
              onChange={(e) => setSelectedStore(e.target.value)}
            >
              <option value="all">All Supermarkets ({supermarkets.length})</option>
              {supermarkets.map((store) => (
                <option key={store._id || store.code} value={store._id || store.code}>
                  {store.name} ({store.code})
                </option>
              ))}
            </select>

            {/* Filter by Category */}
            <select
              className="sa-select-input"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 5. Product-Wise Sales Matrix Table */}
        <div className="sa-table-wrapper" style={{ overflowX: "auto" }}>
          <table className="sa-data-table" style={{ width: "100%", minWidth: "1160px", tableLayout: "fixed" }}>
            <thead>
              <tr>
                <th style={{ width: "175px", padding: "12px 14px" }}>Supermarket Tenant</th>
                <th style={{ width: "100px", padding: "12px 14px" }}>Branch Code</th>
                <th style={{ width: "250px", padding: "12px 14px" }}>Product Item</th>
                <th style={{ width: "150px", padding: "12px 14px" }}>Category</th>
                <th style={{ width: "135px", padding: "12px 14px" }}>Barcode (EAN-13)</th>
                <th style={{ width: "110px", padding: "12px 14px", textAlign: "center" }}>Units Sold</th>
                <th style={{ width: "100px", padding: "12px 14px", textAlign: "right" }}>Unit Price</th>
                <th style={{ width: "130px", padding: "12px 14px", textAlign: "right" }}>Total Revenue (&#8377;)</th>
                <th style={{ width: "110px", padding: "12px 14px", textAlign: "center" }}>Shelf Stock</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: "center", padding: "2.5rem", color: isDark ? "#86efac" : "#64748b", opacity: isDark ? 0.78 : 1 }}>
                    No sales records matched your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredSales.map((item, idx) => {
                  const leafCategory = item.category?.includes(">")
                    ? item.category.split(">").pop().trim()
                    : (item.category || "Groceries");
                  return (
                    <tr
                      key={`${item.supermarketCode}-${item.productName}-${idx}`}
                      style={{
                        borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.12)" : "1px solid #f1f5f9",
                      }}
                    >
                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <div
                            style={{
                              width: "28px",
                              height: "28px",
                              borderRadius: "6px",
                              background: isDark ? "rgba(16, 185, 129, 0.18)" : "#ecfdf5",
                              color: isDark ? "#34d399" : "#059669",
                              border: isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #a7f3d0",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "11px",
                              fontWeight: 800,
                              flexShrink: 0,
                            }}
                          >
                            {item.supermarketCode ? item.supermarketCode.slice(0, 3) : "SM"}
                          </div>
                          <span
                            style={{
                              color: isDark ? "#ecfdf5" : "#0f172a",
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              fontSize: "0.85rem",
                            }}
                            title={item.supermarketName}
                          >
                            {item.supermarketName}
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: "12px 14px" }}>
                        <span className="sa-code-pill" style={{ fontFamily: "ui-monospace, monospace", fontSize: "11.5px" }}>
                          {item.supermarketCode}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          {item.imageUrl && item.imageUrl.trim() ? (
                            <img
                              src={item.imageUrl.trim()}
                              alt={item.productName}
                              referrerPolicy="no-referrer"
                              style={{ width: "32px", height: "32px", borderRadius: "6px", objectFit: "cover", flexShrink: 0 }}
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
                              display: item.imageUrl && item.imageUrl.trim() ? "none" : "flex",
                              width: "32px",
                              height: "32px",
                              borderRadius: "6px",
                              background: isDark ? "rgba(16, 185, 129, 0.15)" : "#f0fdf4",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "13px",
                              flexShrink: 0,
                            }}
                          >
                            📦
                          </div>
                          <span
                            style={{
                              fontWeight: 650,
                              color: isDark ? "#ecfdf5" : "#0f172a",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              fontSize: "0.86rem",
                            }}
                            title={item.productName}
                          >
                            {item.productName}
                          </span>
                        </div>
                      </td>

                      <td style={{ padding: "12px 14px" }}>
                        <span
                          style={{
                            fontSize: "11.5px",
                            color: isDark ? "#a7f3d0" : "#047857",
                            background: isDark ? "rgba(6, 40, 26, 0.75)" : "#ecfdf5",
                            border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #a7f3d0",
                            padding: "3px 8px",
                            borderRadius: "6px",
                            fontWeight: 600,
                            display: "inline-block",
                            maxWidth: "135px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={item.category || "Groceries"}
                        >
                          {leafCategory}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px" }}>
                        <span style={{ fontFamily: "ui-monospace, monospace", fontSize: "12px", color: isDark ? "#86efac" : "#475569", opacity: isDark ? 0.85 : 1, letterSpacing: "0.02em" }}>
                          {item.barcode || "2001928374920"}
                        </span>
                      </td>

                      {/* UNITS SOLD - Explicitly highlighted */}
                      <td style={{ padding: "12px 14px", textAlign: "center" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            gap: "4px",
                            padding: "3px 10px",
                            background: isDark ? "rgba(16, 185, 129, 0.18)" : "#dcfce7",
                            color: isDark ? "#6ee7b7" : "#15803d",
                            border: isDark ? "1px solid rgba(52, 211, 153, 0.35)" : "1px solid #86efac",
                            borderRadius: "8px",
                            fontWeight: 800,
                            fontSize: "13px",
                            minWidth: "72px",
                          }}
                        >
                          {item.unitsSold} units
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", textAlign: "right" }}>
                        <span style={{ color: isDark ? "#a7f3d0" : "#475569", fontWeight: 600, fontSize: "0.85rem" }}>
                          &#8377;{Number(item.avgUnitPrice || 0).toLocaleString("en-IN")}
                        </span>
                      </td>

                      <td style={{ padding: "12px 14px", textAlign: "right" }}>
                        <strong style={{ color: isDark ? "#ecfdf5" : "#059669", fontSize: "0.92rem", fontWeight: 800 }}>
                          &#8377;{Number(item.totalRevenue || 0).toLocaleString("en-IN")}
                        </strong>
                      </td>

                      <td style={{ padding: "12px 14px", textAlign: "center" }}>
                        <span
                          className={`sa-badge ${
                            item.stockStatus === "Low Stock" ? "suspended" : "active"
                          }`}
                          style={{ fontSize: "0.72rem", padding: "3px 8px" }}
                        >
                          {item.remainingStock ? `${item.remainingStock} left` : "Available"}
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
  );
}

