import React, { useState } from "react";
import { Upload, Eye, CheckCircle2, AlertCircle, Loader2, ShieldCheck } from "lucide-react";
import api from "../services/api";
import KycDocumentPreviewModal from "./KycDocumentPreviewModal";

const DOC_TYPES = [
  { key: "AADHAAR", label: "Aadhaar Card", placeholder: "Enter 12-digit Aadhaar Number" },
  { key: "PAN", label: "PAN Card", placeholder: "Enter 10-character PAN Number" },
  { key: "VOTER_ID", label: "Voter ID", placeholder: "Enter Voter ID Number" },
  { key: "SHOP_LICENSE", label: "Shop License", placeholder: "Enter Shop License Number" },
];

const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function KycDocumentsSection({ kycDocs, setKycDocs }) {
  const [previewDoc, setPreviewDoc] = useState(null);

  const handleNumberChange = (key, value) => {
    setKycDocs((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        documentNumber: value,
      },
    }));
  };

  const handleFileUpload = async (key, label, file) => {
    if (!file) return;

    const currentNumber = String(kycDocs[key]?.documentNumber || "").trim();

    if (!ALLOWED_TYPES.includes((file.type || "").toLowerCase())) {
      setKycDocs((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          status: "FAILED",
          error: "Only JPG, JPEG, PNG, and PDF files are allowed.",
        },
      }));
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setKycDocs((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          status: "FAILED",
          error: "File size must not exceed 5 MB.",
        },
      }));
      return;
    }

    setKycDocs((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] || {}),
        status: "UPLOADING",
        error: "",
      },
    }));

    try {
      const formData = new FormData();
      formData.append("document", file);
      formData.append("documentType", key);
      formData.append("documentNumber", currentNumber);

      const res = await api.post("/kyc/upload", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success && res.data?.document) {
        setKycDocs((prev) => ({
          ...prev,
          [key]: {
            ...(prev[key] || {}),
            _id: res.data.document._id,
            maskedNumber: res.data.document.maskedNumber,
            originalFileName: res.data.document.originalFileName,
            status: "UPLOADED",
            error: "",
          },
        }));
      } else {
        throw new Error(res.data?.message || "Upload failed");
      }
    } catch (err) {
      setKycDocs((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] || {}),
          status: "FAILED",
          error: err.response?.data?.message || err.message || "Upload failed",
        },
      }));
    }
  };

  return (
    <div
      style={{
        marginTop: "24px",
        borderRadius: "16px",
        border: "1px solid #a7f3d0",
        background: "#f0fdf4",
        padding: "20px",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "10px",
          marginBottom: "16px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <ShieldCheck size={20} color="#047857" />
          <h4 style={{ margin: 0, fontSize: "16px", fontWeight: 700, color: "#0f172a" }}>
            Identity &amp; KYC Documents
          </h4>
        </div>
        <span
          style={{
            borderRadius: "999px",
            background: "#fee2e2",
            color: "#b91c1c",
            padding: "4px 12px",
            fontSize: "12px",
            fontWeight: 700,
          }}
        >
          All 4 Documents Mandatory (JPG, PNG, PDF • Max 5 MB)
        </span>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: "16px",
        }}
      >
        {DOC_TYPES.map(({ key, label, placeholder }) => {
          const state = kycDocs[key] || {};
          const isUploaded = state.status === "UPLOADED" && state._id;
          const isUploading = state.status === "UPLOADING";
          const isFailed = state.status === "FAILED";

          return (
            <div
              key={key}
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                borderRadius: "12px",
                border: "1px solid #e2e8f0",
                background: "#ffffff",
                padding: "16px",
                boxShadow: "0 1px 3px rgba(15, 23, 42, 0.05)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "8px",
                    marginBottom: "10px",
                  }}
                >
                  <span style={{ fontSize: "14px", fontWeight: 700, color: "#1e293b" }}>
                    {label} <span style={{ color: "#dc2626" }}>*</span>
                  </span>

                  {isUploaded ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        borderRadius: "999px",
                        background: "#d1fae5",
                        color: "#065f46",
                        padding: "3px 9px",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      <CheckCircle2 size={13} /> Uploaded
                    </span>
                  ) : isUploading ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        borderRadius: "999px",
                        background: "#fef3c7",
                        color: "#92400e",
                        padding: "3px 9px",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      <Loader2 size={13} /> Uploading...
                    </span>
                  ) : isFailed ? (
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "4px",
                        borderRadius: "999px",
                        background: "#fee2e2",
                        color: "#b91c1c",
                        padding: "3px 9px",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      <AlertCircle size={13} /> Failed
                    </span>
                  ) : (
                    <span
                      style={{
                        borderRadius: "999px",
                        background: "#f1f5f9",
                        color: "#475569",
                        padding: "3px 9px",
                        fontSize: "11px",
                        fontWeight: 700,
                      }}
                    >
                      Missing
                    </span>
                  )}
                </div>

                <input
                  type="text"
                  value={state.documentNumber || ""}
                  onChange={(e) => handleNumberChange(key, e.target.value)}
                  placeholder={placeholder}
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    borderRadius: "8px",
                    border: "1px solid #cbd5e1",
                    padding: "9px 12px",
                    fontSize: "13px",
                    color: "#0f172a",
                    marginBottom: "10px",
                    outline: "none",
                  }}
                />

                {state.error && (
                  <p style={{ margin: "0 0 8px 0", fontSize: "12px", fontWeight: 600, color: "#dc2626" }}>
                    {state.error}
                  </p>
                )}
                {isUploaded && state.originalFileName && (
                  <p
                    style={{
                      margin: "0 0 8px 0",
                      fontSize: "12px",
                      color: "#64748b",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    File: {state.originalFileName}
                  </p>
                )}
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px", marginTop: "6px" }}>
                <label
                  style={{
                    flex: 1,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "6px",
                    borderRadius: "8px",
                    background: "#059669",
                    color: "#ffffff",
                    padding: "9px 12px",
                    fontSize: "12px",
                    fontWeight: 700,
                    cursor: isUploading ? "not-allowed" : "pointer",
                  }}
                >
                  <Upload size={14} />
                  <span>{isUploaded ? "Replace" : "Upload"}</span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                    style={{ display: "none" }}
                    disabled={isUploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileUpload(key, label, f);
                      e.target.value = "";
                    }}
                  />
                </label>

                {isUploaded && (
                  <button
                    type="button"
                    onClick={() => setPreviewDoc({ docId: state._id, title: label })}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      borderRadius: "8px",
                      border: "1px solid #cbd5e1",
                      background: "#f8fafc",
                      color: "#334155",
                      padding: "9px 12px",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    <Eye size={14} />
                    <span>View Document</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {previewDoc && (
        <KycDocumentPreviewModal
          docId={previewDoc.docId}
          title={previewDoc.title}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
}
