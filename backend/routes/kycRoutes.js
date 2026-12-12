const express = require("express");
const multer = require("multer");
const { cloudinary } = require("../config/cloudinary");
const KycDocument = require("../models/KycDocument");
const { authMiddleware, requireSuperAdmin } = require("../middleware/authMiddleware");

const router = express.Router();

const ALLOWED_MIMES = ["image/jpeg", "image/jpg", "image/png", "application/pdf"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIMES.includes((file.mimetype || "").toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPG, JPEG, PNG, and PDF files are allowed."), false);
    }
  },
});

function maskDocumentNumber(docNumber) {
  const clean = String(docNumber || "").trim();
  if (clean.length <= 4) return "XXXX";
  return `${"X".repeat(clean.length - 4)}${clean.slice(-4)}`;
}

function uploadBufferToCloudinary(buffer, options) {
  return new Promise((resolve, reject) => {
    if (!cloudinary) {
      return reject(new Error("Cloudinary SDK is not configured on the server."));
    }
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) return reject(error);
      resolve(result);
    });
    stream.end(buffer);
  });
}

// POST /api/kyc/upload - Upload Aadhaar, PAN, or Voter ID to private Cloudinary storage
router.post("/upload", authMiddleware, requireSuperAdmin, (req, res) => {
  upload.single("document")(req, res, async (err) => {
    if (err) {
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? "File size exceeds the 5 MB maximum limit."
          : err.message || "File upload failed.";
      return res.status(400).json({ success: false, message: msg });
    }

    try {
      const { documentType, documentNumber, supermarketId, storeAdminId } = req.body;
      const normalizedType = String(documentType || "").trim().toUpperCase();

      if (!["AADHAAR", "PAN", "VOTER_ID", "SHOP_LICENSE"].includes(normalizedType)) {
        return res.status(400).json({
          success: false,
          message: "Invalid documentType. Must be AADHAAR, PAN, VOTER_ID, or SHOP_LICENSE.",
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "Document file is required.",
        });
      }

      const isPdf = req.file.mimetype === "application/pdf";
      const resourceType = isPdf ? "raw" : "image";

      const result = await uploadBufferToCloudinary(req.file.buffer, {
        folder: "supermart_kyc",
        type: "authenticated",
        resource_type: resourceType,
      });

      const doc = await KycDocument.create({
        storeAdminId: storeAdminId || null,
        supermarketId: supermarketId || null,
        documentType: normalizedType,
        documentNumber: String(documentNumber).trim(),
        cloudinaryPublicId: result.public_id,
        cloudinarySecureUrl: result.secure_url,
        cloudinaryResourceType: resourceType,
        cloudinaryFormat: result.format || (isPdf ? "pdf" : ""),
        originalFileName: req.file.originalname || `${normalizedType.toLowerCase()}`,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        status: "UPLOADED",
        uploadedBy: req.user._id,
      });

      return res.status(201).json({
        success: true,
        document: {
          _id: doc._id,
          documentType: doc.documentType,
          maskedNumber: maskDocumentNumber(doc.documentNumber),
          status: doc.status,
          mimeType: doc.mimeType,
          originalFileName: doc.originalFileName,
          fileSize: doc.fileSize,
          createdAt: doc.createdAt,
        },
      });
    } catch (uploadErr) {
      console.error("[KYC Upload Error]:", uploadErr.message);
      return res.status(500).json({
        success: false,
        message: uploadErr.message || "Failed to upload KYC document.",
      });
    }
  });
});

// POST /api/kyc/link - Associate uploaded KYC documents with a newly created Store Admin & Supermarket
router.post("/link", authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { documentIds, storeAdminId, supermarketId } = req.body;
    if (!Array.isArray(documentIds) || documentIds.length === 0 || !storeAdminId || !supermarketId) {
      return res.status(400).json({
        success: false,
        message: "documentIds, storeAdminId, and supermarketId are required.",
      });
    }

    await KycDocument.updateMany(
      { _id: { $in: documentIds } },
      { $set: { storeAdminId, supermarketId } }
    );

    return res.json({ success: true, message: "KYC documents linked successfully." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to link KYC documents." });
  }
});

// GET /api/kyc/supermarket/:supermarketId - List KYC status & masked numbers for a supermarket's Store Admin
router.get("/supermarket/:supermarketId", authMiddleware, async (req, res) => {
  try {
    const { supermarketId } = req.params;
    const role = String(req.user?.role || "").toUpperCase();

    if (role !== "SUPER_ADMIN") {
      if (role !== "STORE_ADMIN" || String(req.user?.supermarket || "") !== String(supermarketId)) {
        return res.status(403).json({
          success: false,
          message: "Access denied. You can only view your own supermarket's KYC records.",
        });
      }
    }

    const docs = await KycDocument.find({ supermarketId })
      .sort({ createdAt: -1 })
      .lean();

    const byType = {
      AADHAAR: null,
      PAN: null,
      VOTER_ID: null,
      SHOP_LICENSE: null,
    };

    for (const d of docs) {
      if (!byType[d.documentType]) {
        byType[d.documentType] = {
          _id: d._id,
          documentType: d.documentType,
          maskedNumber: maskDocumentNumber(d.documentNumber),
          status: d.status || "UPLOADED",
          verificationStatus: d.verificationStatus || "PENDING",
          rejectionRemarks: d.rejectionRemarks || "",
          mimeType: d.mimeType,
          originalFileName: d.originalFileName,
          fileSize: d.fileSize,
          createdAt: d.createdAt,
        };
      }
    }

    const summary = ["AADHAAR", "PAN", "VOTER_ID", "SHOP_LICENSE"].map((type) => {
      if (byType[type]) return byType[type];
      return {
        _id: null,
        documentType: type,
        maskedNumber: "Not provided",
        status: "MISSING",
        verificationStatus: "PENDING",
        rejectionRemarks: "",
        mimeType: "",
        originalFileName: "",
        fileSize: 0,
        createdAt: null,
      };
    });

    return res.json({ success: true, documents: summary });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch KYC documents." });
  }
});

// GET /api/kyc/:docId/view - Generate time-limited signed URL for authorized viewing
router.get("/:docId/view", authMiddleware, async (req, res) => {
  try {
    const doc = await KycDocument.findById(req.params.docId).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: "KYC document not found." });
    }

    const role = String(req.user?.role || "").toUpperCase();
    if (role !== "SUPER_ADMIN") {
      if (
        role !== "STORE_ADMIN" ||
        String(req.user?.supermarket || "") !== String(doc.supermarketId || "")
      ) {
        return res.status(403).json({
          success: false,
          message: "Access denied. Unauthorized to view this KYC document.",
        });
      }
    }

    if (!cloudinary) {
      return res.status(500).json({ success: false, message: "Cloudinary SDK not configured." });
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 300; // 5-minute time-limited access
    const signedUrl = cloudinary.url(doc.cloudinaryPublicId, {
      type: "authenticated",
      resource_type: doc.cloudinaryResourceType || "image",
      sign_url: true,
      expires_at: expiresAt,
      secure: true,
    });

    return res.json({
      success: true,
      signedUrl,
      mimeType: doc.mimeType,
      documentType: doc.documentType,
      originalFileName: doc.originalFileName,
      expiresInSeconds: 300,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to generate document access URL." });
  }
});

// PUT /api/kyc/:docId/verify - Super Admin Approve or Reject KYC document
router.put("/:docId/verify", authMiddleware, requireSuperAdmin, async (req, res) => {
  try {
    const { verificationStatus, rejectionRemarks } = req.body;
    const statusNorm = String(verificationStatus || "").toUpperCase();
    if (!["APPROVED", "REJECTED"].includes(statusNorm)) {
      return res.status(400).json({
        success: false,
        message: "verificationStatus must be APPROVED or REJECTED.",
      });
    }

    const updated = await KycDocument.findByIdAndUpdate(
      req.params.docId,
      {
        $set: {
          verificationStatus: statusNorm,
          rejectionRemarks: statusNorm === "REJECTED" ? String(rejectionRemarks || "").trim() : "",
          verifiedBy: req.user._id,
          verifiedAt: new Date(),
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: "KYC document not found." });
    }
    return res.json({ success: true, document: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to verify KYC document." });
  }
});

module.exports = router;
