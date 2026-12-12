import React from "react";
import { NavLink, useLocation, Link } from "react-router-dom";
import {
  Home,
  Package,
  PlusCircle,
  Camera,
  Boxes,
  Barcode,
  ShoppingCart,
  Users,
  BarChart2,
  Settings,
  MessageSquare,
  LogOut,
  X,
  Truck,
  Store,
  Building2,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";

// 9 Primary Navigation Tabs in strict Title Case
const navItems = [
  { path: "/admin", label: "Dashboard", icon: Home, end: true },
  { path: "/admin/products", label: "Products", icon: Package },
  { path: "/admin/add-product", label: "Add Product", icon: PlusCircle },
  { path: "/admin/scan-enter", label: "Scan & Enter", icon: Camera },
  { path: "/admin/inventory", label: "Inventory", icon: Boxes },
  { path: "/admin/barcodes", label: "Barcodes", icon: Barcode },
  { path: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { path: "/admin/customers", label: "Offline Customers", icon: Users },
  { path: "/admin/branches", label: "Branches", icon: Building2 },
  { path: "/admin/complaints", label: "Customer Complaints", icon: AlertTriangle },
  { path: "/admin/reports", label: "Reports", icon: BarChart2 },
  { path: "/admin/chat", label: "Super Admin Chat", icon: MessageSquare },
  { path: "/admin/settings", label: "Settings", icon: Settings },
];

export default function Sidebar({ isOpen, isCollapsed, onClose }) {
  const location = useLocation();
  const { user, isSuperAdmin, currentSupermarket, logout } = useAuth();

  const storeName = currentSupermarket?.name || "GrocerEase";
  const storeSub = currentSupermarket?.code
    ? `${currentSupermarket.code} • ${currentSupermarket.city || "Store"}`
    : "Smart Supermarket";
  const storeLogo = currentSupermarket?.logoUrl;
  const storeTagline = currentSupermarket?.tagline || "Smart Shopping";

  // Purchase Availability Configuration
  const isOnlineDelivery = Boolean(
    currentSupermarket?.onlineDeliveryAvailable ??
    (currentSupermarket?.onlineAvailable && !currentSupermarket?.offlineAvailable)
  );
  const isSelfPickup = Boolean(
    currentSupermarket?.selfPickupAvailable ??
    currentSupermarket?.offlineAvailable
  );

  // Exact Sidebar Visibility Matrix:
  // - Online Delivery only: Show Delivery
  // - Self Pickup only: Show Delivery and Pickup (because Self Pickup offers both Doorstep Delivery & Store Collection)
  // - Both enabled: Show Delivery and Pickup
  // - Both disabled: Neither tab shown
  const showDelivery = isOnlineDelivery || isSelfPickup;
  const showPickup = isSelfPickup;

  const isBranchManager = user?.role === "STORE_MANAGER";
  const isBranchUser = user?.role === "BRANCH_USER";
  const MANAGER_RESTRICTED_PATHS = ["/admin/add-product", "/admin/branches", "/admin/chat", "/admin/settings"];
  const BRANCH_USER_RESTRICTED_PATHS = ["/admin/branches", "/admin/chat", "/admin/settings"];

  // Build dynamic navigation items
  const dynamicNavItems = [];
  navItems.forEach((item) => {
    if (isBranchManager && MANAGER_RESTRICTED_PATHS.includes(item.path)) {
      return;
    }
    if (isBranchUser && BRANCH_USER_RESTRICTED_PATHS.includes(item.path)) {
      return;
    }
    dynamicNavItems.push(item);
    if (item.path === "/admin/orders") {
      if (showDelivery) {
        dynamicNavItems.push({
          path: "/admin/delivery",
          label: "Delivery",
          icon: Truck,
        });
      }
      if (showPickup) {
        dynamicNavItems.push({
          path: "/admin/pickup",
          label: "Pickup",
          icon: Store,
        });
      }
    }
  });

  return (
    <aside className={`admin-sidebar ${isOpen ? "open" : ""} ${isCollapsed ? "collapsed" : ""}`}>
      {/* 1. Dynamic Supermarket Brand Header */}
      <div className="sidebar-brand-header">
        <Link to="/admin" className="sidebar-brand-link" onClick={onClose} title={`${storeName} (${storeSub})`}>
          <div className="sidebar-brand-icon">
            {storeLogo ? (
              <img
                src={storeLogo}
                alt={storeName}
                style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "8px" }}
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
                display: storeLogo ? "none" : "flex",
                width: "100%",
                height: "100%",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                color: "#ffffff",
                fontSize: "14px",
              }}
            >
              {storeName ? storeName[0].toUpperCase() : <ShoppingCart size={18} color="#FFFFFF" strokeWidth={2.4} />}
            </div>
          </div>
          <div className="sidebar-brand-text">
            <h2 className="sidebar-brand-title" style={{ maxWidth: "140px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {storeName}
            </h2>
            <span className="sidebar-brand-sub">{storeSub}</span>
          </div>
        </Link>
        <button
          type="button"
          className="sidebar-mobile-close"
          onClick={onClose}
          aria-label="Close menu"
        >
          <X size={16} />
        </button>
      </div>

      {/* 2. Dynamic Navigation Items */}
      <style>{`
        .sidebar-nav a.active,
        .sidebar-nav .active {
          background: linear-gradient(135deg, #2563eb, #1d4ed8) !important;
          color: #ffffff !important;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.35) !important;
        }
      `}</style>
      <nav className="sidebar-nav">
        {dynamicNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.end
            ? location.pathname === "/admin" || location.pathname === "/admin/"
            : location.pathname.startsWith(item.path);

          return (
            <NavLink
              key={item.path}
              to={item.path}
              style={({ isActive: active }) =>
                active
                  ? {
                      background: "linear-gradient(135deg, #2563eb, #1d4ed8)",
                      color: "#ffffff",
                      boxShadow: "0 4px 12px rgba(37, 99, 235, 0.35)",
                    }
                  : undefined
              }
              end={item.end}
              onClick={onClose}
              className={`nav-item ${isActive ? "active" : ""}`}
            >
              <div className="nav-icon-wrap">
                <Icon size={17} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* 3. Compact Bottom Store Info Card (No Image) */}
      <div className="sidebar-promo-wrap">
        <div className="sidebar-store-card">
          <div className="store-card-text">
            <h4 className="store-card-heading" style={{ maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {storeName}
            </h4>
            <p className="store-card-sub">{currentSupermarket?.city ? `${currentSupermarket.city} Branch` : "Active Supermarket"}</p>
            <span className="store-card-script">{storeTagline}</span>
          </div>
        </div>

        {/* Logout Button */}
        <button
          type="button"
          className="nav-item sidebar-logout-btn"
          onClick={logout}
          title="Sign out of Admin Portal"
        >
          <div className="nav-icon-wrap">
            <LogOut size={16} strokeWidth={2.2} />
          </div>
          <span className="nav-label">Logout</span>
        </button>

        <div className="sidebar-version-pill">
          <span>{storeName} &bull; {currentSupermarket?.code || "Portal"}</span>
        </div>
      </div>
    </aside>
  );
}
