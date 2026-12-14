import React, { useState, useEffect, useCallback } from "react";
import {
  Building2,
  PlusCircle,
  Edit3,
  Power,
  Eye,
  MapPin,
  User,
  Mail,
  Phone,
  Lock,
  AlertCircle,
  CheckCircle2,
  X,
  RefreshCw,
  Activity,
} from "lucide-react";
import API from "../../services/api";
import { useTheme } from "../../context/ThemeContext";

export default function BranchesManagement() {
  const { storeAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const [registeredBranchLimit, setRegisteredBranchLimit] = useState(1);
  const [branchesCreated, setBranchesCreated] = useState(0);
  const [availableSlots, setAvailableSlots] = useState(1);
  const [branches, setBranches] = useState([]);

  const [showModal, setShowModal] = useState(false);
  const [editingBranch, setEditingBranch] = useState(null);
  const [viewingBranch, setViewingBranch] = useState(null);

  const [form, setForm] = useState({
    name: "",
    code: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    email: "",
    managerName: "",
    managerEmail: "",
    managerPhone: "",
    username: "",
    password: "",
    confirmPassword: "",
  });

  const fetchBranches = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await API.get("/branches");
      if (res.data?.success) {
        setRegisteredBranchLimit(Number(res.data.registeredBranchLimit || 1));
        setBranchesCreated(Number(res.data.branchesCreated || 0));
        setAvailableSlots(Number(res.data.availableSlots || 0));
        setBranches(Array.isArray(res.data.branches) ? res.data.branches : []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load branches.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBranches();
  }, [fetchBranches]);

  const limitReached = availableSlots <= 0;

  const openCreateModal = () => {
    if (limitReached) return;
    setEditingBranch(null);
    setForm({
      name: "",
      code: "",
      address: "",
      city: "",
      state: "",
      pincode: "",
      phone: "",
      email: "",
      managerName: "",
      managerEmail: "",
      managerPhone: "",
      username: "",
      password: "",
      confirmPassword: "",
    });
    setError("");
    setShowModal(true);
  };

  const openEditModal = (branch) => {
    setEditingBranch(branch);
    setForm({
      name: branch.name || "",
      code: branch.code || "",
      address: branch.address || "",
      city: branch.city || "",
      state: branch.state || "",
      pincode: branch.pincode || "",
      phone: (branch.phone || "").replace(/^\+91\s*/, ""),
      email: branch.email || "",
      managerName: branch.managerName || "",
      managerEmail: branch.managerEmail || "",
      managerPhone: (branch.managerPhone || "").replace(/^\+91\s*/, ""),
      username: branch.username || "",
      password: "",
      confirmPassword: "",
    });
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (!form.name.trim() || !form.code.trim()) {
      setError("Branch Name and Branch Code are required.");
      return;
    }
    if (form.pincode && !/^\d{6}$/.test(form.pincode.trim())) {
      setError("Pincode must be exactly 6 digits.");
      return;
    }
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone.trim())) {
      setError("Branch Contact Number must be a 10-digit number starting with 6, 7, 8, or 9.");
      return;
    }

    if (!editingBranch) {
      if (!form.managerName.trim() || !form.managerEmail.trim() || !form.username.trim()) {
        setError("Branch Responsible Person, Login Email, and Username are required.");
        return;
      }
      if (!/^[6-9]\d{9}$/.test((form.managerPhone || "").trim())) {
        setError("Mobile Number must be a 10-digit number starting with 6, 7, 8, or 9.");
        return;
      }
      if (!form.password || form.password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    try {
      setSubmitting(true);
      if (editingBranch) {
        const res = await API.put(`/branches/${editingBranch._id}`, {
          name: form.name,
          address: form.address,
          city: form.city,
          state: form.state,
          pincode: form.pincode,
          phone: form.phone,
          email: form.email,
          managerName: form.managerName,
          managerPhone: form.managerPhone,
        });
        if (res.data?.success) {
          setSuccessMsg(res.data.message || "Branch updated.");
          setShowModal(false);
          fetchBranches();
        }
      } else {
        const res = await API.post("/branches", form);
        if (res.data?.success) {
          setSuccessMsg(res.data.message || "Branch created.");
          setShowModal(false);
          fetchBranches();
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save branch.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (branch) => {
    try {
      setError("");
      const res = await API.patch(`/branches/${branch._id}/status`);
      if (res.data?.success) {
        setSuccessMsg(res.data.message);
        fetchBranches();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update branch status.");
    }
  };

  const cardBg = isDark ? "#0b1b3a" : "#ffffff";
  const borderCol = isDark ? "rgba(59, 130, 246, 0.25)" : "#e2e8f0";
  const textMain = isDark ? "#f1f5f9" : "#0f172a";
  const textMuted = isDark ? "#94a3b8" : "#64748b";

  return (
    <div style={{ padding: "20px", maxWidth: "1400px", margin: "0 auto", color: textMain }}>
      {/* Store Admin Hero Banner */}
      <div
        style={{
          background: isDark
            ? "linear-gradient(135deg, #1e3a8a 0%, #0f172a 100%)"
            : "linear-gradient(135deg, #93c5fd 0%, #dbeafe 55%, #eff6ff 100%)",
          borderRadius: "18px",
          padding: "20px 26px",
          marginBottom: "20px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "20px",
          flexWrap: "wrap",
          boxShadow: "0 4px 18px rgba(37, 99, 235, 0.08)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: 1, minWidth: "260px" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: "#1d4ed8",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Building2 size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: isDark ? "#f8fafc" : "#0f2756" }}>
              Branches Management
            </h1>
            <p style={{ margin: "4px 0 10px 0", fontSize: "13px", color: isDark ? "#cbd5e1" : "#334155" }}>
              Create, monitor, and control individual branches within your registered supermarket limit
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {["Limit Enforced", "Branch-Wise Isolation", "Live Metrics"].map((tag) => (
                <span
                  key={tag}
                  style={{
                    padding: "4px 10px",
                    borderRadius: "9999px",
                    background: isDark ? "rgba(255,255,255,0.12)" : "#ffffff",
                    color: isDark ? "#e2e8f0" : "#0f2756",
                    fontSize: "11.5px",
                    fontWeight: 700,
                  }}
                >
                  ✓ {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
        <img
          src="/supermarket_cart_produce_hero.jpg"
          alt="Supermarket"
          style={{ width: "130px", height: "86px", objectFit: "cover", borderRadius: "12px", flexShrink: 0 }}
        />
      </div>

      {/* Action Bar */}
      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: "10px", marginBottom: "16px" }}>
          <button
            type="button"
            onClick={fetchBranches}
            style={{
              padding: "9px 14px",
              borderRadius: "8px",
              border: `1px solid ${borderCol}`,
              background: cardBg,
              color: textMain,
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            disabled={limitReached}
            onClick={openCreateModal}
            style={{
              padding: "10px 18px",
              borderRadius: "8px",
              border: "none",
              background: limitReached ? "#94a3b8" : "#2563eb",
              color: "#ffffff",
              display: "inline-flex",
              alignItems: "center",
              gap: "8px",
              fontWeight: 700,
              cursor: limitReached ? "not-allowed" : "pointer",
            }}
          >
            <PlusCircle size={16} />
            <span>Add Branch</span>
          </button>
      </div>

      {/* Limit Reached Banner */}
      {limitReached && (
        <div
          style={{
            marginBottom: "16px",
            padding: "12px 16px",
            borderRadius: "10px",
            background: isDark ? "rgba(239, 68, 68, 0.15)" : "#fef2f2",
            border: "1px solid #fca5a5",
            color: isDark ? "#fca5a5" : "#b91c1c",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            fontWeight: 600,
          }}
        >
          <AlertCircle size={18} />
          <span>You have reached your registered branch limit ({branchesCreated}/{registeredBranchLimit}).</span>
        </div>
      )}

      {error && (
        <div style={{ marginBottom: "14px", padding: "10px 14px", borderRadius: "8px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#b91c1c" }}>
          {error}
        </div>
      )}
      {successMsg && (
        <div style={{ marginBottom: "14px", padding: "10px 14px", borderRadius: "8px", background: "#ecfdf5", border: "1px solid #86efac", color: "#166534", display: "flex", alignItems: "center", gap: "8px" }}>
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px", marginBottom: "20px" }}>
        <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", padding: "16px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: textMuted }}>REGISTERED BRANCH LIMIT</div>
          <div style={{ fontSize: "28px", fontWeight: 800, marginTop: "6px", color: "#2563eb" }}>{registeredBranchLimit}</div>
        </div>
        <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", padding: "16px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: textMuted }}>BRANCHES CREATED</div>
          <div style={{ fontSize: "28px", fontWeight: 800, marginTop: "6px", color: "#10b981" }}>{branchesCreated}</div>
        </div>
        <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", padding: "16px" }}>
          <div style={{ fontSize: "12px", fontWeight: 700, color: textMuted }}>AVAILABLE BRANCH SLOTS</div>
          <div style={{ fontSize: "28px", fontWeight: 800, marginTop: "6px", color: availableSlots > 0 ? "#f59e0b" : "#ef4444" }}>
            {availableSlots}
          </div>
        </div>
      </div>

      {/* Branches Table */}
      <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", overflowX: "auto" }}>
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center", color: textMuted }}>Loading branches...</div>
        ) : branches.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center", color: textMuted }}>
            No branches created yet. You have <strong>{availableSlots}</strong> available branch slot(s).
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${borderCol}`, textAlign: "left", color: textMuted }}>
                <th style={{ padding: "12px 14px" }}>Branch</th>
                <th style={{ padding: "12px 14px" }}>Location</th>
                <th style={{ padding: "12px 14px" }}>Login / Responsible</th>
                <th style={{ padding: "12px 14px" }}>Products / Stock</th>
                <th style={{ padding: "12px 14px" }}>Orders / Sales</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => (
                <tr key={b._id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 700 }}>{b.name}</div>
                    <div style={{ fontSize: "11.5px", color: "#2563eb", fontWeight: 700 }}>{b.code}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div>{[b.city, b.state].filter(Boolean).join(", ") || "—"}</div>
                    <div style={{ fontSize: "11.5px", color: textMuted }}>{b.address || ""}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div style={{ fontWeight: 600 }}>{b.managerName}</div>
                    <div style={{ fontSize: "11.5px", color: textMuted }}>@{b.username} &bull; {b.managerEmail}</div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div>{b.metrics?.totalProducts || 0} products</div>
                    <div style={{ fontSize: "11.5px", color: textMuted }}>
                      Stock: {b.metrics?.availableStock || 0} (Low: {b.metrics?.lowStockItems || 0})
                    </div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <div>{b.metrics?.totalOrders || 0} orders</div>
                    <div style={{ fontSize: "11.5px", color: "#10b981", fontWeight: 700 }}>
                      ₹{Number(b.metrics?.totalSales || 0).toLocaleString("en-IN")}
                    </div>
                  </td>
                  <td style={{ padding: "12px 14px" }}>
                    <span
                      style={{
                        padding: "4px 10px",
                        borderRadius: "9999px",
                        fontSize: "11.5px",
                        fontWeight: 700,
                        background: b.status === "Active" ? "#dcfce7" : "#fee2e2",
                        color: b.status === "Active" ? "#15803d" : "#b91c1c",
                      }}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td style={{ padding: "12px 14px", textAlign: "right", whiteSpace: "nowrap" }}>
                    <button
                      type="button"
                      onClick={() => setViewingBranch(b)}
                      style={{ marginRight: "6px", padding: "6px 10px", borderRadius: "6px", border: `1px solid ${borderCol}`, background: "transparent", color: textMain, cursor: "pointer" }}
                      title="View Branch Details & Activity"
                    >
                      <Eye size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(b)}
                      style={{ marginRight: "6px", padding: "6px 10px", borderRadius: "6px", border: `1px solid ${borderCol}`, background: "transparent", color: textMain, cursor: "pointer" }}
                      title="Edit Branch"
                    >
                      <Edit3 size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(b)}
                      style={{
                        padding: "6px 10px",
                        borderRadius: "6px",
                        border: "none",
                        background: b.status === "Active" ? "#fee2e2" : "#dcfce7",
                        color: b.status === "Active" ? "#b91c1c" : "#15803d",
                        cursor: "pointer",
                        fontWeight: 600,
                      }}
                      title={b.status === "Active" ? "Deactivate Branch" : "Activate Branch"}
                    >
                      <Power size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Create / Edit Modal */}
      {showModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: cardBg, borderRadius: "14px", width: "100%", maxWidth: "740px", maxHeight: "90vh", overflowY: "auto", padding: "22px", border: `1px solid ${borderCol}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 800 }}>
                {editingBranch ? `Edit Branch: ${editingBranch.name}` : "Create New Branch"}
              </h2>
              <button type="button" onClick={() => setShowModal(false)} style={{ background: "none", border: "none", color: textMain, cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ fontWeight: 700, fontSize: "13px", color: "#2563eb" }}>Branch Information</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                <input required placeholder="Branch Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                <input required disabled={Boolean(editingBranch)} placeholder="Branch Code (e.g. BR-ERD) *" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                <input placeholder="Street Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                <input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                <input placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                <input
                  placeholder="Pincode (6 digits)"
                  maxLength={6}
                  value={form.pincode}
                  onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, "").slice(0, 6) })}
                  style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
                />
                <input
                  placeholder="Branch Contact Number (starts with 6-9)"
                  maxLength={10}
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                  style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
                />
                <input type="email" placeholder="Branch Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value.toLowerCase() })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
              </div>

              {!editingBranch && (
                <>
                  <div style={{ fontWeight: 700, fontSize: "13px", color: "#2563eb", marginTop: "6px" }}>Branch Login Credentials</div>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "12px" }}>
                    <input required placeholder="Responsible Person Name *" value={form.managerName} onChange={(e) => setForm({ ...form, managerName: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    <input required type="email" placeholder="Branch Login Email *" value={form.managerEmail} onChange={(e) => setForm({ ...form, managerEmail: e.target.value.toLowerCase() })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    <input required placeholder="Mobile Number (10 digits) *" value={form.managerPhone} onChange={(e) => setForm({ ...form, managerPhone: e.target.value.replace(/\D/g, "").slice(0, 10) })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    <input required placeholder="Username *" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    <input required type="password" placeholder="Password (min 6 chars) *" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    <input required type="password" placeholder="Confirm Password *" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                  </div>
                </>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                <button type="button" onClick={() => setShowModal(false)} style={{ padding: "10px 16px", borderRadius: "8px", border: `1px solid ${borderCol}`, background: "transparent", color: textMain, cursor: "pointer" }}>
                  Cancel
                </button>
                <button type="submit" disabled={submitting} style={{ padding: "10px 18px", borderRadius: "8px", border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, cursor: "pointer" }}>
                  {submitting ? "Saving..." : editingBranch ? "Save Changes" : "Create Branch"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Branch Detail & Activity Modal */}
      {viewingBranch && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: cardBg, borderRadius: "14px", width: "100%", maxWidth: "620px", maxHeight: "85vh", overflowY: "auto", padding: "22px", border: `1px solid ${borderCol}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 800 }}>
                {viewingBranch.name} ({viewingBranch.code})
              </h2>
              <button type="button" onClick={() => setViewingBranch(null)} style={{ background: "none", border: "none", color: textMain, cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>
            <div
              style={{
                fontSize: "13px",
                display: "flex",
                flexDirection: "column",
                border: `1px solid ${borderCol}`,
                borderRadius: "10px",
                overflow: "hidden",
                marginBottom: "18px",
              }}
            >
              {[
                ["Responsible Person", viewingBranch.managerName || "—"],
                ["Username", `@${viewingBranch.username || ""}`],
                ["Login Email", viewingBranch.managerEmail || "—"],
                ["Location", [viewingBranch.address, viewingBranch.city, viewingBranch.state, viewingBranch.pincode].filter(Boolean).join(", ") || "—"],
                ["Today's Revenue", `₹${Number(viewingBranch.metrics?.todayRevenue || 0).toLocaleString("en-IN")}`],
                ["Total Customers", viewingBranch.metrics?.totalCustomers || 0],
              ].map(([label, value], i, arr) => (
                <div
                  key={label}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "155px 1fr",
                    gap: "12px",
                    alignItems: "center",
                    padding: "10px 14px",
                    borderBottom: i < arr.length - 1 ? `1px solid ${borderCol}` : "none",
                  }}
                >
                  <strong style={{ color: textMuted, fontWeight: 600 }}>{label}</strong>
                  <span style={{ color: textMain, fontWeight: 600, wordBreak: "break-word" }}>{value}</span>
                </div>
              ))}
            </div>
            <div style={{ fontWeight: 700, fontSize: "13px", marginBottom: "8px", display: "flex", alignItems: "center", gap: "6px" }}>
              <Activity size={15} /> Activity History
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {(viewingBranch.activityLogs || []).slice().reverse().map((log, idx) => (
                <div key={idx} style={{ padding: "8px 12px", borderRadius: "8px", border: `1px solid ${borderCol}`, fontSize: "12.5px" }}>
                  <div style={{ fontWeight: 700 }}>{log.action}</div>
                  <div style={{ color: textMuted }}>{log.details} &bull; {log.actorName}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
