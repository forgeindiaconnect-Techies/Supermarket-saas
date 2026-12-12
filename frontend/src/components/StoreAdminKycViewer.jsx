import React, { useEffect, useState } from "react";
import { ShieldCheck, Eye, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import api from "../services/api";
import KycDocumentPreviewModal from "./KycDocumentPreviewModal";

const LABELS = {
  AADHAAR: "Aadhaar Card",
  PAN: "PAN Card",
  VOTER_ID: "Voter ID",
  SHOP_LICENSE: "Shop License",
};

export default function StoreAdminKycViewer({ supermarketId }) {
  const [loading, setLoading] = useState(true);
  const [docs, setDocs] = useState([]);
  const [error, setError] = useState("");
  const [previewDoc, setPreviewDoc] = useState(null);

  useEffect(() => {
    if (!supermarketId) return;
    let cancelled = false;

    async function loadKyc() {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/kyc/supermarket/${supermarketId}`);
        if (!cancelled) {
          if (res.data?.success) {
            setDocs(res.data.documents || []);
          } else {
            setError(res.data?.message || "Failed to load KYC documents.");
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || "Failed to load KYC documents.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadKyc();
    return () => {
      cancelled = true;
    };
  }, [supermarketId]);

  if (!supermarketId) return null;

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <ShieldCheck className="h-5 w-5 text-emerald-600" />
        <h4 className="text-sm font-bold text-slate-900">Store Admin KYC Documents</h4>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 py-4 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-600" />
          <span>Loading KYC records...</span>
        </div>
      ) : error ? (
        <p className="text-xs font-medium text-red-600">{error}</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {docs.map((doc) => {
            const label = LABELS[doc.documentType] || doc.documentType;
            const isUploaded = doc.status === "UPLOADED" && doc._id;

            return (
              <div
                key={doc.documentType}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-slate-50 p-3"
              >
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800">{label}</span>
                    {isUploaded ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3 w-3" /> Uploaded
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                        <AlertTriangle className="h-3 w-3" /> Missing
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">
                    No: <span className="font-mono font-semibold">{doc.maskedNumber}</span>
                  </p>
                </div>

                {isUploaded && (
                  <button
                    type="button"
                    onClick={() => setPreviewDoc({ docId: doc._id, title: label })}
                    className="mt-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>View Document</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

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
