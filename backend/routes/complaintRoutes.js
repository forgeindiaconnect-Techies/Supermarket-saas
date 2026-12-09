const express = require("express");
const router = express.Router();
const {
  createComplaint,
  getMyComplaints,
  getComplaints,
  getComplaintById,
  respondToComplaint,
} = require("../controllers/complaintController");
const { authMiddleware, requireAuth } = require("../middleware/authMiddleware");
const { tenantMiddleware } = require("../middleware/tenantMiddleware");

router.use(authMiddleware, requireAuth, tenantMiddleware);

router.post("/", createComplaint);
router.get("/my", getMyComplaints);
router.get("/", getComplaints);
router.get("/:id", getComplaintById);
router.post("/:id/respond", respondToComplaint);

module.exports = router;
