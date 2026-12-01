import React, { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import Header from "../components/Header";
import { useTheme } from "../context/ThemeContext";
import "./AdminLayout.css";

// Resilient Error Boundary to prevent any white screen crashes
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Supermarket Admin layout caught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      const isDark = this.props.theme === "dark";
      return (
        <div
          style={{
            padding: "48px 32px",
            textAlign: "center",
            background: isDark ? "#0b1b3a" : "#FFFFFF",
            border: isDark ? "1px solid rgba(59, 130, 246, 0.25)" : "1px solid #E2E8F0",
            borderRadius: "20px",
            boxShadow: isDark ? "0 8px 28px rgba(0, 0, 0, 0.45)" : "0 6px 24px rgba(0,0,0,0.04)",
            margin: "24px 0",
          }}
        >
          <div
            style={{
              width: "50px",
              height: "50px",
              borderRadius: "50%",
              background: isDark ? "rgba(220, 38, 38, 0.2)" : "#FEE2E2",
              color: isDark ? "#fca5a5" : "#EF4444",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px",
              fontSize: "24px",
            }}
          >
            ⚠️
          </div>
          <h2 style={{ color: isDark ? "#eff6ff" : "#0F172A", margin: "0 0 8px 0", fontSize: "20px", fontWeight: "800" }}>
            Workspace Refresh Required
          </h2>
          <p style={{ color: isDark ? "#93c5fd" : "#64748B", margin: "0 0 20px 0", fontSize: "14px" }}>
            {this.state.error?.message || "A temporary rendering issue occurred in this section."}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{
              background: "#1455D9",
              color: "#FFFFFF",
              border: "none",
              padding: "10px 24px",
              borderRadius: "12px",
              fontWeight: "700",
              cursor: "pointer",
              boxShadow: "0 4px 14px rgba(20,85,217,0.3)",
            }}
          >
            Reload Section
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function AdminLayout() {
  const { storeAdminTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const handleToggleMenu = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 1024) {
      setSidebarOpen((prev) => !prev);
    } else {
      setSidebarCollapsed((prev) => !prev);
    }
  };

  return (
    <div className="admin-app-container" data-theme={storeAdminTheme}>
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Deep Navy Left Sidebar matching reference */}
      <Sidebar
        isOpen={sidebarOpen}
        isCollapsed={sidebarCollapsed}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Right Main Column: Top Header + Content Canvas */}
      <div className={`admin-main-wrapper ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <Header onMenuClick={handleToggleMenu} />
        <main className="admin-main-canvas">
          <ErrorBoundary theme={storeAdminTheme}>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}
