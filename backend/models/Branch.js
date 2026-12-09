const mongoose = require("mongoose");

const branchSchema = new mongoose.Schema(
  {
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
    supermarketName: {
      type: String,
      default: "",
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    address: {
      type: String,
      default: "",
      trim: true,
    },
    city: {
      type: String,
      default: "",
      trim: true,
    },
    state: {
      type: String,
      default: "",
      trim: true,
    },
    pincode: {
      type: String,
      default: "",
      trim: true,
    },
    phone: {
      type: String,
      default: "",
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    managerName: {
      type: String,
      default: "",
      trim: true,
    },
    managerEmail: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    managerPhone: {
      type: String,
      default: "",
      trim: true,
    },
    username: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    loginUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive"],
      default: "Active",
    },
    lastActivityAt: {
      type: Date,
      default: Date.now,
    },
    activityLogs: [
      {
        action: { type: String, default: "" },
        details: { type: String, default: "" },
        actorName: { type: String, default: "" },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

branchSchema.index({ supermarket: 1, code: 1 }, { unique: true });

module.exports = mongoose.model("Branch", branchSchema);
