import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Leaf,
  Store,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  X,
  TrendingUp,
  Package,
  Receipt,
  Users,
  ShieldCheck,
  Zap,
  Rocket,
  Handshake,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "./LoginPage.css";

export default function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();

  // Login form state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [usernameUnlocked, setUsernameUnlocked] = useState(false);
  const [passwordUnlocked, setPasswordUnlocked] = useState(false);

  // Modals state
  const [showForgotModal, setShowForgotModal] = useState(false);

  const usernameInputRef = useRef(null);
  const passwordInputRef = useRef(null);
  const fieldSuffix = useRef(Math.random().toString(36).slice(2, 8)).current;

  // Prevent browser saved email/password autofill on load
  useEffect(() => {
    const clearFields = () => {
      if (!usernameUnlocked) {
        setUsername("");
        if (usernameInputRef.current) usernameInputRef.current.value = "";
      }
      if (!passwordUnlocked) {
        setPassword("");
        if (passwordInputRef.current) passwordInputRef.current.value = "";
      }
    };

    clearFields();
    const t1 = setTimeout(clearFields, 120);
    const t2 = setTimeout(clearFields, 400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [usernameUnlocked, passwordUnlocked]);

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!username.trim() || !password.trim()) {
      setErrorMessage("Please enter both Supermarket Name/ID and Password.");
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      const result = await login(username, password);

      if (result.success) {
        if (result.user.role === "SUPER_ADMIN") {
          navigate("/super-admin");
        } else {
          navigate("/admin");
        }
      } else {
        setErrorMessage(result.message || "Invalid credentials. Please verify your username and password.");
        setLoading(false);
      }
    } catch (err) {
      setErrorMessage(err.message || "Authentication failed. Please check network connection.");
      setLoading(false);
    }
  };

  const handleQuickFill = (u, p) => {
    setUsernameUnlocked(true);
    setPasswordUnlocked(true);
    setUsername(u);
    setPassword(p);
    setErrorMessage("");
    setShowForgotModal(false);
    if (usernameInputRef.current) {
      usernameInputRef.current.focus();
    }
  };

  return (
    <div className="ref-login-page">
      {/* =========================================================================
          1. TOP NAVIGATION BAR
          ========================================================================= */}
      <header className="ref-header">
        <div className="ref-header-container">
          {/* Brand Lockup */}
          <div className="ref-brand" onClick={() => window.location.reload()}>
            <div className="ref-brand-icon-wrap">
              <ShoppingCart size={22} color="#15803d" strokeWidth={2.4} />
              <Leaf size={12} color="#16a34a" className="ref-brand-sprout" strokeWidth={2.8} />
            </div>
            <div className="ref-brand-names">
              <span className="ref-brand-title">GrocerEase</span>
              <span className="ref-brand-sub">Smart Supermarket Solutions</span>
            </div>
          </div>

          <div className="ref-header-pill">
            <span className="ref-live-pulse-dot" />
            <span>Multi-Tenant Retail Suite</span>
          </div>
        </div>
      </header>

      {/* =========================================================================
          2. MAIN HERO & AUTH STAGE
          ========================================================================= */}
      <main className="ref-main-stage">
        {/* Soft Ambient Backdrop */}
        <div className="ref-supermarket-bg" aria-hidden="true" />

        {/* Ambient Organic Bottom Waves (Subtle Emerald Gradient Flow) */}
        <div className="ref-wave-wrap" aria-hidden="true">
          <svg
            viewBox="0 0 1440 160"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            preserveAspectRatio="none"
            className="ref-wave-svg"
          >
            <path
              d="M0 78 C 360 128, 720 42, 1080 88 C 1260 110, 1365 72, 1440 42 L 1440 160 L 0 160 Z"
              fill="url(#waveNeonGrad)"
              opacity="0.75"
            />
            <path
              d="M0 102 C 390 142, 740 68, 1100 108 C 1275 128, 1375 94, 1440 68 L 1440 160 L 0 160 Z"
              fill="url(#waveEmeraldGrad)"
            />
            <defs>
              <linearGradient id="waveNeonGrad" x1="0" y1="60" x2="1440" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#86efac" />
                <stop offset="50%" stopColor="#22c55e" />
                <stop offset="100%" stopColor="#16a34a" />
              </linearGradient>
              <linearGradient id="waveEmeraldGrad" x1="0" y1="90" x2="1440" y2="160" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#16a34a" />
                <stop offset="55%" stopColor="#15803d" />
                <stop offset="100%" stopColor="#064e3b" />
              </linearGradient>
            </defs>
          </svg>
        </div>

        <div className="ref-stage-grid">
          {/* ---------------------------------------------------------------------
              LEFT COLUMN: Platform Badge + Headlines + 4 Feature Cards + Trust Bar
              --------------------------------------------------------------------- */}
          <section className="ref-left-col">
            {/* Launch Badge */}
            <div className="ref-launch-badge">
              <Rocket size={14} color="#15803d" />
              <span>Smart Grocery Management Platform</span>
            </div>

            {/* Main Headline */}
            <div className="ref-headlines">
              <h1 className="ref-main-heading">
                Welcome to Your <br />
                <span className="ref-heading-green">Supermarket</span> Portal
              </h1>
              <p className="ref-main-subtext">
                Smarter Operations. Happier Customers. Greater Growth.
              </p>
            </div>

            {/* 4 Feature Blocks (Clean 2x2 Grid) */}
            <div className="ref-features-grid">
              {/* Card 1: Sales */}
              <div className="ref-feature-card">
                <div className="ref-feat-icon green">
                  <TrendingUp size={19} color="#15803d" />
                </div>
                <div className="ref-feat-meta">
                  <strong>Real-Time Sales</strong>
                  <span>Live store revenue &amp; analytics</span>
                </div>
              </div>

              {/* Card 2: Inventory */}
              <div className="ref-feature-card">
                <div className="ref-feat-icon blue">
                  <Package size={19} color="#0284c7" />
                </div>
                <div className="ref-feat-meta">
                  <strong>Smart Inventory</strong>
                  <span>Low-stock alerts &amp; SKU tracking</span>
                </div>
              </div>

              {/* Card 3: Billing */}
              <div className="ref-feature-card">
                <div className="ref-feat-icon purple">
                  <Receipt size={19} color="#7c3aed" />
                </div>
                <div className="ref-feat-meta">
                  <strong>Easy Billing</strong>
                  <span>Instant POS checkout &amp; clearance</span>
                </div>
              </div>

              {/* Card 4: CRM */}
              <div className="ref-feature-card">
                <div className="ref-feat-icon amber">
                  <Users size={19} color="#d97706" />
                </div>
                <div className="ref-feat-meta">
                  <strong>Customer CRM</strong>
                  <span>Manage profiles &amp; loyalty programs</span>
                </div>
              </div>
            </div>

            {/* 3 Trust Indicators */}
            <div className="ref-trust-pills-row">
              <div className="ref-trust-pill-item">
                <ShieldCheck size={15} color="#15803d" />
                <span>Secure &amp; Reliable</span>
              </div>
              <span className="ref-trust-sep">&bull;</span>
              <div className="ref-trust-pill-item">
                <Zap size={15} color="#15803d" />
                <span>Fast &amp; Efficient</span>
              </div>
              <span className="ref-trust-sep">&bull;</span>
              <div className="ref-trust-pill-item">
                <Handshake size={15} color="#15803d" />
                <span>Built for Growth</span>
              </div>
            </div>
          </section>

          {/* ---------------------------------------------------------------------
              RIGHT COLUMN: Unified Split Showcase + Login Card
              --------------------------------------------------------------------- */}
          <section className="ref-right-col">
            <div className="ref-auth-shell">
              {/* Visual Panel (Crisp Cart Photo, 100% Unobstructed) */}
              <div className="ref-auth-media">
                <img
                  src="/supermarket_cart_produce_hero.jpg"
                  alt="Fresh groceries in supermarket cart"
                  className="ref-auth-media-img"
                />
                <div className="ref-auth-media-overlay">
                  <span className="ref-media-kicker">GrocerEase Cloud</span>
                  <p className="ref-media-caption">Shop Smart. Live Better.</p>
                </div>
              </div>

              {/* Login Form Panel */}
              <div className="ref-login-card">
                {/* Circular Emblem with Green Cart */}
                <div className="ref-card-avatar">
                  <ShoppingCart size={24} color="#15803d" strokeWidth={2.4} />
                  <Leaf size={12} color="#16a34a" className="ref-avatar-sprout" strokeWidth={2.8} />
                </div>

                {/* Title & Subtitle */}
                <h2 className="ref-card-title">GrocerEase</h2>
                <div className="ref-card-divider">
                  <span className="ref-card-sub">Access your store dashboard</span>
                </div>

                {/* Error Alert */}
                {errorMessage && (
                  <div className="ref-error-alert" role="alert">
                    <AlertCircle size={15} color="#dc2626" style={{ flexShrink: 0 }} />
                    <span>{errorMessage}</span>
                  </div>
                )}

                {/* Form with strict anti-autofill protection */}
                <form onSubmit={handleSubmit} className="ref-form" autoComplete="off" noValidate>
                  {/* Field 1: Supermarket Name or ID */}
                  <div className="ref-field">
                    <label htmlFor={`grocerease_user_${fieldSuffix}`} className="ref-field-label">
                      Supermarket Name or ID
                    </label>
                    <div className="ref-input-box">
                      <span className="ref-input-icon">
                        <Store size={17} color="#64748b" />
                      </span>
                      <input
                        ref={usernameInputRef}
                        type="text"
                        name={`grocerease_user_${fieldSuffix}`}
                        id={`grocerease_user_${fieldSuffix}`}
                        required
                        readOnly={!usernameUnlocked}
                        onMouseDown={() => setUsernameUnlocked(true)}
                        onTouchStart={() => setUsernameUnlocked(true)}
                        onFocus={() => setUsernameUnlocked(true)}
                        value={username}
                        onChange={(e) => {
                          setUsername(e.target.value);
                          if (errorMessage) setErrorMessage("");
                        }}
                        placeholder="Enter store name or ID"
                        className="ref-input"
                        autoComplete="one-time-code"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                      />
                    </div>
                  </div>

                  {/* Field 2: Password */}
                  <div className="ref-field">
                    <label htmlFor={`grocerease_pass_${fieldSuffix}`} className="ref-field-label">
                      Password
                    </label>
                    <div className="ref-input-box">
                      <span className="ref-input-icon">
                        <Lock size={17} color="#64748b" />
                      </span>
                      <input
                        ref={passwordInputRef}
                        type="text"
                        name={`grocerease_pass_${fieldSuffix}`}
                        id={`grocerease_pass_${fieldSuffix}`}
                        required
                        readOnly={!passwordUnlocked}
                        onMouseDown={() => setPasswordUnlocked(true)}
                        onTouchStart={() => setPasswordUnlocked(true)}
                        onFocus={() => setPasswordUnlocked(true)}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (errorMessage) setErrorMessage("");
                        }}
                        placeholder="Enter your password"
                        className="ref-input"
                        autoComplete="one-time-code"
                        data-lpignore="true"
                        data-1p-ignore="true"
                        data-form-type="other"
                        style={{
                          WebkitTextSecurity: showPassword ? "none" : "disc",
                        }}
                      />
                      <button
                        type="button"
                        tabIndex={-1}
                        className="ref-eye-btn"
                        onClick={() => setShowPassword(!showPassword)}
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? <EyeOff size={17} color="#15803d" /> : <Eye size={17} color="#94a3b8" />}
                      </button>
                    </div>
                  </div>

                  {/* Options Row */}
                  <div className="ref-options-row">
                    <label className="ref-remember">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="ref-checkbox"
                      />
                      <span>Remember Me</span>
                    </label>

                    <button
                      type="button"
                      className="ref-forgot-link"
                      onClick={() => setShowForgotModal(true)}
                    >
                      Forgot Password?
                    </button>
                  </div>

                  {/* Primary Action Button */}
                  <button
                    type="submit"
                    disabled={loading}
                    className="ref-login-btn"
                  >
                    {loading ? (
                      <span className="ref-spinner" />
                    ) : (
                      <>
                        <span>Login</span>
                        <div className="ref-btn-arrow">
                          <ArrowRight size={16} strokeWidth={2.8} />
                        </div>
                      </>
                    )}
                  </button>
                </form>

                <div className="ref-card-footer">
                  <ShieldCheck size={14} color="#16a34a" />
                  <span>Encrypted Store &amp; Super Admin Portal</span>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* =========================================================================
          3. BOTTOM GREEN FOOTER (Exact Match to Reference Image)
          ========================================================================= */}
      <footer className="ref-footer">
        <div className="ref-footer-inner">
          <div className="ref-footer-left">
            <ShieldCheck size={16} color="#86efac" />
            <span className="ref-footer-brand">GrocerEase</span>
            <span className="ref-footer-pipe">|</span>
            <span className="ref-footer-tag">Your Trusted Supermarket Partner</span>
          </div>

          <div className="ref-footer-right">
            &copy; {new Date().getFullYear()} GrocerEase. All rights reserved.
          </div>
        </div>
      </footer>

      {/* =========================================================================
          MODAL 1: Password Recovery
          ========================================================================= */}
      {showForgotModal && (
        <div className="ref-modal-backdrop" onClick={() => setShowForgotModal(false)}>
          <div className="ref-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="ref-modal-header">
              <div className="ref-modal-icon">
                <Lock size={20} color="#15803d" />
              </div>
              <div>
                <h3 className="ref-modal-title">Password Recovery</h3>
                <p className="ref-modal-sub">Authorized credentials for Super Admin portal</p>
              </div>
              <button
                type="button"
                className="ref-modal-close"
                onClick={() => setShowForgotModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="ref-modal-body">
              <div className="ref-demo-card">
                <div className="ref-demo-head">
                  <strong>Central Super Admin</strong>
                  <span className="ref-pill sa">Root</span>
                </div>
                <div className="ref-demo-line">
                  <span>Username:</span> <code>admin</code>
                </div>
                <div className="ref-demo-line">
                  <span>Password:</span> <code>admin</code>
                </div>
                <button
                  type="button"
                  className="ref-quick-fill-btn"
                  onClick={() => handleQuickFill("admin", "admin")}
                >
                  Quick Fill Super Admin &rarr;
                </button>
              </div>
            </div>

            <div className="ref-modal-footer">
              <button
                type="button"
                className="ref-modal-btn"
                onClick={() => setShowForgotModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
