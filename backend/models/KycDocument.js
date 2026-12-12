const mongoose = require("mongoose");

const kycDocumentSchema = new mongoose.Schema(
  {
    storeAdminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    supermarketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supermarket",
      default: null,
      index: true,
    },
    documentType: {
      type: String,
      enum: ["AADHAAR", "PAN", "VOTER_ID", "SHOP_LICENSE"],
      required: true,
    },
    documentNumber: {
      type: String,
      default: "",
      trim: true,
    },
    cloudinaryPublicId: {
      type: String,
      required: true,
    },
    cloudinarySecureUrl: {
      type: String,
      required: true,
      select: false, // Never expose permanent URL in default queries
    },
    cloudinaryResourceType: {
      type: String,
      enum: ["image", "raw"],
      default: "image",
    },
    cloudinaryFormat: {
      type: String,
      default: "",
    },
    originalFileName: {
      type: String,
      default: "",
    },
    mimeType: {
      type: String,
      default: "",
    },
    fileSize: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ["UPLOADED", "MISSING", "FAILED"],
      default: "UPLOADED",
    },
    verificationStatus: {
      type: String,
      enum: ["PENDING", "APPROVED", "REJECTED"],
      default: "PENDING",
    },
    rejectionRemarks: {
      type: String,
      default: "",
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

kycDocumentSchema.index({ storeAdminId: 1, documentType: 1 });
kycDocumentSchema.index({ supermarketId: 1, documentType: 1 });

module.exports = mongoose.model("KycDocument", kycDocumentSchema);
