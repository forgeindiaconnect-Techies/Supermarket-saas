import React, { useState } from "react";
import { Camera, Image as ImageIcon, Trash2, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import API from "../services/api";

const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export default function DriverPhotoUpload({ photoUrl, onChange, error: externalError }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFileSelected = async (file) => {
    if (!file) return;
    setError("");

    if (!ALLOWED_TYPES.includes((file.type || "").toLowerCase())) {
      setError("Only JPG, JPEG, and PNG images are allowed.");
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setError("Photo size must not exceed 5 MB.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("photo", file);

      const res = await API.post("/delivery/staff/upload-photo", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      if (res.data?.success && res.data?.photoUrl) {
        onChange({ photoUrl: res.data.photoUrl, photoPublicId: res.data.publicId || "" });
      } else {
        throw new Error(res.data?.message || "Failed to upload driver photo.");
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const displayError = error || externalError;

  return (
    <div style={{ marginBottom: "14px" }}>
      <label style={{ display: "block", fontSize: "13px", fontWeight: 700, color: "#1e293b", marginBottom: "6px" }}>
        Driver Photo <span style={{ color: "#dc2626" }}>*</span>{" "}
        <span style={{ fontSize: "11px", fontWeight: 500, color: "#64748b" }}>(JPG, JPEG, PNG • Max 5 MB)</span>
      </label>

      {photoUrl ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            padding: "10px 12px",
            borderRadius: "10px",
            border: "1px solid #a7f3d0",
            background: "#f0fdf4",
          }}
        >
          <img
            src={photoUrl}
            alt="Driver Preview"
            style={{
              width: "56px",
              height: "56px",
              borderRadius: "50%",
              objectFit: "cover",
              border: "2px solid #059669",
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px", fontSize: "12px", fontWeight: 700, color: "#065f46" }}>
              <CheckCircle2 size={14} /> Photo Uploaded
            </div>
            <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  background: "#ffffff",
                  border: "1px solid #cbd5e1",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#334155",
                  cursor: "pointer",
                }}
              >
                <ImageIcon size={12} /> Change
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileSelected(f);
                    e.target.value = "";
                  }}
                />
              </label>
              <button
                type="button"
                onClick={() => onChange({ photoUrl: "", photoPublicId: "" })}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  padding: "4px 10px",
                  borderRadius: "6px",
                  background: "#fee2e2",
                  border: "none",
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "#b91c1c",
                  cursor: "pointer",
                }}
              >
                <Trash2 size={12} /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <label
            style={{
              flex: 1,
              minWidth: "130px",
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              padding: "10px 12px",
              borderRadius: "8px",
              border: "1px dashed #94a3b8",
              background: "#f8fafc",
              fontSize: "12px",
              fontWeight: 600,
              color: "#334155",
              cursor: uploading ? "not-allowed" : "pointer",
            }}
          >
            {uploading ? <Loader2 size={15} /> : <ImageIcon size={15} color="#059669" />}
            <span>{uploading ? "Uploading..." : "Choose from Gallery"}</span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              style={{ display: "none" }}
              disabled={uploading}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileSelected(f);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      )}

      {displayError && (
        <div style={{ display: "flex", alignItems: "center", gap: "5px", marginTop: "6px", fontSize: "12px", fontWeight: 600, color: "#dc2626" }}>
          <AlertCircle size={13} />
          <span>{displayError}</span>
        </div>
      )}
    </div>
  );
}
