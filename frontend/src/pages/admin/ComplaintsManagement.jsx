import React, { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  Search,
  Eye,
  MessageSquare,
  RefreshCw,
  X,
  CheckCircle2,
  Clock,
  Send,
} from "lucide-react";
import API from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";

const PROBLEM_TYPES = [
  "Product Damaged",
  "Defective Product",
  "Expired Product",
  "Already Opened / Used Product",
  "Wrong Product Delivered",
  "Missing Product",
  "Quantity Mismatch",
  "Poor Product Quality",
  "Packaging Damaged",
  "Delivery Problem",
  "Other",
];

const COMPLAINT_STATUSES = [
  "Submitted",
  "Under Review",
  "In Progress",
  "Waiting for Customer",
  "Approved",
  "Rejected",
  "Resolved",
  "Closed",
];

export default function ComplaintsManagement() {
  const { user } = useAuth();
  const { storeAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";
  const isStoreAdmin = user?.role === "STORE_ADMIN" || user?.role === "SUPER_ADMIN";

  const [loading, setLoading] = useState(true);
  const [complaints, setComplaints] = useState([]);
  const [counts, setCounts] = useState({
    total: 0,
    submitted: 0,
    underReview: 0,
    inProgress: 0,
    approved: 0,
    rejected: 0,
    resolved: 0,
  });

  const [branches, setBranches] = useState([]);
  const [filters, setFilters] = useState({
    branch: "",
    status: "",
    problemType: "",
    orderNumber: "",
    complaintId: "",
  });

  const [selectedComplaint, setSelectedComplaint] = useState(null);
  const [replyText, setReplyText] = useState("");
  const [newStatus, setNewStatus] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchComplaints = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const params = {};
      if (filters.branch) params.branch = filters.branch;
      if (filters.status) params.status = filters.status;
      if (filters.problemType) params.problemType = filters.problemType;
      if (filters.orderNumber) params.orderNumber = filters.orderNumber;
      if (filters.complaintId) params.complaintId = filters.complaintId;

      const res = await API.get("/complaints", { params });
      if (res.data?.success) {
        setComplaints(res.data.complaints || []);
        setCounts(res.data.counts || {});
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load complaints.");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchComplaints();
  }, [fetchComplaints]);

  useEffect(() => {
    if (isStoreAdmin) {
      API.get("/branches")
        .then((res) => {
          if (res.data?.success) setBranches(res.data.branches || []);
        })
        .catch(() => {});
    }
  }, [isStoreAdmin]);

  const handleOpenComplaint = (c) => {
    setSelectedComplaint(c);
    setNewStatus(c.status);
    setReplyText("");
    setIsInternalNote(false);
  };

  const handleSendResponse = async (e) => {
    e.preventDefault();
    if (!selectedComplaint) return;
    if (!replyText.trim() && newStatus === selectedComplaint.status) return;

    try {
      setSaving(true);
      setError("");
      const res = await API.post(`/complaints/${selectedComplaint._id}/respond`, {
        message: replyText.trim(),
        isInternalNote,
        status: newStatus,
      });
      if (res.data?.success) {
        setSelectedComplaint(res.data.complaint);
        setReplyText("");
        fetchComplaints();
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update complaint.");
    } finally {
      setSaving(false);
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
            <AlertTriangle size={22} />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: "22px", fontWeight: 800, color: isDark ? "#f8fafc" : "#0f2756" }}>
              Customer Complaints &amp; Queries
            </h1>
            <p style={{ margin: "4px 0 10px 0", fontSize: "13px", color: isDark ? "#cbd5e1" : "#334155" }}>
              Private branch-isolated customer product issues, evidence, and resolution tracking
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
              {["Private Feedback Only", "Branch-Wise Isolation", "Resolution Tracking"].map((tag) => (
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

      <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", marginBottom: "14px" }}>
        <button
          type="button"
          onClick={fetchComplaints}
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
      </div>

      {error && (
        <div style={{ marginBottom: "14px", padding: "10px 14px", borderRadius: "8px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#b91c1c" }}>
          {error}
        </div>
      )}

      {/* Summary Counts */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: "12px", marginBottom: "18px" }}>
        {[
          { label: "Total", val: counts.total || 0, color: "#2563eb" },
          { label: "Submitted", val: counts.submitted || 0, color: "#f59e0b" },
          { label: "Under Review", val: counts.underReview || 0, color: "#8b5cf6" },
          { label: "In Progress", val: counts.inProgress || 0, color: "#0ea5e9" },
          { label: "Approved", val: counts.approved || 0, color: "#10b981" },
          { label: "Rejected", val: counts.rejected || 0, color: "#ef4444" },
          { label: "Resolved", val: counts.resolved || 0, color: "#16a34a" },
        ].map((item) => (
          <div key={item.label} style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "10px", padding: "14px" }}>
            <div style={{ fontSize: "11.5px", fontWeight: 700, color: textMuted }}>{item.label.toUpperCase()}</div>
            <div style={{ fontSize: "24px", fontWeight: 800, color: item.color, marginTop: "4px" }}>{item.val}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", padding: "14px", marginBottom: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "10px" }}>
        <input
          placeholder="Search Complaint ID..."
          value={filters.complaintId}
          onChange={(e) => setFilters({ ...filters, complaintId: e.target.value })}
          style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
        />
        <input
          placeholder="Search Order ID..."
          value={filters.orderNumber}
          onChange={(e) => setFilters({ ...filters, orderNumber: e.target.value })}
          style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
        />
        {isStoreAdmin && (
          <select
            value={filters.branch}
            onChange={(e) => setFilters({ ...filters, branch: e.target.value })}
            style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
          >
            <option value="">All Branches</option>
            {branches.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name} ({b.code})
              </option>
            ))}
          </select>
        )}
        <select
          value={filters.problemType}
          onChange={(e) => setFilters({ ...filters, problemType: e.target.value })}
          style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
        >
          <option value="">All Problem Types</option>
          {PROBLEM_TYPES.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          style={{ padding: "8px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}
        >
          <option value="">All Statuses</option>
          {COMPLAINT_STATUSES.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Complaints Table */}
      <div style={{ background: cardBg, border: `1px solid ${borderCol}`, borderRadius: "12px", overflowX: "auto" }}>
        {loading ? (
          <div style={{ padding: "40px", textAlign: "center", color: textMuted }}>Loading complaints...</div>
        ) : complaints.length === 0 ? (
          <div style={{ padding: "40px", textAlign: "center", color: textMuted }}>No complaints found.</div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${borderCol}`, textAlign: "left", color: textMuted }}>
                <th style={{ padding: "12px 14px" }}>Complaint ID</th>
                <th style={{ padding: "12px 14px" }}>Customer</th>
                <th style={{ padding: "12px 14px" }}>Order ID</th>
                <th style={{ padding: "12px 14px" }}>Branch</th>
                <th style={{ padding: "12px 14px" }}>Product</th>
                <th style={{ padding: "12px 14px" }}>Problem Type</th>
                <th style={{ padding: "12px 14px" }}>Submitted Date</th>
                <th style={{ padding: "12px 14px" }}>Status</th>
                <th style={{ padding: "12px 14px", textAlign: "right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {complaints.map((c) => (
                <tr key={c._id} style={{ borderBottom: `1px solid ${borderCol}` }}>
                  <td style={{ padding: "12px 14px", fontWeight: 700, color: "#2563eb" }}>{c.complaintId}</td>
                  <td style={{ padding: "12px 14px" }}>{c.customerName}</td>
                  <td style={{ padding: "12px 14px", fontWeight: 600 }}>{c.orderNumber}</td>
                  <td style={{ padding: "12px 14px" }}>{c.branchName || c.branchCode || "Main Store"}</td>
                  <td style={{ padding: "12px 14px" }}>
                    {(c.affectedProducts || []).map((p) => p.name).join(", ") || "—"}
                  </td>
                  <td style={{ padding: "12px 14px" }}>{c.problemType}</td>
                  <td style={{ padding: "12px 14px" }}>{new Date(c.createdAt).toLocaleDateString("en-IN")}</td>
                  <td style={{ padding: "12px 14px" }}>
                    <span style={{ padding: "4px 10px", borderRadius: "9999px", fontSize: "11.5px", fontWeight: 700, background: "#e0f2fe", color: "#0369a1" }}>
                      {c.status}
                    </span>
                  </td>
                  <td style={{ padding: "12px 14px", textAlign: "right" }}>
                    <button
                      type="button"
                      onClick={() => handleOpenComplaint(c)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: "6px",
                        border: "none",
                        background: "#2563eb",
                        color: "#fff",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      <Eye size={14} />
                      <span>View / Respond</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Complaint Detail & Response Modal */}
      {selectedComplaint && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "16px" }}>
          <div style={{ background: cardBg, borderRadius: "14px", width: "100%", maxWidth: "780px", maxHeight: "90vh", overflowY: "auto", padding: "22px", border: `1px solid ${borderCol}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <div>
                <h2 style={{ margin: 0, fontSize: "18px", fontWeight: 800 }}>
                  {selectedComplaint.complaintId} — {selectedComplaint.problemType}
                </h2>
                <div style={{ fontSize: "12.5px", color: textMuted }}>
                  Order: {selectedComplaint.orderNumber} &bull; Customer: {selectedComplaint.customerName} &bull; Branch: {selectedComplaint.branchName || "Main Store"}
                </div>
              </div>
              <button type="button" onClick={() => setSelectedComplaint(null)} style={{ background: "none", border: "none", color: textMain, cursor: "pointer" }}>
                <X size={20} />
              </button>
            </div>

            <div style={{ display: "grid", gap: "12px", fontSize: "13px", marginBottom: "16px" }}>
              <div style={{ padding: "12px", borderRadius: "8px", border: `1px solid ${borderCol}` }}>
                <strong>Description:</strong>
                <p style={{ margin: "6px 0 0 0" }}>{selectedComplaint.description}</p>
                <div style={{ marginTop: "8px" }}>
                  <strong>Requested Resolution:</strong> {selectedComplaint.requestedResolution}
                </div>
              </div>

              {Array.isArray(selectedComplaint.affectedProducts) && selectedComplaint.affectedProducts.length > 0 && (
                <div style={{ padding: "12px", borderRadius: "8px", border: `1px solid ${borderCol}` }}>
                  <strong>Affected Products:</strong>
                  <ul style={{ margin: "6px 0 0 18px" }}>
                    {selectedComplaint.affectedProducts.map((p, idx) => (
                      <li key={idx}>
                        {p.name} (Qty: {p.quantity} &bull; ₹{p.price})
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {Array.isArray(selectedComplaint.evidenceImages) && selectedComplaint.evidenceImages.length > 0 && (
                <div style={{ padding: "12px", borderRadius: "8px", border: `1px solid ${borderCol}` }}>
                  <strong>Uploaded Evidence:</strong>
                  <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "8px" }}>
                    {selectedComplaint.evidenceImages.map((img, i) => (
                      <img key={i} src={img} alt="Evidence" style={{ width: "90px", height: "90px", objectFit: "cover", borderRadius: "8px", border: `1px solid ${borderCol}` }} />
                    ))}
                  </div>
                </div>
              )}

              {/* Responses & History */}
              <div style={{ padding: "12px", borderRadius: "8px", border: `1px solid ${borderCol}` }}>
                <strong>Responses &amp; Internal Notes:</strong>
                {(selectedComplaint.responses || []).length === 0 ? (
                  <p style={{ color: textMuted, margin: "6px 0 0 0" }}>No responses yet.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                    {selectedComplaint.responses.map((r, idx) => (
                      <div key={idx} style={{ padding: "8px 10px", borderRadius: "8px", background: r.isInternalNote ? "#fef9c3" : "#eff6ff", color: "#0f172a" }}>
                        <div style={{ fontSize: "11.5px", fontWeight: 700 }}>
                          {r.senderName} ({r.senderRole}) {r.isInternalNote ? "• INTERNAL NOTE" : ""}
                        </div>
                        <div style={{ marginTop: "2px" }}>{r.message}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Respond Form */}
              <form onSubmit={handleSendResponse} style={{ padding: "12px", borderRadius: "8px", border: `1px solid ${borderCol}`, display: "grid", gap: "10px" }}>
                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", alignItems: "center" }}>
                  <label style={{ fontWeight: 700 }}>Status:</label>
                  <select value={newStatus} onChange={(e) => setNewStatus(e.target.value)} style={{ padding: "7px 10px", borderRadius: "8px", border: `1px solid ${borderCol}` }}>
                    {COMPLAINT_STATUSES.map((s) => (
                      <option key={s} value={s} disabled={s === "Approved" && !isStoreAdmin}>
                        {s}
                      </option>
                    ))}
                  </select>
                  <label style={{ display: "inline-flex", alignItems: "center", gap: "6px", marginLeft: "auto", cursor: "pointer" }}>
                    <input type="checkbox" checked={isInternalNote} onChange={(e) => setIsInternalNote(e.target.checked)} />
                    <span>Internal Note (hidden from customer)</span>
                  </label>
                </div>
                <textarea
                  rows={3}
                  placeholder="Write response or resolution notes..."
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  style={{ padding: "10px", borderRadius: "8px", border: `1px solid ${borderCol}`, width: "100%" }}
                />
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ padding: "9px 16px", borderRadius: "8px", border: "none", background: "#2563eb", color: "#fff", fontWeight: 700, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
                  >
                    <Send size={14} />
                    <span>{saving ? "Saving..." : "Submit Response & Update"}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
