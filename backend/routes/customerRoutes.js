const express = require("express");
const router = express.Router();
const {
  getStoreOfflineCustomers,
  createOfflineCustomer,
  updateCustomerStatus,
  deleteCustomer,
  registerOfflineCustomerPublic,
} = require("../controllers/customerController");
const { authMiddleware, requireAuth } = require("../middleware/authMiddleware");
const CustomerNotification = require("../models/CustomerNotification");

// PUBLIC ENDPOINT: Mobile walk-in offline shoppers registering during barcode shopping flow
router.post("/offline-register", registerOfflineCustomerPublic);

// All subsequent routes require authentication and tenant isolation (Store Admin)
router.use(authMiddleware);
router.use(requireAuth);

// GET /api/customers - strictly OFFLINE registrations only for Store Admin
router.get("/", getStoreOfflineCustomers);

// POST /api/customers - register new OFFLINE customer
router.post("/", createOfflineCustomer);

// PATCH /api/customers/:id/status - update customer account status
router.patch("/:id/status", updateCustomerStatus);
router.put("/:id/status", updateCustomerStatus);

// DELETE /api/customers/:id - remove offline customer record
router.delete("/:id", deleteCustomer);

// Customer Order Notifications (strictly scoped to authenticated customer & supermarket)
router.get("/notifications", async (req, res) => {
  try {
    const customerId = req.user._id;
    const supermarketId = req.user.supermarket;
    const filter = { customerId };
    if (supermarketId) filter.supermarketId = supermarketId;

    const notifications = await CustomerNotification.find(filter)
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ success: true, notifications, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to fetch notifications." });
  }
});

router.put("/notifications/mark-all-read", async (req, res) => {
  try {
    const customerId = req.user._id;
    const supermarketId = req.user.supermarket;
    const filter = { customerId, isRead: false };
    if (supermarketId) filter.supermarketId = supermarketId;

    await CustomerNotification.updateMany(filter, {
      $set: { isRead: true, readAt: new Date() },
    });
    return res.json({ success: true, unreadCount: 0 });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to mark notifications read." });
  }
});

router.put("/notifications/:id/read", async (req, res) => {
  try {
    const customerId = req.user._id;
    const supermarketId = req.user.supermarket;
    const filter = { _id: req.params.id, customerId };
    if (supermarketId) filter.supermarketId = supermarketId;

    const updated = await CustomerNotification.findOneAndUpdate(
      filter,
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    ).lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: "Notification not found." });
    }

    const countFilter = { customerId, isRead: false };
    if (supermarketId) countFilter.supermarketId = supermarketId;
    const unreadCount = await CustomerNotification.countDocuments(countFilter);

    return res.json({ success: true, notification: updated, unreadCount });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to mark notification as read." });
  }
});

module.exports = router;

