import React, { useEffect, useState } from "react";
import { X, FileText, Loader2, AlertCircle } from "lucide-react";
import api from "../services/api";

export default function KycDocumentPreviewModal({ docId, title, onClose }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [docData, setDocData] = useState(null);

  useEffect(() => {
    if (!docId) return;
    let cancelled = false;

    async function fetchSignedUrl() {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/kyc/${docId}/view`);
        if (!cancelled) {
          if (res.data?.success && res.data?.signedUrl) {
            setDocData(res.data);
          } else {
            setError(res.data?.message || "Unable to load document preview.");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load document preview.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchSignedUrl();
    return () => {
      cancelled = true;
    };
  }, [docId]);

  if (!docId) return null;

  const isPdf =
    docData?.mimeType === "application/pdf" ||
    String(docData?.originalFileName || "").toLowerCase().endsWith(".pdf");

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "rgba(15, 23, 42, 0.72)",
        padding: "16px",
        backdropFilter: "blur(4px)",
      }}
      onClick={onClose}
    >
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: "100%",
          maxWidth: "780px",
          maxHeight: "90vh",
          overflow: "hidden",
          borderRadius: "16px",
          background: "#ffffff",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid #e2e8f0",
            padding: "14px 20px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <FileText size={20} color="#059669" />
            <div>
              <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
                {title || "KYC Document Preview"}
              </h3>
              {docData?.originalFileName && (
                <p style={{ margin: "2px 0 0 0", fontSize: "12px", color: "#64748b" }}>
                  {docData.originalFileName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              borderRadius: "8px",
              border: "none",
              background: "#f1f5f9",
              padding: "6px",
              color: "#475569",
              cursor: "pointer",
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            overflow: "auto",
            background: "#f1f5f9",
            padding: "16px",
            minHeight: "300px",
          }}
        >
          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "40px 0", color: "#475569" }}>
              <Loader2 size={32} color="#059669" />
              <span style={{ fontSize: "14px", fontWeight: 600 }}>Loading secure document...</span>
            </div>
          ) : error ? (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px", padding: "40px 0", textAlign: "center", color: "#dc2626" }}>
              <AlertCircle size={32} />
              <span style={{ fontSize: "14px", fontWeight: 600 }}>{error}</span>
            </div>
          ) : isPdf ? (
            <iframe
              src={docData.signedUrl}
              title={title || "KYC PDF Preview"}
              style={{
                width: "100%",
                height: "70vh",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "#ffffff",
              }}
            />
          ) : (
            <img
              src={docData.signedUrl}
              alt={title || "KYC Document"}
              style={{
                maxHeight: "70vh",
                maxWidth: "100%",
                borderRadius: "8px",
                objectFit: "contain",
                boxShadow: "0 4px 12px rgba(0, 0, 0, 0.12)",
              }}
            />
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #e2e8f0",
            background: "#f8fafc",
            padding: "12px 20px",
          }}
        >
          <span style={{ fontSize: "12px", color: "#64748b" }}>
            Private, time-limited access (expires in 5 minutes)
          </span>
          <button
            type="button"
            onClick={onClose}
            style={{
              borderRadius: "8px",
              border: "none",
              background: "#1e293b",
              padding: "8px 16px",
              fontSize: "12px",
              fontWeight: 700,
              color: "#ffffff",
              cursor: "pointer",
            }}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
