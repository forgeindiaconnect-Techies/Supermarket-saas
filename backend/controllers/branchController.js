const mongoose = require("mongoose");
const Branch = require("../models/Branch");
const Supermarket = require("../models/Supermarket");
const User = require("../models/User");
const Product = require("../models/Product");
const Order = require("../models/Order");

const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

// Helper: compute live DB metrics for a single branch
async function computeBranchMetrics(supermarketId, branchId) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const productFilter = { supermarket: supermarketId, branch: branchId, isActive: { $ne: false } };
  const orderFilter = { supermarket: supermarketId, branch: branchId };

  const [products, orderStats, todayStats] = await Promise.all([
    Product.find(productFilter).select("stock lowStockThreshold").lean(),
    Order.aggregate([
      { $match: orderFilter },
      {
        $group: {
          _id: null,
          totalOrders: { $sum: 1 },
          totalSales: { $sum: { $ifNull: ["$totalAmount", 0] } },
          uniqueCustomers: { $addToSet: "$customer.phone" },
        },
      },
    ]),
    Order.aggregate([
      { $match: { ...orderFilter, createdAt: { $gte: startOfToday } } },
      {
        $group: {
          _id: null,
          todayRevenue: { $sum: { $ifNull: ["$totalAmount", 0] } },
        },
      },
    ]),
  ]);

  let availableStock = 0;
  let lowStockItems = 0;
  for (const p of products) {
    const stk = Number(p.stock || 0);
    const thresh = Number(p.lowStockThreshold ?? 10);
    availableStock += stk;
    if (stk <= thresh) lowStockItems++;
  }

  return {
    totalProducts: products.length,
    availableStock,
    lowStockItems,
    totalOrders: orderStats[0]?.totalOrders || 0,
    totalSales: orderStats[0]?.totalSales || 0,
    totalCustomers: (orderStats[0]?.uniqueCustomers || []).filter(Boolean).length,
    todayRevenue: todayStats[0]?.todayRevenue || 0,
  };
}

// GET /api/branches - List branches & limit info for authenticated supermarket
exports.getBranches = async (req, res) => {
  try {
    const supermarketId = req.supermarketId || req.user?.supermarket?._id || req.user?.supermarket;
    if (!supermarketId) {
      return res.status(400).json({ success: false, message: "Supermarket context is required." });
    }

    const store = await Supermarket.findById(supermarketId).lean();
    if (!store) {
      return res.status(404).json({ success: false, message: "Supermarket not found." });
    }

    const registeredBranchLimit = Math.max(1, Number(store.registeredBranchLimit || store.branchesCount || 1));

    const branchQuery = { supermarket: supermarketId };
    if (req.user?.role === "BRANCH_USER" && req.branchId) {
      branchQuery._id = req.branchId;
    }

    const branches = await Branch.find(branchQuery).sort({ createdAt: 1 }).lean();
    const totalCreated = await Branch.countDocuments({ supermarket: supermarketId });
    const availableSlots = Math.max(0, registeredBranchLimit - totalCreated);

    const enrichedBranches = await Promise.all(
      branches.map(async (b) => {
        const metrics = await computeBranchMetrics(store._id, b._id);
        return { ...b, metrics };
      })
    );

    return res.status(200).json({
      success: true,
      registeredBranchLimit,
      branchesCreated: totalCreated,
      availableSlots,
      branches: enrichedBranches,
    });
  } catch (error) {
    console.error("Get branches error:", error);
    return res.status(500).json({ success: false, message: "Failed to load branches." });
  }
};

// POST /api/branches - Create branch with strict database limit enforcement
exports.createBranch = async (req, res) => {
  try {
    const supermarketId = req.supermarketId || req.user?.supermarket?._id || req.user?.supermarket;
    if (!supermarketId) {
      return res.status(400).json({ success: false, message: "Supermarket context is required." });
    }

    const store = await Supermarket.findById(supermarketId);
    if (!store) {
      return res.status(404).json({ success: false, message: "Supermarket not found." });
    }

    const registeredBranchLimit = Math.max(1, Number(store.registeredBranchLimit || store.branchesCount || 1));
    const currentCount = await Branch.countDocuments({ supermarket: store._id });

    if (currentCount >= registeredBranchLimit) {
      return res.status(403).json({
        success: false,
        message: `You have reached your registered branch limit (${currentCount}/${registeredBranchLimit}).`,
      });
    }

    const {
      name,
      code,
      address = "",
      city = "",
      state = "",
      pincode = "",
      phone = "",
      email = "",
      managerName,
      managerEmail,
      managerPhone,
      username,
      password,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: "Branch name is required." });
    }
    const cleanCode = (code || "").trim().toUpperCase();
    if (!cleanCode) {
      return res.status(400).json({ success: false, message: "Branch code is required." });
    }

    const existingBranchCode = await Branch.findOne({ supermarket: store._id, code: cleanCode });
    if (existingBranchCode) {
      return res.status(400).json({ success: false, message: `Branch code "${cleanCode}" already exists in this supermarket.` });
    }

    const cleanUsername = (username || "").trim().toLowerCase();
    if (!cleanUsername || cleanUsername.length < 3) {
      return res.status(400).json({ success: false, message: "Branch username must be at least 3 characters." });
    }
    if (await User.findOne({ username: cleanUsername })) {
      return res.status(400).json({ success: false, message: `Username "${cleanUsername}" is already taken.` });
    }

    const cleanLoginEmail = (managerEmail || "").trim().toLowerCase();
    if (!cleanLoginEmail || !emailRegex.test(cleanLoginEmail)) {
      return res.status(400).json({ success: false, message: "Valid lowercase branch login email is required." });
    }
    if (await User.findOne({ email: cleanLoginEmail })) {
      return res.status(400).json({ success: false, message: `Login email "${cleanLoginEmail}" is already registered.` });
    }

    const cleanPassword = String(password || "").trim();
    if (!cleanPassword || cleanPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Branch password must be at least 6 characters." });
    }

    if (pincode && !/^\d{6}$/.test(String(pincode).trim())) {
      return res.status(400).json({ success: false, message: "Pincode must be exactly 6 digits." });
    }
    const mPhone10 = String(managerPhone || phone || "").replace(/\D/g, "").slice(-10);
    if (!mPhone10 || !/^[6-9]\d{9}$/.test(mPhone10)) {
      return res.status(400).json({ success: false, message: "Valid 10-digit Indian mobile number starting with 6, 7, 8, or 9 is required." });
    }

    const newBranch = await Branch.create({
      supermarket: store._id,
      supermarketCode: store.code,
      supermarketName: store.name,
      name: name.trim(),
      code: cleanCode,
      address: address.trim(),
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
      phone: phone ? `+91 ${String(phone).replace(/\D/g, "").slice(-10)}` : `+91 ${mPhone10}`,
      email: (email || cleanLoginEmail).trim().toLowerCase(),
      managerName: (managerName || `${name.trim()} Manager`).trim(),
      managerEmail: cleanLoginEmail,
      managerPhone: `+91 ${mPhone10}`,
      username: cleanUsername,
      status: "Active",
      lastActivityAt: new Date(),
      activityLogs: [
        {
          action: "BRANCH_CREATED",
          details: `Branch ${name.trim()} (${cleanCode}) created`,
          actorName: req.user?.name || "Store Admin",
          timestamp: new Date(),
        },
      ],
    });

    // Atomic/race-condition safeguard: verify count did not exceed limit under concurrent requests
    const postCreateCount = await Branch.countDocuments({ supermarket: store._id });
    if (postCreateCount > registeredBranchLimit) {
      await Branch.findByIdAndDelete(newBranch._id).catch(() => {});
      return res.status(403).json({
        success: false,
        message: `You have reached your registered branch limit (${registeredBranchLimit}/${registeredBranchLimit}).`,
      });
    }

    let branchUser;
    try {
      branchUser = await User.create({
        name: (managerName || `${name.trim()} Manager`).trim(),
        username: cleanUsername,
        password: cleanPassword,
        email: cleanLoginEmail,
        phone: `+91 ${mPhone10}`,
        role: "BRANCH_USER",
        supermarket: store._id,
        supermarketCode: store.code,
        supermarketName: store.name,
        branch: newBranch._id,
        branchCode: newBranch.code,
        branchName: newBranch.name,
        status: "Active",
      });
      newBranch.loginUser = branchUser._id;
      await newBranch.save();
    } catch (userErr) {
      await Branch.findByIdAndDelete(newBranch._id).catch(() => {});
      return res.status(400).json({
        success: false,
        message: userErr.message || "Failed to create branch login account.",
      });
    }

    return res.status(201).json({
      success: true,
      message: `Branch "${newBranch.name}" created successfully.`,
      branch: newBranch,
    });
  } catch (error) {
    console.error("Create branch error:", error);
    return res.status(500).json({ success: false, message: error.message || "Failed to create branch." });
  }
};

// PUT /api/branches/:id - Update branch details (never change parent supermarket)
exports.updateBranch = async (req, res) => {
  try {
    const supermarketId = req.supermarketId || req.user?.supermarket?._id || req.user?.supermarket;
    const branch = await Branch.findOne({ _id: req.params.id, supermarket: supermarketId });
    if (!branch) {
      return res.status(404).json({ success: false, message: "Branch not found." });
    }

    const allowed = ["name", "address", "city", "state", "pincode", "phone", "email", "managerName", "managerPhone"];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        branch[key] = typeof req.body[key] === "string" ? req.body[key].trim() : req.body[key];
      }
    }
    branch.lastActivityAt = new Date();
    branch.activityLogs.push({
      action: "BRANCH_UPDATED",
      details: `Branch details updated`,
      actorName: req.user?.name || "Store Admin",
      timestamp: new Date(),
    });
    await branch.save();

    return res.status(200).json({ success: true, message: "Branch updated successfully.", branch });
  } catch (error) {
    console.error("Update branch error:", error);
    return res.status(500).json({ success: false, message: "Failed to update branch." });
  }
};

// PATCH /api/branches/:id/status - Activate / Deactivate branch
exports.toggleBranchStatus = async (req, res) => {
  try {
    const supermarketId = req.supermarketId || req.user?.supermarket?._id || req.user?.supermarket;
    const branch = await Branch.findOne({ _id: req.params.id, supermarket: supermarketId });
    if (!branch) {
      return res.status(404).json({ success: false, message: "Branch not found." });
    }

    const nextStatus = branch.status === "Active" ? "Inactive" : "Active";
    branch.status = nextStatus;
    branch.lastActivityAt = new Date();
    branch.activityLogs.push({
      action: nextStatus === "Active" ? "BRANCH_ACTIVATED" : "BRANCH_DEACTIVATED",
      details: `Branch marked ${nextStatus}`,
      actorName: req.user?.name || "Store Admin",
      timestamp: new Date(),
    });
    await branch.save();

    if (branch.loginUser) {
      await User.findByIdAndUpdate(branch.loginUser, {
        status: nextStatus === "Active" ? "Active" : "Inactive",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Branch "${branch.name}" is now ${nextStatus}.`,
      branch,
    });
  } catch (error) {
    console.error("Toggle branch status error:", error);
    return res.status(500).json({ success: false, message: "Failed to update branch status." });
  }
};
