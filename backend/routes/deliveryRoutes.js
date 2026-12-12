const express = require("express");
const multer = require("multer");
const { cloudinary } = require("../config/cloudinary");
const router = express.Router();
const {
  getDeliveryProfile,
  getDeliveryOrders,
  updateDeliveryOrderStatus,
  updateDeliveryLocation,
  getDeliveryAnalytics,
  getDeliveryStaff,
  createDeliveryStaff,
  updateDeliveryStaff,
  toggleDeliveryStaffStatus,
  assignOrderToStaff,
} = require("../controllers/deliveryController");
const { authMiddleware, requireAuth } = require("../middleware/authMiddleware");
const Order = require("../models/Order");
const FailedDeliveryReport = require("../models/FailedDeliveryReport");
const { FAILED_DELIVERY_REASONS } = FailedDeliveryReport;

// Middleware to ensure user is an authorized delivery or store admin personnel
const requireDeliveryOrStoreAdmin = (req, res, next) => {
  const allowedRoles = ["DELIVERY_STAFF", "DELIVERY_ADMIN", "STORE_ADMIN", "STORE_MANAGER", "ADMIN", "SUPER_ADMIN"];
  if (!req.user || !allowedRoles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: "Access denied. Delivery Dashboard or Store Admin authorization required.",
    });
  }
  next();
};

router.use(authMiddleware, requireAuth, requireDeliveryOrStoreAdmin);

// Dedicated Delivery Dashboard Routes
router.get("/profile", getDeliveryProfile);
router.get("/orders", getDeliveryOrders);
router.put("/orders/:id/status", updateDeliveryOrderStatus);
router.post("/orders/:id/fail", async (req, res) => {
  try {
    const { reason, remarks } = req.body;
    if (!FAILED_DELIVERY_REASONS.includes(reason)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid failed delivery reason.",
      });
    }

    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found." });
    }

    const supermarketId = req.user.supermarket || order.supermarket;
    order.deliveryStatus = "Failed";
    order.failureReason = reason;
    order.failureRemarks = String(remarks || "").trim();
    await order.save();

    const resolutionStatus =
      reason === "Customer Requested Refund" ? "REFUND_REQUESTED" : "PENDING_REVIEW";

    const report = await FailedDeliveryReport.create({
      orderId: order._id,
      orderNumber: order.orderNumber || String(order._id),
      driverId: req.user._id,
      driverName: req.user.name || req.user.username || "Driver",
      supermarketId,
      customerName: order.customerName || "",
      customerPhone: order.customerPhone || "",
      reason,
      remarks: String(remarks || "").trim(),
      orderStatusAtReport: "Failed",
      resolutionStatus,
    });

    return res.status(201).json({ success: true, report, order });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to submit failed delivery report." });
  }
});

router.get("/failed-reports", async (req, res) => {
  try {
    const supermarketId = req.user.supermarket;
    const filter = {};
    if (req.user.role !== "SUPER_ADMIN" && supermarketId) {
      filter.supermarketId = supermarketId;
    }
    if (req.query.reason && req.query.reason !== "ALL") {
      filter.reason = req.query.reason;
    }

    const reports = await FailedDeliveryReport.find(filter)
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ success: true, reports });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch failed delivery reports." });
  }
});

router.put("/failed-reports/:id/resolve", async (req, res) => {
  try {
    const allowed = ["STORE_ADMIN", "STORE_MANAGER", "ADMIN", "SUPER_ADMIN"];
    if (!allowed.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Only Store Admin or Manager can resolve reports." });
    }

    const { resolutionStatus, adminNotes } = req.body;
    const filter = { _id: req.params.id };
    if (req.user.role !== "SUPER_ADMIN" && req.user.supermarket) {
      filter.supermarketId = req.user.supermarket;
    }

    const updated = await FailedDeliveryReport.findOneAndUpdate(
      filter,
      {
        $set: {
          resolutionStatus: resolutionStatus || "UNDER_REVIEW",
          adminNotes: String(adminNotes || "").trim(),
          reviewedBy: req.user._id,
          reviewedAt: new Date(),
        },
      },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: "Report not found." });
    }
    return res.json({ success: true, report: updated });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to update report resolution." });
  }
});
router.put("/orders/:id/location", updateDeliveryLocation);
router.post("/orders/:id/assign", assignOrderToStaff);
router.get("/analytics", getDeliveryAnalytics);

// Store Admin Delivery Staff Management Routes
const driverPhotoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ["image/jpeg", "image/jpg", "image/png"];
    if (allowed.includes((file.mimetype || "").toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, JPEG, and PNG images are allowed."), false);
    }
  },
});

router.post("/staff/upload-photo", (req, res) => {
  driverPhotoUpload.single("photo")(req, res, async (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.code === "LIMIT_FILE_SIZE" ? "Photo must be under 5 MB." : err.message,
      });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Photo file is required." });
    }
    if (!cloudinary) {
      return res.status(500).json({ success: false, message: "Cloudinary is not configured." });
    }
    try {
      const result = await new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          { folder: "supermart_drivers", resource_type: "image" },
          (error, data) => (error ? reject(error) : resolve(data))
        );
        stream.end(req.file.buffer);
      });
      return res.json({
        success: true,
        photoUrl: result.secure_url,
        publicId: result.public_id,
      });
    } catch (uploadErr) {
      return res.status(500).json({ success: false, message: uploadErr.message || "Upload failed." });
    }
  });
});

router.get("/staff", getDeliveryStaff);
router.post("/staff", createDeliveryStaff);
router.put("/staff/:id", updateDeliveryStaff);
router.put("/staff/:id/status", toggleDeliveryStaffStatus);

module.exports = router;

