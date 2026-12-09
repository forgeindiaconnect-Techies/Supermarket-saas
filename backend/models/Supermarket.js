const mongoose = require("mongoose");

const supermarketSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
    },
    tagline: {
      type: String,
      default: "Smart Supermarket & Instant Gate Clearance",
      trim: true,
    },
    address: {
      type: String,
      default: "123 Market High Street",
      trim: true,
    },
    city: {
      type: String,
      default: "Bangalore",
      trim: true,
    },
    state: {
      type: String,
      default: "Karnataka",
      trim: true,
    },
    pincode: {
      type: String,
      default: "560001",
      trim: true,
    },
    phone: {
      type: String,
      default: "+91 98765 43210",
      trim: true,
    },
    email: {
      type: String,
      default: "store@grocerease.store",
      trim: true,
      lowercase: true,
      set: (v) => (v ? String(v).trim().toLowerCase() : ""),
      match: [/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/, "Please enter a valid lowercase email address."],
    },
    adminUsername: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    adminPassword: {
      type: String,
      default: "StoreAdmin@123",
    },
    adminName: {
      type: String,
      default: "Store Admin",
      trim: true,
    },
    managerUsername: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    managerPassword: {
      type: String,
      default: "",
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
    ownerName: {
      type: String,
      trim: true,
      default: "",
    },
    contactPerson: {
      type: String,
      trim: true,
      default: "",
    },
    gstNumber: {
      type: String,
      trim: true,
      default: "",
    },
    storeType: {
      type: String,
      default: "Grocery & Supermarket",
      trim: true,
    },
    billingCycle: {
      type: String,
      enum: ["Monthly", "Yearly"],
      default: "Monthly",
    },
    subscriptionAmount: {
      type: Number,
      default: 19999,
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
    },
    trialPeriodDays: {
      type: Number,
      default: 0,
    },
    autoRenewal: {
      type: Boolean,
      default: true,
    },
    planFeatures: [
      {
        type: String,
      },
    ],
    branchesCount: {
      type: Number,
      default: 1,
    },
    registeredBranchLimit: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
    maxStaffUsers: {
      type: Number,
      default: 15,
    },
    timeZone: {
      type: String,
      default: "Asia/Kolkata",
    },
    forcePasswordChange: {
      type: Boolean,
      default: true,
    },
    sendCredentialsEmail: {
      type: Boolean,
      default: true,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive", "Suspended", "Trial"],
      default: "Active",
    },
    chatStatus: {
      type: String,
      enum: ["New", "Unread", "Replied", "Resolved"],
      default: "New",
    },
    plan: {
      type: String,
      default: "Premium",
      trim: true,
    },
    maxProducts: {
      type: Number,
      default: 5000,
    },
    logoUrl: {
      type: String,
      default: "",
    },
    themeColor: {
      type: String,
      default: "#1455d9",
    },
    // Purchase Mode Availability Configuration (Fixed by Super Admin)
    onlineDeliveryAvailable: {
      type: Boolean,
      default: false,
    },
    selfPickupAvailable: {
      type: Boolean,
      default: true,
    },
    // Backwards compatibility aliases
    onlineAvailable: {
      type: Boolean,
      default: false,
    },
    offlineAvailable: {
      type: Boolean,
      default: true,
    },
    // Dedicated Delivery Dashboard & Fleet Configuration (Online Delivery Only)
    deliveryBannerUrl: {
      type: String,
      default: "",
    },
    deliveryCredentials: {
      username: { type: String, default: "", trim: true, lowercase: true },
      password: { type: String, default: "" },
      staffName: { type: String, default: "Delivery Fleet" },
      phone: { type: String, default: "" },
      active: { type: Boolean, default: false },
    },
    settings: {
      currency: { type: String, default: "₹" },
      taxRate: { type: Number, default: 5 },
      turnstilesCount: { type: Number, default: 4 },
      allowCashPayment: { type: Boolean, default: true },
      allowUpiPayment: { type: Boolean, default: true },
    },
  },
  {
    timestamps: true,
  }
);

supermarketSchema.pre("save", async function () {
  if (this.email) {
    this.email = String(this.email).trim().toLowerCase();
  }
  if (this.adminUsername) {
    this.adminUsername = String(this.adminUsername).trim().toLowerCase();
  }
  // Sync onlineDeliveryAvailable, selfPickupAvailable, onlineAvailable, and offlineAvailable
  const deliveryAvail = this.onlineDeliveryAvailable === true;
  const pickupAvail = this.selfPickupAvailable === true;

  if (this.onlineDeliveryAvailable !== undefined || this.selfPickupAvailable !== undefined) {
    this.onlineAvailable = Boolean(deliveryAvail || pickupAvail);
  } else if (this.onlineAvailable !== undefined && this.onlineAvailable !== null) {
    this.onlineDeliveryAvailable = Boolean(this.onlineAvailable);
  }

  if (this.selfPickupAvailable !== undefined) {
    this.offlineAvailable = Boolean(pickupAvail);
  } else if (this.offlineAvailable !== undefined && this.offlineAvailable !== null) {
    this.selfPickupAvailable = Boolean(this.offlineAvailable);
  }
});

supermarketSchema.index({ code: 1 }, { unique: true });
supermarketSchema.index({ status: 1 });

module.exports = mongoose.model("Supermarket", supermarketSchema);

