const express = require("express");
const router = express.Router();
const {
  getBranches,
  createBranch,
  updateBranch,
  toggleBranchStatus,
} = require("../controllers/branchController");
const { authMiddleware, requireAuth, requireStoreAdminOrSuperAdmin } = require("../middleware/authMiddleware");
const { tenantMiddleware } = require("../middleware/tenantMiddleware");

router.use(authMiddleware, requireAuth, tenantMiddleware);

router.get("/", getBranches);
router.post("/", requireStoreAdminOrSuperAdmin, createBranch);
router.put("/:id", requireStoreAdminOrSuperAdmin, updateBranch);
router.patch("/:id/status", requireStoreAdminOrSuperAdmin, toggleBranchStatus);

module.exports = router;
