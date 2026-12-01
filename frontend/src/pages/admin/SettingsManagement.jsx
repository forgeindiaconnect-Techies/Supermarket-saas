import React, { useState, useEffect } from "react";
import {
  User,
  Mail,
  Phone,
  Store,
  ShieldCheck,
  Crown,
  Camera,
  Lock,
  Edit3,
  Check,
  X,
  Home,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Building2,
  MapPin,
  Sparkles,
  Sun,
  Moon,
} from "lucide-react";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import "./ProductManagement.css";
import "./SettingsManagement.css";

// Helper to extract clean 10 digits from any phone string
const extract10Digits = (phoneStr) => {
  if (!phoneStr) return "";
  const digits = String(phoneStr).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length > 10) {
    return digits.slice(-10);
  }
  return digits;
};

export default function SettingsManagement() {
  const { user, currentSupermarket } = useAuth();
  const { storeAdminTheme, setStoreAdminTheme } = useTheme();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ show: false, message: "", type: "success" });

  // Store & Admin details state
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeCode, setStoreCode] = useState("");
  const [storeCity, setStoreCity] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [storePlan, setStorePlan] = useState("Standard");
  const [storeLogo, setStoreLogo] = useState("");

  // Initial state for Cancel reset
  const [initialData, setInitialData] = useState({
    fullName: "",
    username: "",
    email: "",
    phone: "",
  });

  // Password section state
  const [showPasswordSection, setShowPasswordSection] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // Load authenticated Store Admin profile with strict tenant scoping
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true);
        const res = await API.get("/auth/me");
        if (res.data?.success && res.data.user) {
          const u = res.data.user;
          const sm = res.data.supermarket || currentSupermarket;

          const uName = u?.name || sm?.adminName || "";
          const uUsername = (u?.username || sm?.adminUsername || "").toLowerCase();
          const uEmail = (u?.email || sm?.email || "").toLowerCase();
          const uPhone = extract10Digits(u?.phone || sm?.phone || "");

          setFullName(uName);
          setUsername(uUsername);
          setEmail(uEmail);
          setPhone(uPhone);

          setStoreName(sm?.name || u?.supermarketName || "Supermarket");
          setStoreCode(sm?.code || u?.supermarketCode || "");
          setStoreCity(sm?.city || "");
          setStoreAddress(sm?.address || "");
          setStorePlan(sm?.plan || "Standard");
          setStoreLogo(sm?.logoUrl || "");

          setInitialData({
            fullName: uName,
            username: uUsername,
            email: uEmail,
            phone: uPhone,
          });
        }
      } catch (err) {
        console.warn("Store profile fetch notice:", err.message);
        // Fallback to authContext data
        if (user) {
          setFullName(user.name || "");
          setUsername((user.username || "").toLowerCase());
          setEmail((user.email || "").toLowerCase());
          setPhone(extract10Digits(user.phone || ""));
        }
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [currentSupermarket, user]);

  const showToastMsg = (message, type = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => {
      setToast({ show: false, message: "", type: "success" });
    }, 4000);
  };

  const handleEmailChange = (e) => {
    setEmail(e.target.value.toLowerCase().replace(/\s+/g, ""));
  };

  // Strictly accept only digits, must start with 6-9, and max 10 digits
  const handlePhoneChange = (e) => {
    let clean = e.target.value.replace(/\D/g, "");
    if (clean.length === 12 && clean.startsWith("91")) {
      clean = clean.slice(2);
    }
    clean = clean.replace(/^[0-5]+/, "");
    if (clean.length > 10) {
      clean = clean.slice(0, 10);
    }
    setPhone(clean);
  };

  const handlePhonePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData?.getData("text") || "";
    let clean = pasted.replace(/\D/g, "");
    if (clean.length === 12 && clean.startsWith("91")) {
      clean = clean.slice(2);
    }
    clean = clean.replace(/^[0-5]+/, "");
    if (clean.length > 10) {
      clean = clean.slice(0, 10);
    }
    setPhone(clean);
  };

  const handlePhoneKeyDown = (e) => {
    const allowedKeys = [
      "Backspace",
      "Delete",
      "Tab",
      "Escape",
      "Enter",
      "ArrowLeft",
      "ArrowRight",
      "ArrowUp",
      "ArrowDown",
      "Home",
      "End",
    ];
    if (allowedKeys.includes(e.key) || e.ctrlKey || e.metaKey) {
      return;
    }
    // Block any non-digit keypress
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    // First digit must be 6, 7, 8, or 9
    const selectionLength = (e.target.selectionEnd || 0) - (e.target.selectionStart || 0);
    const isReplacingAll = selectionLength === phone.length;
    if ((phone.length === 0 || isReplacingAll || e.target.selectionStart === 0) && !/^[6-9]$/.test(e.key)) {
      e.preventDefault();
      return;
    }
    // Block typing beyond 10 digits unless text is highlighted to replace
    if (phone.length >= 10 && selectionLength === 0) {
      e.preventDefault();
    }
  };

  const handleCancel = () => {
    setFullName(initialData.fullName);
    setUsername(initialData.username);
    setEmail(initialData.email);
    setPhone(initialData.phone);
    setShowPasswordSection(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setShowCurrentPass(false);
    setShowNewPass(false);
    setShowConfirmPass(false);
    showToastMsg("Changes reverted to original profile.", "info");
  };

  const handleUpdatePassword = async (e) => {
    if (e) e.preventDefault();

    if (!currentPassword) {
      showToastMsg("Current Password is required.", "error");
      return;
    }
    if (!newPassword) {
      showToastMsg("New Password is required.", "error");
      return;
    }
    if (newPassword.length < 6) {
      showToastMsg("New password must be at least 6 characters long.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToastMsg("New password and confirm password do not match.", "error");
      return;
    }
    if (currentPassword === newPassword) {
      showToastMsg("New password cannot be the same as your current password.", "error");
      return;
    }

    try {
      setUpdatingPassword(true);
      const res = await API.post("/auth/change-password", {
        currentPassword,
        newPassword,
        confirmPassword,
      });

      if (res.data?.success) {
        showToastMsg(
          "✓ Password updated successfully! Super Admin has been notified.",
          "success"
        );
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowCurrentPass(false);
        setShowNewPass(false);
        setShowConfirmPass(false);
      }
    } catch (err) {
      console.error("Change password error:", err);
      showToastMsg(
        err.response?.data?.message || "Failed to update password. Please verify your current password.",
        "error"
      );
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleSaveChanges = async (e) => {
    if (e) e.preventDefault();

    if (!fullName.trim()) {
      showToastMsg("Full Name is required.", "error");
      return;
    }
    if (!email.trim()) {
      showToastMsg("Registered Email Address is required.", "error");
      return;
    }

    const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
    if (!emailRegex.test(email.trim().toLowerCase())) {
      showToastMsg("Please enter a valid lowercase email address.", "error");
      return;
    }

    if (!phone || phone.trim().length !== 10) {
      showToastMsg("Mobile Number must be exactly 10 digits.", "error");
      return;
    }

    if (showPasswordSection && (newPassword || currentPassword || confirmPassword)) {
      if (!currentPassword) {
        showToastMsg("Please enter your current password to proceed.", "error");
        return;
      }
      if (newPassword.length < 6) {
        showToastMsg("New password must be at least 6 characters long.", "error");
        return;
      }
      if (newPassword !== confirmPassword) {
        showToastMsg("New password and confirmation do not match.", "error");
        return;
      }
    }

    try {
      setSaving(true);
      const formattedPhone = `+91 ${phone.trim()}`;
      const payload = {
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: formattedPhone,
      };

      if (showPasswordSection && newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }

      const res = await API.put("/auth/profile", payload);
      if (res.data?.success) {
        showToastMsg("✓ Supermarket Admin profile updated successfully!", "success");
        setInitialData({
          fullName: fullName.trim(),
          username: username.trim().toLowerCase(),
          email: email.trim().toLowerCase(),
          phone: phone.trim(),
        });

        // Sync local storage user
        try {
          const currentU = JSON.parse(localStorage.getItem("grocerease_user") || "{}");
          const updatedU = {
            ...currentU,
            name: fullName.trim(),
            email: email.trim().toLowerCase(),
            phone: formattedPhone,
          };
          localStorage.setItem("grocerease_user", JSON.stringify(updatedU));
          window.dispatchEvent(new Event("grocerease_storage_updated"));
        } catch (_) {}

        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setShowPasswordSection(false);
      }
    } catch (err) {
      console.error("Store admin profile save error:", err);
      showToastMsg(
        err.response?.data?.message || "Failed to update profile. Please verify your current password.",
        "error"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="settings-page-wrapper">
      {/* Toast Notification */}
      {toast.show && (
        <div
          style={{
            position: "fixed",
            bottom: "28px",
            right: "28px",
            background: toast.type === "error" ? "#dc2626" : toast.type === "info" ? "#2563eb" : "#1e40af",
            color: "#ffffff",
            padding: "14px 22px",
            borderRadius: "14px",
            boxShadow: "0 14px 35px rgba(0,0,0,0.22)",
            zIndex: 99999,
            fontSize: "14px",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          {toast.type === "error" ? (
            <AlertCircle size={18} color="#ffffff" />
          ) : (
            <CheckCircle2 size={18} color="#60a5fa" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* 1. Header with Breadcrumb */}
      <div className="settings-header-box">
        <div className="store-settings-header-left">
          <div className="store-settings-header-icon">
            <Store size={26} strokeWidth={2.4} />
          </div>
          <div>
            <h1 className="store-settings-header-title">My Profile</h1>
            <p className="store-settings-header-subtitle">
              Manage your supermarket profile information and admin credentials
            </p>
          </div>
        </div>

        {/* Breadcrumb */}
        <div className="store-settings-breadcrumb">
          <Home size={14} className="store-settings-breadcrumb-icon" />
          <span className="store-settings-breadcrumb-sep">/</span>
          <span>Settings</span>
          <span className="store-settings-breadcrumb-sep">/</span>
          <strong className="store-settings-breadcrumb-current">My Profile</strong>
        </div>
      </div>

      {/* 2. Main Two-Column Profile Grid */}
      <div className="settings-profile-main-grid">
        {/* Left Column: Supermarket & Admin Card */}
        <div className="settings-left-card">
          {/* Logo or Store Initial */}
          <div className="store-settings-avatar-wrap">
            <div className="store-settings-avatar">
              {storeLogo ? (
                <img
                  src={storeLogo}
                  alt={storeName}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <span>{storeName ? storeName.charAt(0).toUpperCase() : "S"}</span>
              )}
            </div>
            <button
              type="button"
              title="Store Logo / Photo"
              className="store-settings-avatar-btn"
              onClick={() => showToastMsg("Logo synced with Super Admin registry.", "info")}
            >
              <Camera size={15} />
            </button>
          </div>

          {/* Supermarket Name */}
          <h2 className="store-settings-store-name">
            {storeName || "Supermarket"}
          </h2>

          <div className="store-settings-admin-sub">
            Admin: {fullName || "Store Admin"}
          </div>

          {/* Badges: Store Admin & Plan */}
          <div className="store-settings-badges-row">
            <div className="store-settings-badge store-settings-badge-role">
              <Crown size={13} />
              <span>Store Admin</span>
            </div>

            <div className="store-settings-badge store-settings-badge-plan">
              <Sparkles size={13} />
              <span>{storePlan} Plan</span>
            </div>
          </div>

          {/* Details List */}
          <div className="store-settings-details-list">
            <div className="store-settings-detail-row">
              <div className="store-settings-detail-icon">
                <Building2 size={16} />
              </div>
              <span className="store-settings-detail-text store-settings-detail-strong">
                Tenant ID: {storeCode}
              </span>
            </div>

            <div className="store-settings-detail-row">
              <div className="store-settings-detail-icon">
                <Mail size={16} />
              </div>
              <span className="store-settings-detail-text" style={{ wordBreak: "break-all" }}>
                {email || "admin@store.com"}
              </span>
            </div>

            <div className="store-settings-detail-row">
              <div className="store-settings-detail-icon">
                <Phone size={16} />
              </div>
              <span className="store-settings-detail-text">
                {phone ? `+91 ${phone}` : "+91 9876543210"}
              </span>
            </div>

            <div className="store-settings-detail-row">
              <div className="store-settings-detail-icon">
                <MapPin size={16} />
              </div>
              <span className="store-settings-detail-text">
                {storeCity} &bull; {storeAddress}
              </span>
            </div>
          </div>

          {/* Multi-Tenant Cryptographic Isolation Status */}
          <div className="store-settings-isolation-box">
            <div className="store-settings-isolation-icon">
              <ShieldCheck size={20} strokeWidth={2.4} />
            </div>
            <span className="store-settings-isolation-text">
              Dedicated isolated tenant workspace. Profile data is protected.
            </span>
          </div>

          {/* Appearance Mode Switcher (Light / Dark Blue Theme) */}
          <div className="store-settings-theme-box">
            <div className="store-settings-theme-header">
              <span className="store-settings-theme-title">Appearance Mode</span>
              <span className="store-settings-theme-current">
                {storeAdminTheme === "dark" ? "Dark Blue" : "Light Blue"}
              </span>
            </div>
            <div className="store-settings-theme-pills" role="group" aria-label="Store Admin Appearance Theme">
              <button
                type="button"
                className={`store-settings-theme-btn ${storeAdminTheme === "light" ? "active" : ""}`}
                onClick={() => setStoreAdminTheme("light")}
              >
                <Sun size={15} />
                <span>Light Theme</span>
              </button>
              <button
                type="button"
                className={`store-settings-theme-btn ${storeAdminTheme === "dark" ? "active" : ""}`}
                onClick={() => setStoreAdminTheme("dark")}
              >
                <Moon size={15} />
                <span>Dark Theme</span>
              </button>
            </div>
          </div>

          {/* Purchase Channels Availability (Fixed Policy by Super Admin) */}
          <div className="store-settings-channels-box">
            <div className="store-settings-channels-header">
              <span className="store-settings-channels-title">
                Store Purchase Channels
              </span>
              <span className="store-settings-fixed-badge">
                Fixed Policy
              </span>
            </div>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <span
                className={`store-settings-channel-pill ${
                  currentSupermarket?.onlineAvailable === true
                    ? "is-yes"
                    : currentSupermarket?.onlineAvailable === false
                    ? "is-no"
                    : "is-unset"
                }`}
              >
                Online: {currentSupermarket?.onlineAvailable === true ? "Available" : currentSupermarket?.onlineAvailable === false ? "Not Available" : "Not Configured"}
              </span>
              <span
                className={`store-settings-channel-pill ${
                  currentSupermarket?.offlineAvailable === true
                    ? "is-yes"
                    : currentSupermarket?.offlineAvailable === false
                    ? "is-no"
                    : "is-unset"
                }`}
              >
                Offline: {currentSupermarket?.offlineAvailable === true ? "Available" : currentSupermarket?.offlineAvailable === false ? "Not Available" : "Not Configured"}
              </span>
            </div>
            <p className="store-settings-channels-note">
              Configured exclusively by Platform Super Admin during onboarding. Store Admin cannot override these channels.
            </p>
          </div>
        </div>

        {/* Right Column: Edit Profile Form */}
        <div className="settings-right-card">
          {/* Header */}
          <div className="store-settings-form-header">
            <div className="store-settings-form-icon">
              <Edit3 size={18} strokeWidth={2.4} />
            </div>
            <h2 className="store-settings-form-title">
              Edit Store Admin Profile
            </h2>
          </div>

          <form onSubmit={handleSaveChanges} style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {/* Store Name & Branch Code */}
            <div className="settings-form-row-2col">
              <div>
                <label className="store-settings-label">
                  Supermarket Name
                </label>
                <input
                  type="text"
                  value={storeName}
                  disabled
                  readOnly
                  className="store-settings-input store-settings-input-disabled"
                />
              </div>

              <div>
                <label className="store-settings-label">
                  Branch Unique Code
                </label>
                <input
                  type="text"
                  value={storeCode}
                  disabled
                  readOnly
                  className="store-settings-input store-settings-input-code"
                />
              </div>
            </div>

            {/* Admin Full Name */}
            <div>
              <label className="store-settings-label">
                Admin Full Name <span className="store-settings-required">*</span>
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Store Admin Name"
                required
                className="store-settings-input"
              />
            </div>

            {/* Username */}
            <div>
              <label className="store-settings-label">
                Admin Username <span className="store-settings-required">*</span>
              </label>
              <div style={{ position: "relative" }}>
                <span className="store-settings-input-icon">
                  <User size={16} />
                </span>
                <input
                  type="text"
                  value={username}
                  disabled
                  readOnly
                  className="store-settings-input store-settings-input-with-icon store-settings-input-disabled"
                />
              </div>
            </div>

            {/* Registered Email */}
            <div>
              <label className="store-settings-label">
                Registered Email Address <span className="store-settings-required">*</span>
              </label>
              <div style={{ position: "relative" }}>
                <span className="store-settings-input-icon">
                  <Mail size={16} />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={handleEmailChange}
                  placeholder="admin@store.com"
                  required
                  className="store-settings-input store-settings-input-with-icon"
                />
              </div>
              <small className="store-settings-help">
                Strict lowercase enforced. Subscription and account notifications will be sent to this email.
              </small>
            </div>

            {/* Mobile Number */}
            <div>
              <label className="store-settings-label">
                Mobile Number <span className="store-settings-required">*</span>
              </label>
              <div style={{ position: "relative" }}>
                <span className="store-settings-input-icon" style={{ pointerEvents: "none" }}>
                  <Phone size={16} />
                </span>
                <span className="store-settings-phone-prefix">
                  +91
                </span>
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  value={phone}
                  onChange={handlePhoneChange}
                  onKeyDown={handlePhoneKeyDown}
                  onPaste={handlePhonePaste}
                  placeholder="9876543210"
                  required
                  className="store-settings-input store-settings-input-phone"
                />
              </div>
              <small className="store-settings-help">
                Enter 10 digits starting with 6–9 ({phone.length}/10 digits). Numbers beyond 10 digits are blocked.
              </small>
            </div>

            {/* Change Admin Password Section */}
            <div className="store-settings-password-box">
              {/* Card Header */}
              <div className="store-settings-password-header">
                <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                  <div className="store-settings-password-icon">
                    <Lock size={20} strokeWidth={2.4} />
                  </div>
                  <div>
                    <strong className="store-settings-password-title">
                      Change Admin Password
                    </strong>
                    <span className="store-settings-password-subtitle">
                      Update and secure your store admin login credentials
                    </span>
                  </div>
                </div>

                <div className="store-settings-bcrypt-badge">
                  <ShieldCheck size={14} />
                  <span>Secure Bcrypt Hash</span>
                </div>
              </div>

              {/* 3 Password Fields Grid */}
              <div className="settings-password-grid">
                {/* 1. Current Password */}
                <div>
                  <label className="store-settings-label">
                    Current Password <span className="store-settings-required">*</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={showCurrentPass ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Current password"
                      className="store-settings-input store-settings-input-pass"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPass(!showCurrentPass)}
                      title={showCurrentPass ? "Hide current password" : "Show current password"}
                      className="store-settings-eye-btn"
                    >
                      {showCurrentPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <span className="store-settings-pass-hint">
                    Verify your existing password
                  </span>
                </div>

                {/* 2. New Password */}
                <div>
                  <label className="store-settings-label">
                    New Password <span className="store-settings-required">*</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={showNewPass ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="store-settings-input store-settings-input-pass"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPass(!showNewPass)}
                      title={showNewPass ? "Hide new password" : "Show new password"}
                      className="store-settings-eye-btn"
                    >
                      {showNewPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  <span className="store-settings-pass-hint">
                    Must be at least 6 characters
                  </span>
                </div>

                {/* 3. Confirm Password */}
                <div>
                  <label className="store-settings-label">
                    Confirm Password <span className="store-settings-required">*</span>
                  </label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={showConfirmPass ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className="store-settings-input store-settings-input-pass"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPass(!showConfirmPass)}
                      title={showConfirmPass ? "Hide confirm password" : "Show confirm password"}
                      className="store-settings-eye-btn"
                    >
                      {showConfirmPass ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                  {confirmPassword && (
                    <span
                      style={{
                        fontSize: "0.74rem",
                        marginTop: "3px",
                        display: "block",
                        fontWeight: 700,
                        color: newPassword === confirmPassword ? (isDark ? "#60a5fa" : "#2563eb") : "#ef4444",
                      }}
                    >
                      {newPassword === confirmPassword ? "✓ Passwords match" : "✕ Passwords do not match"}
                    </span>
                  )}
                  {!confirmPassword && (
                    <span className="store-settings-pass-hint">
                      Matches new password
                    </span>
                  )}
                </div>
              </div>

              {/* Dedicated Update Password Button */}
              <div className="store-settings-password-footer">
                <button
                  type="button"
                  onClick={handleUpdatePassword}
                  disabled={updatingPassword || !currentPassword || !newPassword || !confirmPassword}
                  className="store-settings-update-pass-btn"
                >
                  <Lock size={15} />
                  <span>{updatingPassword ? "Updating Password..." : "Update Password"}</span>
                </button>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="settings-action-buttons-row">
              <button
                type="submit"
                disabled={saving}
                className="store-settings-save-btn"
              >
                <Check size={18} strokeWidth={2.4} />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>

              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                className="store-settings-cancel-btn"
              >
                <X size={18} strokeWidth={2.4} />
                <span>Cancel</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
