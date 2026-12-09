const mongoose = require("mongoose");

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

const RESOLUTION_TYPES = [
  "Refund Request",
  "Replacement Request",
  "Return Request",
  "Store Assistance",
  "Other / Contact Me",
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

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    customerName: {
      type: String,
      default: "",
      trim: true,
    },
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Order",
      required: true,
      index: true,
    },
    orderNumber: {
      type: String,
      required: true,
      trim: true,
    },
    supermarket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supermarket",
      required: true,
      index: true,
    },
    supermarketCode: {
      type: String,
      default: "",
      trim: true,
    },
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
      index: true,
    },
    branchCode: {
      type: String,
      default: "",
      trim: true,
    },
    branchName: {
      type: String,
      default: "",
      trim: true,
    },
    affectedProducts: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Product",
          default: null,
        },
        name: { type: String, required: true, trim: true },
        imageUrl: { type: String, default: "" },
        quantity: { type: Number, default: 1 },
        price: { type: Number, default: 0 },
      },
    ],
    problemType: {
      type: String,
      enum: PROBLEM_TYPES,
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    evidenceImages: [
      {
        type: String,
      },
    ],
    requestedResolution: {
      type: String,
      enum: RESOLUTION_TYPES,
      required: true,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: "Submitted",
      index: true,
    },
    responses: [
      {
        message: { type: String, required: true, trim: true },
        isInternalNote: { type: Boolean, default: false },
        senderName: { type: String, default: "" },
        senderRole: { type: String, default: "" },
        senderId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    statusHistory: [
      {
        previousStatus: { type: String, default: "" },
        newStatus: { type: String, required: true },
        updatedBy: { type: String, default: "" },
        updatedById: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
        role: { type: String, default: "" },
        notes: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

complaintSchema.statics.PROBLEM_TYPES = PROBLEM_TYPES;
complaintSchema.statics.RESOLUTION_TYPES = RESOLUTION_TYPES;
complaintSchema.statics.COMPLAINT_STATUSES = COMPLAINT_STATUSES;

module.exports = mongoose.model("Complaint", complaintSchema);
