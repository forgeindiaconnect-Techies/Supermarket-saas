const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ["SUPER_ADMIN", "STORE_ADMIN", "STORE_MANAGER", "BRANCH_USER", "ADMIN", "DELIVERY_STAFF", "DELIVERY_ADMIN"],
      default: "STORE_ADMIN",
    },
    supermarket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Supermarket",
      default: null,
    },
    supermarketCode: {
      type: String,
      default: "",
    },
    supermarketName: {
      type: String,
      default: "",
    },
    branch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Branch",
      default: null,
    },
    branchCode: {
      type: String,
      default: "",
    },
    branchName: {
      type: String,
      default: "",
    },
    phone: {
      type: String,
      default: "",
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      set: (v) => (v ? String(v).trim().toLowerCase() : ""),
    },
    forcePasswordChange: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      enum: ["Active", "Inactive", "Suspended"],
      default: "Active",
    },
    lastLogin: {
      type: Date,
      default: null,
    },
    photoUrl: {
      type: String,
      default: "",
    },
    photoPublicId: {
      type: String,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

userSchema.pre("save", async function () {
  if (this.email) {
    this.email = String(this.email).trim().toLowerCase();
  }
  if (this.username) {
    this.username = String(this.username).trim().toLowerCase();
  }
  if (!this.isModified("password")) return;
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

module.exports = mongoose.model("User", userSchema);

