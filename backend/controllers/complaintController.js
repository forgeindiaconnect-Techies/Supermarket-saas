const Complaint = require("../models/Complaint");
const Order = require("../models/Order");
const Branch = require("../models/Branch");
const { emitTenantNotification } = require("../utils/notificationEmitter");

const ALLOWED_IMAGE_PREFIXES = ["data:image/jpeg", "data:image/jpg", "data:image/png", "data:image/webp", "http://", "https://"];

function sanitizeEvidenceImages(images) {
  if (!Array.isArray(images)) return [];
  return images
    .filter((img) => typeof img === "string" && img.trim().length > 0)
    .slice(0, 6)
    .filter((img) => ALLOWED_IMAGE_PREFIXES.some((prefix) => img.trim().toLowerCase().startsWith(prefix)));
}

// POST /api/complaints - Customer submits a complaint/query for a delivered order
exports.createComplaint = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "CUSTOMER") {
      return res.status(403).json({ success: false, message: "Only authenticated customers can submit complaints." });
    }

    const { orderId, affectedProducts, problemType, description, evidenceImages, requestedResolution } = req.body;

    if (!orderId) {
      return res.status(400).json({ success: false, message: "Order ID is required." });
    }
    if (!description || !String(description).trim()) {
      return res.status(400).json({ success: false, message: "Please describe the issue with your product." });
    }

    // Verify order belongs to logged-in customer
    const order = await Order.findOne({
      _id: orderId,
      "customer.customerId": req.user._id,
    });

    if (!order) {
      return res.status(404).json({ success: false, message: "Order not found for your account." });
    }

    // Verify order is delivered
    const dStatus = String(order.deliveryStatus || "").toLowerCase();
    const oStatus = String(order.status || "").toLowerCase();
    const isDelivered = dStatus === "delivered" || dStatus === "completed" || oStatus === "completed";
    if (!isDelivered) {
      return res.status(400).json({
        success: false,
        message: "Complaints can only be submitted after the order has been delivered.",
      });
    }

    // Validate affected products belong to this order
    const orderItems = Array.isArray(order.items) ? order.items : [];
    const selectedList = Array.isArray(affectedProducts) ? affectedProducts : [];
    const validatedProducts = [];

    for (const sel of selectedList) {
      const match = orderItems.find(
        (item) =>
          (sel.product && item.product && String(item.product) === String(sel.product)) ||
          (sel.name && item.name && item.name.toLowerCase() === String(sel.name).trim().toLowerCase())
      );
      if (!match) {
        return res.status(400).json({
          success: false,
          message: `Product "${sel.name || sel.product}" does not belong to this order.`,
        });
      }
      validatedProducts.push({
        product: match.product || null,
        name: match.name,
        imageUrl: match.imageUrl || "",
        quantity: match.quantity || 1,
        price: match.price || 0,
      });
    }

    if (validatedProducts.length === 0 && orderItems.length > 0) {
      validatedProducts.push({
        product: orderItems[0].product || null,
        name: orderItems[0].name,
        imageUrl: orderItems[0].imageUrl || "",
        quantity: orderItems[0].quantity || 1,
        price: orderItems[0].price || 0,
      });
    }

    let branchName = "";
    if (order.branch) {
      const branchDoc = await Branch.findById(order.branch).select("name code").lean();
      if (branchDoc) branchName = branchDoc.name;
    }

    const complaintId = `CMP-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;

    const complaint = await Complaint.create({
      complaintId,
      customer: req.user._id,
      customerName: req.user.name || order.customer?.name || "Customer",
      order: order._id,
      orderNumber: order.orderNumber,
      supermarket: order.supermarket,
      supermarketCode: order.supermarketCode || "",
      branch: order.branch || null,
      branchCode: order.branchCode || "",
      branchName,
      affectedProducts: validatedProducts,
      problemType,
      description: String(description).trim(),
      evidenceImages: sanitizeEvidenceImages(evidenceImages),
      requestedResolution,
      status: "Submitted",
      statusHistory: [
        {
          previousStatus: "",
          newStatus: "Submitted",
          updatedBy: req.user.name || "Customer",
          role: "CUSTOMER",
          notes: "Complaint submitted by customer",
          timestamp: new Date(),
        },
      ],
    });

    try {
      const io = req.app?.get("io");
      await emitTenantNotification({
        io,
        supermarketId: order.supermarket,
        supermarketCode: order.supermarketCode,
        type: "COMPLAINT_SUBMITTED",
        title: `New Complaint ${complaintId}`,
        message: `${problemType} reported for Order ${order.orderNumber}${branchName ? ` (${branchName})` : ""}`,
        metadata: {
          complaintId: complaint.complaintId,
          orderId: order.orderNumber,
          branchId: order.branch ? String(order.branch) : null,
          problemType,
        },
      });
    } catch (_) {}

    return res.status(201).json({
      success: true,
      message: "Your query/complaint has been submitted successfully.",
      complaint,
    });
  } catch (error) {
    console.error("Create complaint error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to submit complaint." });
  }
};

// GET /api/complaints/my - Customer's own complaints only (excludes internal notes)
exports.getMyComplaints = async (req, res) => {
  try {
    if (!req.user || req.user.role !== "CUSTOMER") {
      return res.status(403).json({ success: false, message: "Customer authentication required." });
    }

    const complaints = await Complaint.find({ customer: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const sanitized = complaints.map((c) => ({
      ...c,
      responses: (c.responses || []).filter((r) => !r.isInternalNote),
    }));

    return res.status(200).json({ success: true, complaints: sanitized });
  } catch (error) {
    console.error("Get my complaints error:", error);
    return res.status(500).json({ success: false, message: "Failed to load your complaints." });
  }
};

// GET /api/complaints - Authorized Staff/Admin/SuperAdmin complaint listing with strict tenant & branch isolation
exports.getComplaints = async (req, res) => {
  try {
    if (!req.user || req.user.role === "CUSTOMER") {
      return res.status(403).json({ success: false, message: "Access denied." });
    }

    const query = {};
    if (req.user.role === "SUPER_ADMIN") {
      if (req.query.supermarket) query.supermarket = req.query.supermarket;
      if (req.query.branch) query.branch = req.query.branch;
    } else if (req.user.role === "BRANCH_USER") {
      query.supermarket = req.supermarketId;
      query.branch = req.branchId;
    } else {
      // STORE_ADMIN / STORE_MANAGER
      query.supermarket = req.supermarketId;
      if (req.query.branch) query.branch = req.query.branch;
    }

    if (req.query.status) query.status = req.query.status;
    if (req.query.problemType) query.problemType = req.query.problemType;
    if (req.query.orderNumber) query.orderNumber = new RegExp(req.query.orderNumber.trim(), "i");
    if (req.query.complaintId) query.complaintId = new RegExp(req.query.complaintId.trim(), "i");

    const complaints = await Complaint.find(query)
      .sort({ createdAt: -1 })
      .lean();

    const counts = {
      total: complaints.length,
      submitted: complaints.filter((c) => c.status === "Submitted").length,
      underReview: complaints.filter((c) => c.status === "Under Review").length,
      inProgress: complaints.filter((c) => c.status === "In Progress").length,
      approved: complaints.filter((c) => c.status === "Approved").length,
      rejected: complaints.filter((c) => c.status === "Rejected").length,
      resolved: complaints.filter((c) => c.status === "Resolved" || c.status === "Closed").length,
    };

    return res.status(200).json({ success: true, counts, complaints });
  } catch (error) {
    console.error("Get complaints error:", error);
    return res.status(500).json({ success: false, message: "Failed to load complaints." });
  }
};

// GET /api/complaints/:id - Strict authorization check per role
exports.getComplaintById = async (req, res) => {
  try {
    const complaint = await Complaint.findById(req.params.id).lean();
    if (!complaint) {
      return res.status(404).json({ success: false, message: "Complaint not found." });
    }

    if (req.user.role === "CUSTOMER") {
      if (String(complaint.customer) !== String(req.user._id)) {
        return res.status(403).json({ success: false, message: "Access denied." });
      }
      complaint.responses = (complaint.responses || []).filter((r) => !r.isInternalNote);
    } else if (req.user.role === "BRANCH_USER") {
      if (
        String(complaint.supermarket) !== String(req.supermarketId) ||
        String(complaint.branch) !== String(req.branchId)
      ) {
        return res.status(403).json({ success: false, message: "Access denied to another branch's complaint." });
      }
    } else if (req.user.role !== "SUPER_ADMIN") {
      if (String(complaint.supermarket) !== String(req.supermarketId)) {
        return res.status(403).json({ success: false, message: "Access denied to another supermarket's complaint." });
      }
    }

    return res.status(200).json({ success: true, complaint });
  } catch (error) {
    console.error("Get complaint by ID error:", error);
    return res.status(500).json({ success: false, message: "Failed to load complaint details." });
  }
};

// POST /api/complaints/:id/respond - Add response/internal note & update status
exports.respondToComplaint = async (req, res) => {
  try {
    if (!req.user || req.user.role === "CUSTOMER") {
      return res.status(403).json({ success: false, message: "Only authorized staff can respond." });
    }

    const complaint = await Complaint.findById(req.params.id);
    if (!complaint) {
      return res.status(404).json({ success: false, message: "Complaint not found." });
    }

    if (req.user.role === "BRANCH_USER") {
      if (
        String(complaint.supermarket) !== String(req.supermarketId) ||
        String(complaint.branch) !== String(req.branchId)
      ) {
        return res.status(403).json({ success: false, message: "Access denied to another branch's complaint." });
      }
    } else if (req.user.role !== "SUPER_ADMIN") {
      if (String(complaint.supermarket) !== String(req.supermarketId)) {
        return res.status(403).json({ success: false, message: "Access denied." });
      }
    }

    const { message, isInternalNote = false, status } = req.body;

    if (status && status === "Approved" && req.user.role !== "STORE_ADMIN" && req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Only Store Admin or Super Admin can give final refund/replacement approval.",
      });
    }

    if (message && String(message).trim()) {
      complaint.responses.push({
        message: String(message).trim(),
        isInternalNote: Boolean(isInternalNote),
        senderName: req.user.name || "Store Staff",
        senderRole: req.user.role,
        senderId: req.user._id,
        timestamp: new Date(),
      });
    }

    if (status && status !== complaint.status) {
      const prev = complaint.status;
      complaint.status = status;
      complaint.statusHistory.push({
        previousStatus: prev,
        newStatus: status,
        updatedBy: req.user.name || "Store Staff",
        updatedById: req.user._id,
        role: req.user.role,
        notes: message ? String(message).trim() : "",
        timestamp: new Date(),
      });
    }

    await complaint.save();

    return res.status(200).json({
      success: true,
      message: "Complaint updated successfully.",
      complaint,
    });
  } catch (error) {
    console.error("Respond to complaint error:", error);
    return res.status(500).json({ success: false, message: "Failed to update complaint." });
  }
};
