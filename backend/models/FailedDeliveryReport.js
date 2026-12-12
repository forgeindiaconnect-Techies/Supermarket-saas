const mongoose = require("mongoose");

const FAILED_DELIVERY_REASONS = [
  "Customer Requested Refund",
  "Wrong Address",
  "Gate Locked",
  "Customer Unreachable",
  "Phone Switched Off",
];

const failedDeliveryReportSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      default: "",
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    driverName: {
      type: String,
      default: "",
    },
    supermarketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supermarket",
      required: true,
      index: true,
    },
    customerName: {
      type: String,
      default: "",
    },
    customerPhone: {
      type: String,
      default: "",
    },
    reason: {
      type: String,
      enum: FAILED_DELIVERY_REASONS,
      required: true,
    },
    remarks: {
      type: String,
      default: "",
      trim: true,
    },
    orderStatusAtReport: {
      type: String,
      default: "Failed",
    },
    resolutionStatus: {
      type: String,
      enum: ["PENDING_REVIEW", "REFUND_REQUESTED", "UNDER_REVIEW", "REATTEMPT_SCHEDULED", "RESOLVED"],
      default: "PENDING_REVIEW",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    adminNotes: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

failedDeliveryReportSchema.index({ supermarketId: 1, createdAt: -1 });

module.exports = mongoose.model("FailedDeliveryReport", failedDeliveryReportSchema);
module.exports.FAILED_DELIVERY_REASONS = FAILED_DELIVERY_REASONS;
