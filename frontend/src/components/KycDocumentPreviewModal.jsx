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
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative flex w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        style={{ maxHeight: "90vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {title || "KYC Document Preview"}
              </h3>
              {docData?.originalFileName && (
                <p className="text-xs text-slate-500">{docData.originalFileName}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            aria-label="Close document preview"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4">
          {loading ? (
            <div className="flex flex-col items-center gap-2 py-12 text-slate-600">
              <Loader2 className="h-8 w-8 animate-spin text-emerald-600" />
              <span className="text-sm font-medium">Loading secure document...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center gap-2 py-12 text-center text-red-600">
              <AlertCircle className="h-8 w-8" />
              <span className="text-sm font-semibold">{error}</span>
            </div>
          ) : isPdf ? (
            <iframe
              src={docData.signedUrl}
              title={title || "KYC PDF Preview"}
              className="h-[70vh] w-full rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <img
              src={docData.signedUrl}
              alt={title || "KYC Document"}
              className="max-h-[72vh] max-w-full rounded-lg object-contain shadow-md"
            />
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
          <span className="text-xs text-slate-500">
            Private, time-limited access (expires in 5 minutes)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
