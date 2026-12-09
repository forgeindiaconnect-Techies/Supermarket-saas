import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Building2,
  PlusCircle,
  Search,
  Filter,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Lock,
  UserCheck,
  Trash2,
  Edit,
  Eye,
  EyeOff,
  Copy,
  Check,
  X,
  RefreshCw,
  Sparkles,
  Mail,
  Globe,
  Sliders,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import "./SuperAdmin.css";

export default function SupermarketsManagement() {
  const navigate = useNavigate();
  const { supermarkets, currentSupermarket, switchSupermarket, loadSupermarkets, deleteSupermarketById } = useAuth();
  const { superAdminTheme } = useTheme();
  const isDark = superAdminTheme === "dark";

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [selectedStoreForReset, setSelectedStoreForReset] = useState(null);
  const [newPasswordValue, setNewPasswordValue] = useState("StoreAdmin@123");
  const [showPasswordMap, setShowPasswordMap] = useState({});

  // Delete Supermarket States
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [selectedStoreForDelete, setSelectedStoreForDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Availability Modal States (Super Admin Online/Offline configuration)
  const [isAvailabilityModalOpen, setIsAvailabilityModalOpen] = useState(false);
  const [selectedStoreForAvailability, setSelectedStoreForAvailability] = useState(null);
  const [onlineAvailForm, setOnlineAvailForm] = useState(true);
  const [offlineAvailForm, setOfflineAvailForm] = useState(true);
  const [savingAvailability, setSavingAvailability] = useState(false);

  const handleOpenAvailabilityModal = (store) => {
    setSelectedStoreForAvailability(store);
    setOnlineAvailForm(
      store.onlineDeliveryAvailable !== undefined && store.onlineDeliveryAvailable !== null
        ? Boolean(store.onlineDeliveryAvailable)
        : (store.onlineAvailable !== undefined && store.onlineAvailable !== null ? Boolean(store.onlineAvailable) : true)
    );
    setOfflineAvailForm(
      store.selfPickupAvailable !== undefined && store.selfPickupAvailable !== null
        ? Boolean(store.selfPickupAvailable)
        : (store.offlineAvailable !== undefined && store.offlineAvailable !== null ? Boolean(store.offlineAvailable) : true)
    );
    setIsAvailabilityModalOpen(true);
  };

  const handleSaveAvailability = async (e) => {
    if (e) e.preventDefault();
    if (!selectedStoreForAvailability) return;
    try {
      setSavingAvailability(true);
      const storeId = selectedStoreForAvailability._id || selectedStoreForAvailability.code;
      const res = await API.put(`/super-admin/supermarkets/${storeId}/availability`, {
        onlineDeliveryAvailable: onlineAvailForm,
        selfPickupAvailable: offlineAvailForm,
        onlineAvailable: onlineAvailForm || offlineAvailForm,
        offlineAvailable: offlineAvailForm,
      });
      if (res.data?.success) {
        showToast(`✓ Availability updated for "${selectedStoreForAvailability.name}": Online Delivery is ${onlineAvailForm ? 'Available' : 'Disabled'}, Self Pickup is ${offlineAvailForm ? 'Available' : 'Disabled'}`);
        setIsAvailabilityModalOpen(false);
        if (loadSupermarkets) await loadSupermarkets();
        window.dispatchEvent(new Event("grocerease_storage_updated"));
      } else {
        showToast(`⚠️ ${res.data?.message || 'Failed to update availability.'}`);
      }
    } catch (err) {
      showToast(`⚠️ Update error: ${err.response?.data?.message || err.message}`);
    } finally {
      setSavingAvailability(false);
    }
  };

  // Real-time synchronization via Socket.IO
  useEffect(() => {
    let socket;
    try {
      socket = io(SOCKET_URL, { transports: ["websocket", "polling"] });
      const refresh = () => loadSupermarkets();
      socket.on("supermarket:deleted", refresh);
      socket.on("supermarket:created", refresh);
      socket.on("supermarket:updated", refresh);
      socket.on("platform:stats_updated", refresh);
    } catch (_) {}
    return () => {
      if (socket) socket.disconnect();
    };
  }, [loadSupermarkets]);

  // Logo Edit Modal States
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);
  const [selectedStoreForLogo, setSelectedStoreForLogo] = useState(null);

  // Full Supermarket Edit Modal States
  const [editStoreModal, setEditStoreModal] = useState(null);
  const [editForm, setEditForm] = useState({
    name: "",
    ownerName: "",
    contactPerson: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    gstNumber: "",
    registeredBranchLimit: 1,
  });
  const [savingEdit, setSavingEdit] = useState(false);

  const handleOpenEditStore = (store) => {
    setEditStoreModal(store);
    setEditForm({
      name: store.name || "",
      ownerName: store.ownerName || "",
      contactPerson: store.contactPerson || "",
      email: store.email || "",
      phone: (store.phone || "").replace(/^\+91\s*/, ""),
      address: store.address || "",
      city: store.city || "",
      state: store.state || "",
      pincode: store.pincode || "",
      gstNumber: store.gstNumber || "",
      registeredBranchLimit: Number(store.registeredBranchLimit || store.branchesCount || 1),
    });
  };

  const handleSaveEditStore = async (e) => {
    e.preventDefault();
    if (!editStoreModal) return;
    try {
      setSavingEdit(true);
      const res = await API.put(`/super-admin/supermarkets/${editStoreModal._id || editStoreModal.code}`, editForm);
      if (res.data?.success) {
        showToast(`✅ "${editForm.name}" updated successfully!`);
        setEditStoreModal(null);
        loadSupermarkets();
      }
    } catch (err) {
      showToast(`⚠️ Update failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setSavingEdit(false);
    }
  };
  const [logoInputUrl, setLogoInputUrl] = useState("");
  const [logoPreviewError, setLogoPreviewError] = useState(false);
  const [isSavingLogo, setIsSavingLogo] = useState(false);
  const [sendingEmailId, setSendingEmailId] = useState(null);
  const logoFilePickerRef = React.useRef(null);

  // Send automated subscription notice email via Brevo SMTP
  const handleSendPlanEmail = async (store) => {
    const storeKey = store._id || store.code;
    if (sendingEmailId) return;
    try {
      setSendingEmailId(storeKey);
      showToast(`Dispatching automated subscription notice to ${store.name}...`);
      const res = await API.post(`/super-admin/supermarkets/${store._id}/send-plan-email`, {});
      if (res.data?.success) {
        showToast(res.data?.message || `✓ Subscription notice delivered to ${store.name}!`);
      } else {
        showToast(`⚠️ ${res.data?.message || "Failed to dispatch email."}`);
      }
    } catch (err) {
      showToast(`⚠️ Email dispatch failed: ${err.response?.data?.message || err.message}`);
    } finally {
      setSendingEmailId(null);
    }
  };

  // Helper: Extract actual image source if wrapped in Google Images search URLs
  const cleanAndExtractImageUrl = (raw) => {
    if (!raw) return "";
    let val = raw.trim();
    if (val.includes("imgurl=")) {
      try {
        const match = val.match(/[?&]imgurl=([^&]+)/i);
        if (match && match[1]) {
          val = decodeURIComponent(match[1]);
        }
      } catch (_) {}
    } else if (val.includes("google.") && val.includes("url=")) {
      try {
        const match = val.match(/[?&]url=([^&]+)/i);
        if (match && match[1] && (match[1].startsWith("http%3A") || match[1].startsWith("https%3A") || match[1].startsWith("http"))) {
          val = decodeURIComponent(match[1]);
        }
      } catch (_) {}
    }
    return val;
  };

  const handleOpenLogoModal = (store) => {
    setSelectedStoreForLogo(store);
    setLogoInputUrl(store.logoUrl || "");
    setLogoPreviewError(false);
    setIsLogoModalOpen(true);
  };

  const handleLogoFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast("Logo file must be smaller than 5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result;
      if (dataUrl) {
        setLogoInputUrl(dataUrl);
        setLogoPreviewError(false);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSaveLogo = async () => {
    if (!selectedStoreForLogo) return;
    try {
      setIsSavingLogo(true);
      const cleanUrl = cleanAndExtractImageUrl(logoInputUrl);
      const res = await API.put(`/super-admin/supermarkets/${selectedStoreForLogo._id}`, {
        logoUrl: cleanUrl,
      });
      if (res.data?.success) {
        showToast(`✓ Logo updated successfully for "${selectedStoreForLogo.name}"!`);
        setIsLogoModalOpen(false);
        await loadSupermarkets();
      } else {
        showToast(res.data?.message || "Failed to update logo.");
      }
    } catch (err) {
      showToast(err.response?.data?.message || err.message || "Failed to update logo.");
    } finally {
      setIsSavingLogo(false);
    }
  };

  // New Supermarket Form State
  const [formValues, setFormValues] = useState({
    name: "",
    code: "",
    tagline: "Smart Supermarket & Instant Gate Clearance",
    city: "Bangalore",
    address: "MG Road, Indiranagar",
    phone: "+91 98765 43210",
    email: "",
    adminName: "",
    adminUsername: "",
    adminPassword: "StoreAdmin@123",
    plan: "Enterprise",
    onlineAvailable: true,
    offlineAvailable: true,
  });
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const manualEditsRef = React.useRef({
    code: false,
    adminUsername: false,
    adminName: false,
    email: false,
  });

  // Auto-generate unique store code and admin defaults from name until user edits those fields manually
  const handleNameChange = (e) => {
    const val = e.target.value;
    const cleanAlpha = val.replace(/[^a-zA-Z0-9]/g, "");
    const nextCode = cleanAlpha
      ? "STR-" + cleanAlpha.slice(0, 4).toUpperCase() + Math.floor(10 + Math.random() * 90)
      : "";
    const nextUsername = val ? val.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 14) : "";
    setFormValues((prev) => ({
      ...prev,
      name: val,
      code: manualEditsRef.current.code ? prev.code : nextCode,
      adminUsername: manualEditsRef.current.adminUsername ? prev.adminUsername : nextUsername,
      adminName: manualEditsRef.current.adminName ? prev.adminName : (val ? `${val} Manager` : ""),
      email: manualEditsRef.current.email ? prev.email : (nextUsername ? `${nextUsername}@grocerease.store` : ""),
    }));
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  const copyToClipboard = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(""), 2000);
    showToast(`Copied: "${text}" to clipboard!`);
  };

  const togglePasswordVisibility = (id) => {
    setShowPasswordMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // View supermarket details in Registered Supermarkets (without redirecting to store admin)
  const handleViewDetails = (store) => {
    const storeId =
      store.code ||
      (store._id && !String(store._id).startsWith("store-real-") ? store._id : store.slug || store._id);
    navigate(`/super-admin/registered-supermarkets?store=${storeId}`);
  };

  // Handle Add Supermarket
  const handleCreateSupermarket = async (e) => {
    e.preventDefault();
    setFormError("");

    const cleanName = formValues.name.trim();
    const cleanCode = formValues.code.trim().toUpperCase();
    const cleanAdminUsername = formValues.adminUsername.trim().toLowerCase();
    const cleanAdminPassword = String(formValues.adminPassword || "").trim();
    const cleanEmail = (formValues.email || `${cleanAdminUsername || "store"}@grocerease.store`).trim().toLowerCase();
    const phone10 = (formValues.phone || "").replace(/\D/g, "").slice(-10);

    if (!cleanName || !cleanCode || !cleanAdminUsername || !cleanAdminPassword) {
      setFormError("Supermarket name, code, admin username, and password are required.");
      return;
    }
    if (cleanAdminUsername.length < 3) {
      setFormError("Admin username must be at least 3 characters long.");
      return;
    }
    if (["admin", "superadmin", "super_admin", "super admin"].includes(cleanAdminUsername)) {
      setFormError(`"${cleanAdminUsername}" is reserved for Super Admin. Please choose a different Store Admin username.`);
      return;
    }
    if (cleanAdminPassword.length < 6) {
      setFormError("Admin password must be at least 6 characters long.");
      return;
    }
    if (["admin", "superadmin@grocerease.com", "superadmin@grocerease.store", "admin@grocerease.store"].includes(cleanEmail)) {
      setFormError("Please enter a store-specific email address (not reserved for Super Admin).");
      return;
    }
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(cleanEmail)) {
      setFormError("Please enter a valid lowercase store email address.");
      return;
    }
    if (!phone10 || !/^[6-9]\d{9}$/.test(phone10)) {
      setFormError("Store contact phone must be a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await API.post("/super-admin/supermarkets", {
        ...formValues,
        name: cleanName,
        code: cleanCode,
        email: cleanEmail,
        phone: phone10,
        adminUsername: cleanAdminUsername,
        adminEmail: cleanEmail,
        adminPassword: cleanAdminPassword,
        onlineDeliveryAvailable: Boolean(formValues.onlineAvailable),
        selfPickupAvailable: Boolean(formValues.offlineAvailable),
        onlineAvailable: Boolean(formValues.onlineAvailable || formValues.offlineAvailable),
        offlineAvailable: Boolean(formValues.offlineAvailable),
      });
      if (res.data?.success) {
        showToast(`✓ Supermarket "${cleanName}" created successfully with admin username "${cleanAdminUsername}"!`);
        setIsAddModalOpen(false);
        manualEditsRef.current = { code: false, adminUsername: false, adminName: false, email: false };
        setFormValues({
          name: "",
          code: "",
          tagline: "Smart Supermarket & Instant Gate Clearance",
          city: "Bangalore",
          address: "MG Road, Indiranagar",
          phone: "+91 98765 43210",
          email: "",
          adminName: "",
          adminUsername: "",
          adminPassword: "StoreAdmin@123",
          plan: "Enterprise",
          onlineAvailable: true,
          offlineAvailable: true,
        });
        await loadSupermarkets();
      } else {
        setFormError(res.data?.message || "Failed to create supermarket.");
      }
    } catch (err) {
      const status = err.response?.status;
      const msg = err.response?.data?.message || err.message || "Failed to create supermarket.";
      if (status === 401 || status === 403) {
        setFormError(`${msg} If you signed into a Store Admin account in another tab, please sign in again as Super Admin.`);
      } else {
        setFormError(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Toggle Status (Active / Suspended)
  const handleToggleStatus = async (store) => {
    const nextStatus = store.status === "Active" ? "Suspended" : "Active";
    try {
      const res = await API.put(`/super-admin/supermarkets/${store._id}`, { status: nextStatus });
      if (res.data?.success) {
        showToast(`Supermarket "${store.name}" is now ${nextStatus}.`);
        await loadSupermarkets();
      }
    } catch (err) {
      showToast(`Error updating status: ${err.message}`);
    }
  };

  // Handle Reset Password Submit
  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStoreForReset) return;

    try {
      const res = await API.post(`/super-admin/supermarkets/${selectedStoreForReset._id}/reset-password`, {
        newPassword: newPasswordValue,
      });
      if (res.data?.success) {
        showToast(`✓ Password reset for "${selectedStoreForReset.name}". New password: ${newPasswordValue}`);
        setIsResetModalOpen(false);
        await loadSupermarkets();
      }
    } catch (err) {
      showToast(`Failed to reset password: ${err.message}`);
    }
  };

  // Handle Permanent Delete Supermarket
  const handleOpenDeleteModal = (store) => {
    setSelectedStoreForDelete(store);
    setIsDeleteModalOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!selectedStoreForDelete) return;
    try {
      setIsDeleting(true);
      const storeId = selectedStoreForDelete._id || selectedStoreForDelete.code;
      if (deleteSupermarketById) {
        await deleteSupermarketById(storeId);
      } else {
        await API.delete(`/super-admin/supermarkets/${storeId}`);
        await loadSupermarkets();
      }
      showToast(`✓ Supermarket "${selectedStoreForDelete.name}" permanently deleted.`);
      setIsDeleteModalOpen(false);
      setSelectedStoreForDelete(null);
    } catch (err) {
      showToast(`Failed to delete supermarket: ${err.response?.data?.message || err.message}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleClearDemoData = async () => {
    if (!window.confirm("Are you sure you want to remove all initial demo supermarkets and start with a completely empty, clean database?")) {
      return;
    }
    try {
      setLoading(true);
      const res = await API.post("/super-admin/clear-demo-data");
      if (res.data?.success) {
        showToast("✓ All demo supermarkets cleared. Database is 100% clean!");
        if (loadSupermarkets) await loadSupermarkets();
      }
    } catch (err) {
      showToast(`Failed to clear demo data: ${err.response?.data?.message || err.message}`);
    } finally {
      setLoading(false);
    }
  };

  // Filtered Supermarkets
  const filteredStores = supermarkets.filter((s) => {
    const matchSearch =
      (s.name || "").toLowerCase().includes(search.toLowerCase()) ||
      (s.code || "").toLowerCase().includes(search.toLowerCase()) ||
      (s.city || "").toLowerCase().includes(search.toLowerCase()) ||
      (s.adminUsername || "").toLowerCase().includes(search.toLowerCase());

    const matchStatus = statusFilter === "all" || String(s.status).toLowerCase() === statusFilter.toLowerCase();
    return matchSearch && matchStatus;
  });

  return (
    <div className="sa-page-container">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: "fixed",
            bottom: "24px",
            right: "24px",
            background: "#0f172a",
            color: "#ffffff",
            padding: "12px 20px",
            borderRadius: "12px",
            boxShadow: "0 10px 25px rgba(0,0,0,0.2)",
            zIndex: 2000,
            fontSize: "14px",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <CheckCircle2 size={16} color="#4ade80" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* 1. Header */}
      <div className="sa-page-header">
        <div className="sa-page-header-content">
          <h1>Supermarkets & Separate Tenant Credentials</h1>
          <p>
            Create independent supermarkets with isolated databases and assign custom Admin login credentials for each store.
          </p>
        </div>

        <div className="sa-page-header-actions" style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <button
            type="button"
            className="sa-btn-primary"
            onClick={() => navigate("/super-admin/add-supermarket")}
          >
            <PlusCircle size={16} />
            <span>Add New Supermarket</span>
          </button>
        </div>
      </div>

      {/* 2. Filter Strip */}
      <div className="sa-section-card">
        <div className="sa-filter-bar">
          <div className="sa-search-input-wrap">
            <Search size={17} className="sa-search-icon" />
            <input
              type="text"
              className="sa-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by store name, branch code, or city..."
            />
          </div>

          <div className="sa-filter-controls">
            <select
              className="sa-select-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses ({supermarkets.length})</option>
              <option value="active">Active Only</option>
              <option value="suspended">Suspended Only</option>
            </select>
          </div>
        </div>

        {/* 3. Supermarkets Grid */}
        <div className="sa-stores-grid">
          {filteredStores.length === 0 ? (
            <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "3rem 1rem", color: "#64748b" }}>
              <Building2 size={40} color="#cbd5e1" style={{ margin: "0 auto 12px" }} />
              <h3 style={{ margin: 0, color: "#0f172a" }}>No supermarkets match your search.</h3>
              <p style={{ margin: "4px 0 16px 0", fontSize: "13px" }}>Try adjusting your filters or add a new supermarket.</p>
              <button
                type="button"
                className="sa-btn-primary"
                onClick={() => setIsAddModalOpen(true)}
              >
                <PlusCircle size={15} />
                <span>Add Supermarket</span>
              </button>
            </div>
          ) : (
            filteredStores.map((store) => {
              const isCurrent = currentSupermarket?.code === store.code || currentSupermarket?._id === store._id;
              const isSuspended = store.status === "Suspended";
              const showPass = showPasswordMap[store._id || store.code];

              return (
                <div key={store._id || store.code} className="sa-store-card">
                  {/* Card Header */}
                  <div>
                    <div className="sa-store-card-header">
                      <div className="sa-store-brand">
                        <div
                          className="sa-store-avatar"
                          title={`Click to view or edit logo for ${store.name}`}
                          onClick={() => handleOpenLogoModal(store)}
                          style={{ cursor: "pointer", position: "relative" }}
                        >
                          {store.logoUrl ? (
                            <img
                              src={store.logoUrl}
                              alt={store.name}
                              className="sa-store-logo-img"
                              style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "10px" }}
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                const fallback = e.currentTarget.parentElement?.querySelector(".sa-store-letter-fallback");
                                if (fallback) fallback.style.display = "flex";
                              }}
                            />
                          ) : null}
                          <span
                            className="sa-store-letter-fallback"
                            style={{
                              display: store.logoUrl ? "none" : "flex",
                              width: "100%",
                              height: "100%",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {store.name ? store.name[0].toUpperCase() : "S"}
                          </span>
                          <div className="sa-avatar-edit-badge" title="Change logo">
                            <Edit size={10} />
                          </div>
                        </div>
                        <div className="sa-store-title-wrap">
                          <h3>{store.name}</h3>
                          <div className="sa-store-meta-tags">
                            <span className="sa-code-pill">{store.code}</span>
                            <span className="sa-city-tag">&bull; {store.city || "Bangalore"}</span>
                          </div>
                        </div>
                      </div>

                      <span className={`sa-badge ${String(store.status || "active").toLowerCase()}`}>
                        {store.status || "Active"}
                      </span>
                    </div>

                    <p
                      style={{
                        margin: "0.65rem 0 0 0",
                        fontSize: "12px",
                        color: isDark ? "#94b5a6" : "#64748b",
                        fontStyle: store.tagline ? "italic" : "normal",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                      title={store.tagline || store.storeType || "Dedicated Multi-Tenant Instance"}
                    >
                      {store.tagline ? `"${store.tagline}"` : (store.storeType || "Dedicated Multi-Tenant Instance")}
                    </p>
                  </div>

                  {/* Operational Metrics Strip (Strict Zero-State for newly onboarded stores) */}
                  <div className="sa-store-stats-strip">
                    <div className="sa-stat-col">
                      <strong>&#8377;{Number(store.totalSales !== undefined && store.totalSales !== null ? store.totalSales : 0).toLocaleString("en-IN")}</strong>
                      <span>Total Sales</span>
                    </div>
                    <div className="sa-stat-col">
                      <strong>{Number(store.totalOrders !== undefined && store.totalOrders !== null ? store.totalOrders : 0)}</strong>
                      <span>Orders</span>
                    </div>
                    <div className="sa-stat-col">
                      <strong>{Number(store.totalProducts !== undefined && store.totalProducts !== null ? store.totalProducts : 0)}</strong>
                      <span>SKUs</span>
                    </div>
                  </div>

                  {/* Store Admin Login Credentials Box (Requested by user) */}
                  <div className="sa-credentials-pill-box">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "2px" }}>
                      <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#93c5fd" : "#1d4ed8", display: "flex", alignItems: "center", gap: "4px" }}>
                        <Lock size={12} />
                        STORE ADMIN LOGIN CREDENTIALS
                      </span>
                      <button
                        type="button"
                        onClick={() => togglePasswordVisibility(store._id || store.code)}
                        style={{ background: "none", border: "none", color: isDark ? "#94b5a6" : "#64748b", cursor: "pointer", padding: "2px" }}
                        title="Toggle password view"
                      >
                        {showPass ? <EyeOff size={13} /> : <Eye size={13} />}
                      </button>
                    </div>

                    <div className="sa-cred-row">
                      <span className="sa-cred-label">Username:</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <span className="sa-cred-val">{store.adminUsername || "store_admin"}</span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(store.adminUsername || "store_admin", `u-${store.code}`)}
                          style={{ background: "none", border: "none", color: isDark ? "#94b5a6" : "#64748b", cursor: "pointer", padding: "2px" }}
                          title="Copy username"
                        >
                          {copiedKey === `u-${store.code}` ? <Check size={12} color={isDark ? "#34d399" : "#16a34a"} /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>

                    <div className="sa-cred-row">
                      <span className="sa-cred-label">Password:</span>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <span className="sa-cred-val">
                          {showPass ? (store.adminPassword || "StoreAdmin@123") : "••••••••••••"}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyToClipboard(store.adminPassword || "StoreAdmin@123", `p-${store.code}`)}
                          style={{ background: "none", border: "none", color: isDark ? "#94b5a6" : "#64748b", cursor: "pointer", padding: "2px" }}
                          title="Copy password"
                        >
                          {copiedKey === `p-${store.code}` ? <Check size={12} color={isDark ? "#34d399" : "#16a34a"} /> : <Copy size={12} />}
                        </button>
                      </div>
                    </div>

                    <div className="sa-cred-row" style={{ paddingTop: "4px", borderTop: isDark ? "1px dashed rgba(52, 211, 153, 0.22)" : "1px dashed #cbd5e1" }}>
                      <span className="sa-cred-label">Admin Name:</span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: isDark ? "#d1fae5" : "#334155",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          maxWidth: "180px",
                          textAlign: "right",
                        }}
                        title={store.adminName || "Store Manager"}
                      >
                        {store.adminName || "Store Admin"}
                      </span>
                    </div>
                  </div>

                  {/* Store Manager Login Credentials Box */}
                  <div className="sa-credentials-pill-box" style={{ marginTop: "8px" }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "2px" }}>
                        <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#34d399" : "#15803d", display: "flex", alignItems: "center", gap: "4px" }}>
                          <Lock size={12} />
                          STORE MANAGER LOGIN CREDENTIALS
                        </span>
                      </div>

                      <div className="sa-cred-row">
                        <span className="sa-cred-label">Username:</span>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span className="sa-cred-val">{store.managerUsername || "Not Assigned"}</span>
                          {store.managerUsername && (
                            <button
                              type="button"
                              onClick={() => copyToClipboard(store.managerUsername, `mu-${store.code}`)}
                              style={{ background: "none", border: "none", color: isDark ? "#94b5a6" : "#64748b", cursor: "pointer", padding: "2px" }}
                              title="Copy manager username"
                            >
                              {copiedKey === `mu-${store.code}` ? <Check size={12} color={isDark ? "#34d399" : "#16a34a"} /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="sa-cred-row">
                        <span className="sa-cred-label">Password:</span>
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <span className="sa-cred-val">
                            {showPass ? (store.managerPassword || "••••••••••••") : "••••••••••••"}
                          </span>
                          {store.managerPassword && (
                            <button
                              type="button"
                              onClick={() => copyToClipboard(store.managerPassword, `mp-${store.code}`)}
                              style={{ background: "none", border: "none", color: isDark ? "#94b5a6" : "#64748b", cursor: "pointer", padding: "2px" }}
                              title="Copy manager password"
                            >
                              {copiedKey === `mp-${store.code}` ? <Check size={12} color={isDark ? "#34d399" : "#16a34a"} /> : <Copy size={12} />}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="sa-cred-row" style={{ paddingTop: "4px", borderTop: isDark ? "1px dashed rgba(52, 211, 153, 0.22)" : "1px dashed #cbd5e1" }}>
                        <span className="sa-cred-label">Manager Name:</span>
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: isDark ? "#d1fae5" : "#334155",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            maxWidth: "180px",
                            textAlign: "right",
                          }}
                          title={store.managerName || "Not Assigned"}
                        >
                          {store.managerName || "Not Assigned"}
                        </span>
                      </div>
                    </div>

                  {/* Purchase Channels Availability (Fixed & Controlled by Super Admin) */}
                  <div
                    style={{
                      margin: "8px 0 2px 0",
                      padding: "8px 10px",
                      borderRadius: "8px",
                      background: isDark ? "#061811" : "#f8fafc",
                      border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#94b5a6" : "#475569" }}>Channels:</span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "4px",
                          fontSize: "10.5px",
                          fontWeight: 700,
                          backgroundColor:
                            store.onlineDeliveryAvailable === true
                              ? isDark ? "rgba(16, 185, 129, 0.2)" : "#dcfce7"
                              : store.onlineDeliveryAvailable === false
                              ? isDark ? "rgba(220, 38, 38, 0.18)" : "#fee2e2"
                              : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                          color:
                            store.onlineDeliveryAvailable === true
                              ? isDark ? "#6ee7b7" : "#15803d"
                              : store.onlineDeliveryAvailable === false
                              ? isDark ? "#fca5a5" : "#b91c1c"
                              : isDark ? "#94b5a6" : "#64748b",
                          border: `1px solid ${
                            store.onlineDeliveryAvailable === true
                              ? isDark ? "rgba(52, 211, 153, 0.35)" : "#86efac"
                              : store.onlineDeliveryAvailable === false
                              ? isDark ? "rgba(248, 113, 113, 0.35)" : "#fca5a5"
                              : isDark ? "rgba(148, 163, 184, 0.25)" : "#cbd5e1"
                          }`,
                        }}
                      >
                        Delivery: {store.onlineDeliveryAvailable === true ? "Available" : store.onlineDeliveryAvailable === false ? "Not Available" : "Not Configured"}
                      </span>
                      <span
                        style={{
                          padding: "2px 7px",
                          borderRadius: "4px",
                          fontSize: "10.5px",
                          fontWeight: 700,
                          backgroundColor:
                            store.selfPickupAvailable === true
                              ? isDark ? "rgba(16, 185, 129, 0.2)" : "#dcfce7"
                              : store.selfPickupAvailable === false
                              ? isDark ? "rgba(220, 38, 38, 0.18)" : "#fee2e2"
                              : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                          color:
                            store.selfPickupAvailable === true
                              ? isDark ? "#6ee7b7" : "#15803d"
                              : store.selfPickupAvailable === false
                              ? isDark ? "#fca5a5" : "#b91c1c"
                              : isDark ? "#94b5a6" : "#64748b",
                          border: `1px solid ${
                            store.selfPickupAvailable === true
                              ? isDark ? "rgba(52, 211, 153, 0.35)" : "#86efac"
                              : store.selfPickupAvailable === false
                              ? isDark ? "rgba(248, 113, 113, 0.35)" : "#fca5a5"
                              : isDark ? "rgba(148, 163, 184, 0.25)" : "#cbd5e1"
                          }`,
                        }}
                      >
                        Pickup: {store.selfPickupAvailable === true ? "Available" : store.selfPickupAvailable === false ? "Not Available" : "Not Configured"}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenAvailabilityModal(store)}
                      style={{
                        background: isDark ? "#092017" : "#ffffff",
                        border: isDark ? "1px solid rgba(52, 211, 153, 0.28)" : "1px solid #cbd5e1",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: isDark ? "#d1fae5" : "#1e293b",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        flexShrink: 0,
                      }}
                      title="Super Admin: Toggle Online / Offline Availability"
                    >
                      <Sliders size={11} color={isDark ? "#38bdf8" : "#0284c7"} />
                      <span>Configure</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditStore(store)}
                      style={{
                        background: isDark ? "#092017" : "#ffffff",
                        border: isDark ? "1px solid rgba(52, 211, 153, 0.28)" : "1px solid #cbd5e1",
                        borderRadius: "6px",
                        padding: "3px 8px",
                        fontSize: "11px",
                        fontWeight: 600,
                        color: isDark ? "#d1fae5" : "#1e293b",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "4px",
                        flexShrink: 0,
                      }}
                      title="Edit Supermarket Details"
                    >
                      <span>Edit</span>
                    </button>
                  </div>

                  {/* Card Actions - Fully Aligned 2-Tier Layout */}
                  <div className="sa-store-card-actions">
                    {/* Top Row: 4 Store Management Operations */}
                    <div className="sa-store-actions-grid">
                      <button
                        type="button"
                        className="sa-card-action-btn email"
                        onClick={() => handleSendPlanEmail(store)}
                        disabled={sendingEmailId === (store._id || store.code)}
                        title={`Send automated subscription email notice to ${store.name} (${store.email})`}
                      >
                        {sendingEmailId === (store._id || store.code) ? (
                          <RefreshCw size={12} className="spin-icon" />
                        ) : (
                          <Mail size={12} />
                        )}
                        <span>{sendingEmailId === (store._id || store.code) ? "..." : "Email"}</span>
                      </button>

                      <button
                        type="button"
                        className="sa-card-action-btn secondary"
                        onClick={() => {
                          setSelectedStoreForReset(store);
                          setNewPasswordValue("StoreAdmin@123");
                          setIsResetModalOpen(true);
                        }}
                        title="Reset Store Admin Password"
                      >
                        <KeyRound size={12} />
                        <span>Reset</span>
                      </button>

                      <button
                        type="button"
                        className={`sa-card-action-btn ${isSuspended ? "activate" : "suspend"}`}
                        onClick={() => handleToggleStatus(store)}
                        title={isSuspended ? "Activate Store" : "Suspend Store"}
                      >
                        <span>{isSuspended ? "Activate" : "Suspend"}</span>
                      </button>

                      <button
                        type="button"
                        className="sa-card-action-btn delete"
                        onClick={() => handleOpenDeleteModal(store)}
                        title={`Permanently delete ${store.name}`}
                      >
                        <Trash2 size={12} />
                        <span>Delete</span>
                      </button>
                    </div>

                    {/* Bottom Row: Primary Launch / View Details Action */}
                    <button
                      type="button"
                      className="sa-card-view-details-btn"
                      onClick={() => handleViewDetails(store)}
                      title={`View detailed performance, products, and sales for ${store.name}`}
                    >
                      <Eye size={13} />
                      <span>View Details</span>
                      <ExternalLink size={12} style={{ marginLeft: "auto" }} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ADD NEW SUPERMARKET MODAL (WITH SEPARATE ADMIN CREDENTIALS)               */}
      {/* ========================================================================= */}
      {isAddModalOpen && (
        <div className="sa-modal-overlay" onClick={() => setIsAddModalOpen(false)}>
          <div className="sa-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-header">
              <div>
                <h3>Add New Supermarket Tenant</h3>
                <p>Register a new supermarket branch with its own separate Admin login credentials.</p>
              </div>
              <button
                type="button"
                className="sa-modal-close-btn"
                onClick={() => setIsAddModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSupermarket}>
              <div className="sa-modal-body">
                {formError && (
                  <div
                    style={{
                      background: isDark ? "rgba(220, 38, 38, 0.16)" : "#fef2f2",
                      border: isDark ? "1px solid rgba(248, 113, 113, 0.35)" : "1px solid #fecaca",
                      color: isDark ? "#fca5a5" : "#991b1b",
                      padding: "10px 14px",
                      borderRadius: "10px",
                      fontSize: "13px",
                      fontWeight: 600,
                    }}
                  >
                    {formError}
                  </div>
                )}

                {/* Section 1: Supermarket Info */}
                <div className="sa-form-group">
                  <label className="sa-form-label">
                    Supermarket Name <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="sa-form-input"
                    value={formValues.name}
                    onChange={handleNameChange}
                    placeholder="e.g. Royal Mart Supermarket"
                  />
                </div>

                <div className="sa-form-grid-2">
                  <div className="sa-form-group">
                    <label className="sa-form-label">
                      Unique Branch Code <span className="req">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      className="sa-form-input code"
                      value={formValues.code}
                      onChange={(e) => {
                        manualEditsRef.current.code = true;
                        setFormValues({ ...formValues, code: e.target.value.toUpperCase() });
                      }}
                      placeholder="e.g. STR-003"
                    />
                  </div>

                  <div className="sa-form-group">
                    <label className="sa-form-label">Subscription Plan</label>
                    <select
                      className="sa-select-input"
                      style={{ width: "100%" }}
                      value={formValues.plan}
                      onChange={(e) => setFormValues({ ...formValues, plan: e.target.value })}
                    >
                      <option value="Enterprise">Enterprise (Full POS + Turnstile)</option>
                      <option value="Professional">Professional (POS & Barcodes)</option>
                      <option value="Starter">Starter (Basic Inventory)</option>
                    </select>
                  </div>
                </div>

                <div className="sa-form-grid-3">
                  <div className="sa-form-group">
                    <label className="sa-form-label">City / Location</label>
                    <input
                      type="text"
                      className="sa-form-input"
                      value={formValues.city}
                      onChange={(e) => setFormValues({ ...formValues, city: e.target.value })}
                      placeholder="e.g. Bangalore"
                    />
                  </div>

                  <div className="sa-form-group">
                    <label className="sa-form-label">Store Contact Phone</label>
                    <input
                      type="text"
                      className="sa-form-input"
                      value={formValues.phone}
                      onChange={(e) => setFormValues({ ...formValues, phone: e.target.value })}
                      placeholder="+91 98765 43210"
                    />
                  </div>

                  <div className="sa-form-group">
                    <label className="sa-form-label">Store Email (Lowercase)</label>
                    <input
                      type="email"
                      className="sa-form-input"
                      value={formValues.email}
                      onChange={(e) => {
                        manualEditsRef.current.email = true;
                        setFormValues({
                          ...formValues,
                          email: e.target.value.toLowerCase().replace(/[^a-z0-9@._+-]/g, ""),
                        });
                      }}
                      placeholder="store@grocerease.store"
                    />
                  </div>
                </div>

                {/* Section 2: Separate Admin Login Credentials Box */}
                <div className="sa-credential-highlight-card">
                  <div className="sa-credential-highlight-title">
                    <KeyRound size={16} />
                    <span>STORE ADMIN LOGIN CREDENTIALS (ISOLATED ACCESS)</span>
                  </div>
                  <p style={{ margin: 0, fontSize: "12px", color: isDark ? "#93c5fd" : "#1e40af" }}>
                    The Store Admin will use these credentials to log in. They will ONLY have access to this supermarket's inventory, barcodes, and orders.
                  </p>

                  <div className="sa-form-grid-2">
                    <div className="sa-form-group">
                      <label className="sa-form-label">
                        Admin Login Username <span className="req">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        className="sa-form-input"
                        value={formValues.adminUsername}
                        onChange={(e) => {
                          manualEditsRef.current.adminUsername = true;
                          setFormValues({ ...formValues, adminUsername: e.target.value.toLowerCase().replace(/[^a-z0-9_.-]/g, "") });
                        }}
                        placeholder="e.g. royalmart"
                      />
                    </div>

                    <div className="sa-form-group">
                      <label className="sa-form-label">
                        Admin Login Password <span className="req">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        className="sa-form-input"
                        value={formValues.adminPassword}
                        onChange={(e) => setFormValues({ ...formValues, adminPassword: e.target.value })}
                        placeholder="e.g. StoreAdmin@123"
                      />
                    </div>
                  </div>

                  <div className="sa-form-group">
                    <label className="sa-form-label">Store Admin Name / Manager</label>
                    <input
                      type="text"
                      className="sa-form-input"
                      value={formValues.adminName}
                      onChange={(e) => {
                        manualEditsRef.current.adminName = true;
                        setFormValues({ ...formValues, adminName: e.target.value });
                      }}
                      placeholder="e.g. Vikram Malhotra (Store Manager)"
                    />
                  </div>
                </div>

                {/* Section 3: Super Admin Purchase Mode Availability Configuration */}
                <div
                  style={{
                    marginTop: "14px",
                    padding: "14px",
                    background: isDark ? "#061811" : "#f8fafc",
                    borderRadius: "10px",
                    border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                  }}
                >
                  <label className="sa-form-label" style={{ marginBottom: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
                    <Sliders size={14} color={isDark ? "#34d399" : "#16a34a"} />
                    <span>Purchase Mode Availability (Configured by Super Admin)</span>
                  </label>
                  <p style={{ margin: "0 0 10px 0", fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>
                    Select which purchase modes are enabled for this supermarket. You can choose either one or both options.
                  </p>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                    {/* Online Button */}
                    <button
                      type="button"
                      onClick={() => setFormValues((p) => ({ ...p, onlineAvailable: !p.onlineAvailable }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: formValues.onlineAvailable
                          ? isDark ? "2px solid #10b981" : "2px solid #16a34a"
                          : isDark ? "1.5px solid rgba(52, 211, 153, 0.25)" : "1.5px solid #cbd5e1",
                        background: formValues.onlineAvailable ? (isDark ? "rgba(16, 185, 129, 0.16)" : "#f0fdf4") : isDark ? "#092017" : "#ffffff",
                        color: formValues.onlineAvailable ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#94b5a6" : "#64748b",
                        fontWeight: 700,
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <Globe size={16} /> Online
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          background: formValues.onlineAvailable ? (isDark ? "rgba(16, 185, 129, 0.24)" : "#dcfce7") : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                        }}
                      >
                        {formValues.onlineAvailable ? "Enabled" : "Disabled"}
                      </span>
                    </button>

                    {/* Offline Button */}
                    <button
                      type="button"
                      onClick={() => setFormValues((p) => ({ ...p, offlineAvailable: !p.offlineAvailable }))}
                      style={{
                        padding: "10px 14px",
                        borderRadius: "8px",
                        border: formValues.offlineAvailable
                          ? isDark ? "2px solid #10b981" : "2px solid #16a34a"
                          : isDark ? "1.5px solid rgba(52, 211, 153, 0.25)" : "1.5px solid #cbd5e1",
                        background: formValues.offlineAvailable ? (isDark ? "rgba(16, 185, 129, 0.16)" : "#f0fdf4") : isDark ? "#092017" : "#ffffff",
                        color: formValues.offlineAvailable ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#94b5a6" : "#64748b",
                        fontWeight: 700,
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <Building2 size={16} /> Offline
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          padding: "2px 6px",
                          borderRadius: "4px",
                          background: formValues.offlineAvailable ? (isDark ? "rgba(16, 185, 129, 0.24)" : "#dcfce7") : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                        }}
                      >
                        {formValues.offlineAvailable ? "Enabled" : "Disabled"}
                      </span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="sa-modal-footer">
                <button
                  type="button"
                  className="sa-btn-secondary"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sa-btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? "Creating Supermarket..." : "Create Supermarket & Credentials"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RESET PASSWORD MODAL                                                      */}
      {/* ========================================================================= */}
      {isResetModalOpen && selectedStoreForReset && (
        <div className="sa-modal-overlay" onClick={() => setIsResetModalOpen(false)}>
          <div className="sa-modal-card" style={{ maxWidth: "460px" }} onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-header">
              <div>
                <h3>Reset Store Admin Password</h3>
                <p>For "{selectedStoreForReset.name}" ({selectedStoreForReset.code})</p>
              </div>
              <button
                type="button"
                className="sa-modal-close-btn"
                onClick={() => setIsResetModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit}>
              <div className="sa-modal-body">
                <div
                  style={{
                    background: isDark ? "#061811" : "#f8fafc",
                    padding: "12px",
                    borderRadius: "10px",
                    border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                  }}
                >
                  <span style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>Admin Username:</span>
                  <strong style={{ display: "block", fontSize: "14px", color: isDark ? "#ecfdf5" : "#0f172a", marginTop: "2px" }}>
                    {selectedStoreForReset.adminUsername}
                  </strong>
                </div>

                <div className="sa-form-group">
                  <label className="sa-form-label">
                    New Password <span className="req">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    className="sa-form-input"
                    value={newPasswordValue}
                    onChange={(e) => setNewPasswordValue(e.target.value)}
                    placeholder="Enter new strong password"
                  />
                </div>
              </div>

              <div className="sa-modal-footer">
                <button
                  type="button"
                  className="sa-btn-secondary"
                  onClick={() => setIsResetModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="sa-btn-primary">
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* SUPER ADMIN AVAILABILITY CONFIGURATION MODAL (ONLINE & OFFLINE)           */}
      {/* ========================================================================= */}
      {isAvailabilityModalOpen && selectedStoreForAvailability && (
        <div className="sa-modal-overlay" onClick={() => setIsAvailabilityModalOpen(false)}>
          <div className="sa-modal-card" style={{ maxWidth: "480px" }} onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-header">
              <div>
                <h3 style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <Sliders size={18} color="#16a34a" />
                  <span>Configure Purchase Channels</span>
                </h3>
                <p>For "{selectedStoreForAvailability.name}" ({selectedStoreForAvailability.code})</p>
              </div>
              <button
                type="button"
                className="sa-modal-close-btn"
                onClick={() => setIsAvailabilityModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAvailability}>
              <div className="sa-modal-body">
                <p style={{ margin: 0, fontSize: "13px", color: isDark ? "#94b5a6" : "#475569", lineHeight: 1.5 }}>
                  The Super Admin determines which channels are available for this supermarket. Store Admins cannot enable options that you disable.
                </p>

                <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "12px" }}>
                  {/* Online Channel Toggle */}
                  <div
                    onClick={() => setOnlineAvailForm((p) => !p)}
                    style={{
                      padding: "14px",
                      borderRadius: "10px",
                      border: onlineAvailForm
                        ? isDark ? "2px solid #10b981" : "2px solid #16a34a"
                        : isDark ? "1.5px solid rgba(52, 211, 153, 0.22)" : "1.5px solid #cbd5e1",
                      background: onlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.14)" : "#f0fdf4") : isDark ? "#061811" : "#ffffff",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "8px",
                          background: onlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.22)" : "#dcfce7") : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                          color: onlineAvailForm ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#94b5a6" : "#64748b",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Globe size={18} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "14px", color: isDark ? "#ecfdf5" : "#0f172a" }}>
                          Online Delivery
                        </div>
                        <div style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>
                          Catalog browsing, digital carts &amp; dedicated doorstep delivery
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: 700,
                        background: onlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.22)" : "#dcfce7") : isDark ? "rgba(220, 38, 38, 0.18)" : "#fee2e2",
                        color: onlineAvailForm ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#fca5a5" : "#b91c1c",
                        border: `1px solid ${onlineAvailForm ? (isDark ? "rgba(52, 211, 153, 0.35)" : "#86efac") : isDark ? "rgba(248, 113, 113, 0.35)" : "#fca5a5"}`,
                      }}
                    >
                      {onlineAvailForm ? "Available" : "Not Available"}
                    </span>
                  </div>

                  {/* Offline / Self Pickup Channel Toggle */}
                  <div
                    onClick={() => setOfflineAvailForm((p) => !p)}
                    style={{
                      padding: "14px",
                      borderRadius: "10px",
                      border: offlineAvailForm
                        ? isDark ? "2px solid #10b981" : "2px solid #16a34a"
                        : isDark ? "1.5px solid rgba(52, 211, 153, 0.22)" : "1.5px solid #cbd5e1",
                      background: offlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.14)" : "#f0fdf4") : isDark ? "#061811" : "#ffffff",
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div
                        style={{
                          width: "36px",
                          height: "36px",
                          borderRadius: "8px",
                          background: offlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.22)" : "#dcfce7") : isDark ? "rgba(148, 163, 184, 0.14)" : "#f1f5f9",
                          color: offlineAvailForm ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#94b5a6" : "#64748b",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Building2 size={18} />
                      </div>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: "14px", color: isDark ? "#ecfdf5" : "#0f172a" }}>
                          Self Pickup
                        </div>
                        <div style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>
                          In-store barcode scanning, store pickup &amp; instant self-checkout
                        </div>
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "20px",
                        fontSize: "12px",
                        fontWeight: 700,
                        background: offlineAvailForm ? (isDark ? "rgba(16, 185, 129, 0.22)" : "#dcfce7") : isDark ? "rgba(220, 38, 38, 0.18)" : "#fee2e2",
                        color: offlineAvailForm ? (isDark ? "#6ee7b7" : "#15803d") : isDark ? "#fca5a5" : "#b91c1c",
                        border: `1px solid ${offlineAvailForm ? (isDark ? "rgba(52, 211, 153, 0.35)" : "#86efac") : isDark ? "rgba(248, 113, 113, 0.35)" : "#fca5a5"}`,
                      }}
                    >
                      {offlineAvailForm ? "Available" : "Not Available"}
                    </span>
                  </div>
                </div>

                {/* Scenario Summary Box */}
                <div
                  style={{
                    marginTop: "14px",
                    padding: "10px 14px",
                    borderRadius: "8px",
                    background: isDark ? "#061811" : "#f1f5f9",
                    border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #cbd5e1",
                    fontSize: "12px",
                    color: isDark ? "#d1fae5" : "#334155",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>Resulting Store Policy:</span>
                  <strong style={{ color: onlineAvailForm && offlineAvailForm ? "#15803d" : (onlineAvailForm ? "#1d4ed8" : (offlineAvailForm ? "#7e22ce" : "#b91c1c")) }}>
                    {onlineAvailForm && offlineAvailForm && "Scenario A – Both Online & Offline Available"}
                    {onlineAvailForm && !offlineAvailForm && "Scenario B – Only Online Available"}
                    {!onlineAvailForm && offlineAvailForm && "Scenario C – Only Offline Available"}
                    {!onlineAvailForm && !offlineAvailForm && "Both Channels Disabled"}
                  </strong>
                </div>
              </div>

              <div className="sa-modal-footer">
                <button
                  type="button"
                  className="sa-btn-secondary"
                  onClick={() => setIsAvailabilityModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="sa-btn-primary"
                  disabled={savingAvailability}
                >
                  {savingAvailability ? "Saving Configuration..." : "Save Availability Configuration"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* EDIT STORE LOGO MODAL                                                     */}
      {/* ========================================================================= */}
      {isLogoModalOpen && selectedStoreForLogo && (
        <div className="sa-modal-overlay" onClick={() => setIsLogoModalOpen(false)}>
          <div className="sa-modal-card" style={{ maxWidth: "520px" }} onClick={(e) => e.stopPropagation()}>
            <div className="sa-modal-header">
              <div>
                <h3>Update Supermarket Logo</h3>
                <p>For "{selectedStoreForLogo.name}" ({selectedStoreForLogo.code})</p>
              </div>
              <button
                type="button"
                className="sa-modal-close-btn"
                onClick={() => setIsLogoModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sa-modal-body">
              {/* Logo Preview Box */}
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "16px",
                  marginBottom: "16px",
                  padding: "12px",
                  background: isDark ? "#061811" : "#f8fafc",
                  borderRadius: "12px",
                  border: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                }}
              >
                <div
                  style={{
                    width: "64px",
                    height: "64px",
                    borderRadius: "14px",
                    background: isDark ? "#04120d" : "#ffffff",
                    border: isDark ? "2px solid rgba(52, 211, 153, 0.35)" : "2px solid #cbd5e1",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    flexShrink: 0,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                  }}
                >
                  {logoInputUrl && !logoPreviewError ? (
                    <img
                      src={cleanAndExtractImageUrl(logoInputUrl)}
                      alt="Logo preview"
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      onError={() => setLogoPreviewError(true)}
                      onLoad={() => setLogoPreviewError(false)}
                    />
                  ) : (
                    <span style={{ fontSize: "24px", fontWeight: 800, color: isDark ? "#34d399" : "#16a34a" }}>
                      {selectedStoreForLogo.name ? selectedStoreForLogo.name[0].toUpperCase() : "S"}
                    </span>
                  )}
                </div>
                <div>
                  <strong style={{ display: "block", fontSize: "14px", color: isDark ? "#ecfdf5" : "#0f172a" }}>
                    {selectedStoreForLogo.name}
                  </strong>
                  <span style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>
                    {logoInputUrl ? (logoPreviewError ? "⚠️ Image URL failed to load" : "✓ Logo preview loaded") : "No custom logo set"}
                  </span>
                </div>
              </div>

              {/* Paste URL Input */}
              <div className="sa-form-group">
                <label className="sa-form-label">
                  Logo Image URL (Direct Link or Google Images)
                </label>
                <input
                  type="text"
                  className="sa-form-input"
                  value={logoInputUrl.startsWith("data:") ? "[Local file uploaded]" : logoInputUrl}
                  onChange={(e) => {
                    setLogoInputUrl(e.target.value);
                    setLogoPreviewError(false);
                  }}
                  placeholder="https://example.com/logo.png"
                />
              </div>

              {/* File Upload Option */}
              <input
                type="file"
                ref={logoFilePickerRef}
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleLogoFileSelect}
              />
              <div style={{ display: "flex", gap: "10px", marginTop: "10px" }}>
                <button
                  type="button"
                  className="sa-btn-secondary"
                  onClick={() => logoFilePickerRef.current?.click()}
                  style={{ flex: 1, padding: "8px 12px", fontSize: "12px", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "6px" }}
                >
                  <Sparkles size={14} />
                  <span>Upload Image File</span>
                </button>
                {logoInputUrl && (
                  <button
                    type="button"
                    className="sa-btn-secondary"
                    onClick={() => { setLogoInputUrl(""); setLogoPreviewError(false); }}
                    style={{ padding: "8px 12px", fontSize: "12px", color: "#ef4444" }}
                  >
                    Clear Logo
                  </button>
                )}
              </div>

              {/* Quick Preset Supermarket Logos */}
              <div style={{ marginTop: "16px" }}>
                <label style={{ display: "block", fontSize: "12px", fontWeight: 700, color: isDark ? "#d1fae5" : "#334155", marginBottom: "8px" }}>
                  Or pick a ready-made supermarket logo:
                </label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "8px" }}>
                  {[
                    { label: "Fresh Market", url: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&auto=format&fit=crop&q=80" },
                    { label: "Organic Mart", url: "https://images.unsplash.com/photo-1578916171728-46686eac8d58?w=200&auto=format&fit=crop&q=80" },
                    { label: "Smart Retail", url: "https://images.unsplash.com/photo-1534723452862-4c874018d66d?w=200&auto=format&fit=crop&q=80" },
                    { label: "Daily Needs", url: "https://images.unsplash.com/photo-1608686207856-001b95cf60ca?w=200&auto=format&fit=crop&q=80" },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => { setLogoInputUrl(preset.url); setLogoPreviewError(false); }}
                      style={{
                        padding: "6px 8px",
                        borderRadius: "8px",
                        border:
                          logoInputUrl === preset.url
                            ? isDark ? "2px solid #10b981" : "2px solid #16a34a"
                            : isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #cbd5e1",
                        background:
                          logoInputUrl === preset.url
                            ? isDark ? "rgba(16, 185, 129, 0.16)" : "#f0fdf4"
                            : isDark ? "#061811" : "#ffffff",
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "4px",
                      }}
                    >
                      <img src={preset.url} alt={preset.label} style={{ width: "28px", height: "28px", borderRadius: "6px", objectFit: "cover" }} />
                      <span style={{ fontSize: "10px", fontWeight: 600, color: isDark ? "#d1fae5" : "#334155" }}>{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sa-modal-footer">
              <button
                type="button"
                className="sa-btn-secondary"
                onClick={() => setIsLogoModalOpen(false)}
                disabled={isSavingLogo}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sa-btn-primary"
                onClick={handleSaveLogo}
                disabled={isSavingLogo}
              >
                {isSavingLogo ? "Saving Logo..." : "Save Logo"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && selectedStoreForDelete && (
        <div className="sa-modal-overlay" onClick={() => !isDeleting && setIsDeleteModalOpen(false)}>
          <div className="sa-modal-card" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "460px" }}>
            <div className="sa-modal-header" style={{ borderBottomColor: isDark ? "rgba(248, 113, 113, 0.25)" : "#fee2e2" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "8px",
                    background: isDark ? "rgba(220, 38, 38, 0.18)" : "#fef2f2",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Trash2 size={18} color={isDark ? "#fca5a5" : "#dc2626"} />
                </div>
                <div>
                  <h3 style={{ margin: 0, color: isDark ? "#fca5a5" : "#991b1b" }}>Delete Supermarket</h3>
                  <p style={{ margin: 0, fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>Permanent database removal</p>
                </div>
              </div>
              <button
                type="button"
                className="sa-modal-close-btn"
                onClick={() => !isDeleting && setIsDeleteModalOpen(false)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="sa-modal-body" style={{ padding: "20px" }}>
              <p style={{ fontSize: "14px", color: isDark ? "#d1fae5" : "#334155", margin: "0 0 12px 0", lineHeight: 1.5 }}>
                Are you sure you want to permanently delete <strong>{selectedStoreForDelete.name}</strong> ({selectedStoreForDelete.code})?
              </p>
              <div
                style={{
                  background: isDark ? "rgba(220, 38, 38, 0.16)" : "#fef2f2",
                  border: isDark ? "1px solid rgba(248, 113, 113, 0.35)" : "1px solid #fecaca",
                  borderRadius: "10px",
                  padding: "12px",
                  fontSize: "12.5px",
                  color: isDark ? "#fca5a5" : "#991b1b",
                  display: "flex",
                  gap: "8px",
                }}
              >
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: "2px" }} />
                <span>
                  This will permanently delete the supermarket, its store admin credentials (<code>{selectedStoreForDelete.adminUsername}</code>), catalog products, orders, and all related records from the database. This action cannot be undone.
                </span>
              </div>
            </div>

            <div className="sa-modal-footer" style={{ display: "flex", justifyContent: "flex-end", gap: "10px", padding: "14px 20px" }}>
              <button
                type="button"
                className="sa-btn-secondary"
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="sa-btn-primary"
                style={{ background: "#dc2626", borderColor: "#dc2626", color: "#ffffff" }}
                onClick={handleExecuteDelete}
                disabled={isDeleting}
              >
                {isDeleting ? (
                  <>
                    <RefreshCw size={13} className="spin-icon" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 size={13} />
                    <span>Yes, Delete Permanently</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full Supermarket Edit Modal */}
      {editStoreModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            zIndex: 1200,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setEditStoreModal(null)}
        >
          <div
            style={{
              background: isDark ? "#092017" : "#ffffff",
              borderRadius: "14px",
              width: "100%",
              maxWidth: "640px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "22px",
              border: isDark ? "1px solid rgba(52, 211, 153, 0.28)" : "1px solid #e2e8f0",
              color: isDark ? "#ecfdf5" : "#0f172a",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 800 }}>
                Edit Supermarket: {editStoreModal.name} ({editStoreModal.code})
              </h3>
              <button type="button" onClick={() => setEditStoreModal(null)} style={{ background: "none", border: "none", color: "inherit", cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSaveEditStore} style={{ display: "grid", gap: "12px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "10px" }}>
                <input required placeholder="Supermarket Name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="Owner Name" value={editForm.ownerName} onChange={(e) => setEditForm({ ...editForm, ownerName: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="Contact Person" value={editForm.contactPerson} onChange={(e) => setEditForm({ ...editForm, contactPerson: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input type="email" placeholder="Official Email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value.toLowerCase() })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="Mobile Number" maxLength={10} value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="GST Number" value={editForm.gstNumber} onChange={(e) => setEditForm({ ...editForm, gstNumber: e.target.value.toUpperCase() })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="Address" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="City" value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="State" value={editForm.state} onChange={(e) => setEditForm({ ...editForm, state: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input placeholder="Pincode" maxLength={6} value={editForm.pincode} onChange={(e) => setEditForm({ ...editForm, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
                <input type="number" min={1} placeholder="Registered Branch Limit" value={editForm.registeredBranchLimit} onChange={(e) => setEditForm({ ...editForm, registeredBranchLimit: Math.max(1, Number(e.target.value) || 1) })} style={{ padding: "10px", borderRadius: "8px", border: "1px solid #cbd5e1" }} />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "8px" }}>
                <button type="button" onClick={() => setEditStoreModal(null)} style={{ padding: "9px 16px", borderRadius: "8px", border: "1px solid #cbd5e1", background: "transparent", color: "inherit", cursor: "pointer" }}>
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} style={{ padding: "9px 18px", borderRadius: "8px", border: "none", background: "#16a34a", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

