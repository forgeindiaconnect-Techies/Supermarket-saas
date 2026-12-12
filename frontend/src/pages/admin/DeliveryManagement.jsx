import React, { useState, useEffect, useCallback } from "react";
import {
  Truck,
  Users,
  Search,
  Filter,
  PlusCircle,
  CheckCircle2,
  Clock,
  AlertCircle,
  MapPin,
  Phone,
  Mail,
  UserCheck,
  UserX,
  Edit2,
  Trash2,
  ExternalLink,
  ChevronRight,
  Package,
  Calendar,
  DollarSign,
  RefreshCw,
  X,
  Send,
  Navigation,
  Eye,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  ShoppingBag,
  ArrowRight,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../../services/api";
import DriverPhotoUpload from "../../components/DriverPhotoUpload";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import ErpPageBanner from "../../components/ErpPageBanner";
import "./ProductManagement.css";
import "./DeliveryManagement.css";

export default function DeliveryManagement() {
  const { currentSupermarket } = useAuth();
  const { storeAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";

  // Top Level View Switch: "orders" | "staff"
  const [activeView, setActiveView] = useState("orders");

  // Orders State
  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [historyPeriod, setHistoryPeriod] = useState("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [copiedOrderId, setCopiedOrderId] = useState(null);
  const [selectedOrderForView, setSelectedOrderForView] = useState(null);
  const [selectedReviewOrder, setSelectedReviewOrder] = useState(null);
  const [viewOrderModalOpen, setViewOrderModalOpen] = useState(false);
  const [inlineStaffId, setInlineStaffId] = useState("");
  const [showModalTimeline, setShowModalTimeline] = useState(false);

  // Canonical Normalized Status helper
  const getNormStatus = (status) => {
    const s = String(status || "").toLowerCase().trim();
    if (s === "delivered" || s === "completed") return "Delivered";
    if (s === "out for delivery" || s === "outfordelivery") return "Out for Delivery";
    if (s === "products collected" || s === "productscollected" || s === "orderpickedup" || s === "collected" || s === "picked up") return "Products Collected";
    if (s === "assigned" || s === "accepted" || s === "delivery partner assigned") return "Assigned";
    if (s === "preparing") return "Preparing";
    if (s === "order confirmed" || s === "confirmed" || s === "new" || s === "pending") return "Order Confirmed";
    if (s.includes("fail") || s.includes("cancel")) return "Failed Delivery";
    return "Order Confirmed";
  };

  // Quick Copy Order ID
  const handleCopyOrderId = (orderNumber, e) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(orderNumber);
    setCopiedOrderId(orderNumber);
    showToast(`✓ Order ID ${orderNumber} copied to clipboard!`);
    setTimeout(() => setCopiedOrderId(null), 2000);
  };

  // Staff State
  const [staffList, setStaffList] = useState([]);
  const [loadingStaff, setLoadingStaff] = useState(true);
  const [staffSearch, setStaffSearch] = useState("");
  const [staffStatusFilter, setStaffStatusFilter] = useState("all");

  // Modals
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [selectedOrderForAssign, setSelectedOrderForAssign] = useState(null);
  const [selectedStaffId, setSelectedStaffId] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);

  // Timeline Progress Modal
  const [timelineModalOpen, setTimelineModalOpen] = useState(false);
  const [selectedOrderForTimeline, setSelectedOrderForTimeline] = useState(null);

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [staffForm, setStaffForm] = useState({
    name: "",
    phone: "",
    email: "",
    username: "",
    password: "",
    status: "Active",
    photoUrl: "",
    photoPublicId: "",
  });
  const [isSavingStaff, setIsSavingStaff] = useState(false);
  const [staffFormError, setStaffFormError] = useState("");

  // Feedback Toast
  const [toastMessage, setToastMessage] = useState("");
  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // 1. Fetch Delivery Orders
  const fetchOrders = useCallback(async () => {
    try {
      setLoadingOrders(true);
      const res = await API.get("/delivery/orders");
      if (res.data?.success && Array.isArray(res.data.orders)) {
        setOrders(res.data.orders);
      }
    } catch (err) {
      console.warn("Delivery orders fetch notice:", err.message);
    } finally {
      setLoadingOrders(false);
    }
  }, []);

  // 2. Fetch Delivery Staff
  const fetchStaff = useCallback(async () => {
    try {
      setLoadingStaff(true);
      const res = await API.get("/delivery/staff");
      if (res.data?.success && Array.isArray(res.data.staff)) {
        setStaffList(res.data.staff);
      }
    } catch (err) {
      console.warn("Delivery staff fetch notice:", err.message);
    } finally {
      setLoadingStaff(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    fetchStaff();

    let socket;
    try {
      socket = io(SOCKET_URL || "http://localhost:5000", {
        transports: ["websocket", "polling"],
        reconnectionAttempts: 5,
      });

      socket.on("delivery:order_updated", () => {
        fetchOrders();
      });

      socket.on("order:updated", () => {
        fetchOrders();
      });

      socket.on("order:reviewed", (data) => {
        showToast(`⭐ New Customer Review received for Order #${data?.orderNumber || ""}!`);
        fetchOrders();
      });

      socket.on("order:created", () => {
        fetchOrders();
      });

      socket.on("delivery_staff:updated", () => {
        fetchStaff();
      });
    } catch (_) {}

    return () => {
      if (socket) socket.disconnect();
    };
  }, [fetchOrders, fetchStaff]);

  // Handle Assign Staff to Order
  const handleOpenAssignModal = (order) => {
    setSelectedOrderForAssign(order);
    setSelectedStaffId(
      order.assignedStaff?._id ||
        order.assignedStaff ||
        order.deliveryStaff?._id ||
        order.deliveryStaff ||
        ""
    );
    setAssignModalOpen(true);
  };

  // Handle View Delivery Progress Timeline Modal
  const handleOpenTimelineModal = (order) => {
    setSelectedOrderForTimeline(order);
    setTimelineModalOpen(true);
  };

  const handleExecuteAssign = async () => {
    if (!selectedOrderForAssign || !selectedStaffId) {
      showToast("⚠️ Please select a delivery staff member.");
      return;
    }
    try {
      setIsAssigning(true);
      const res = await API.post(`/delivery/orders/${selectedOrderForAssign._id}/assign`, {
        staffId: selectedStaffId,
      });
      if (res.data?.success) {
        showToast("✓ Order assigned to delivery staff successfully!");
        setAssignModalOpen(false);
        fetchOrders();
        fetchStaff();
      } else {
        showToast(`⚠️ ${res.data?.message || "Failed to assign order."}`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.response?.data?.message || err.message}`);
    } finally {
      setIsAssigning(false);
    }
  };

  // Handle Advance Delivery Order Status
  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await API.put(`/delivery/orders/${orderId}/status`, {
        status: newStatus,
      });
      if (res.data?.success) {
        showToast(`✓ Order status updated to "${newStatus}"!`);
        fetchOrders();
        fetchStaff();
        // Keep View Details modal synchronized live without closing!
        if (selectedOrderForView && (selectedOrderForView._id === orderId || selectedOrderForView.orderNumber === orderId)) {
          setSelectedOrderForView((prev) => ({
            ...prev,
            ...(res.data.order || {}),
            deliveryStatus: newStatus,
          }));
        }
      } else {
        showToast(`⚠️ ${res.data?.message || "Failed to update status."}`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.response?.data?.message || err.message}`);
    }
  };

  // Direct Inline Driver Assignment inside the Order Details Modal
  const handleInlineAssignStaff = async (orderId, staffId) => {
    if (!staffId) {
      showToast("⚠️ Please select a delivery staff member from the list.");
      return;
    }
    try {
      setIsAssigning(true);
      const res = await API.post(`/delivery/orders/${orderId}/assign`, {
        staffId,
      });
      if (res.data?.success) {
        showToast("✓ Delivery driver assigned successfully!");
        fetchOrders();
        fetchStaff();
        const assignedStaffObj = staffList.find((s) => s._id === staffId);
        if (selectedOrderForView && (selectedOrderForView._id === orderId || selectedOrderForView.orderNumber === orderId)) {
          setSelectedOrderForView((prev) => ({
            ...prev,
            deliveryStatus: "Assigned",
            assignedStaff: assignedStaffObj || prev.assignedStaff,
            assignedStaffName: assignedStaffObj?.name || prev.assignedStaffName,
            assignedStaffPhone: assignedStaffObj?.phone || prev.assignedStaffPhone,
            assignedAt: new Date(),
          }));
        }
      } else {
        showToast(`⚠️ ${res.data?.message || "Failed to assign driver."}`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.response?.data?.message || err.message}`);
    } finally {
      setIsAssigning(false);
    }
  };

  // Generate a unique login username & secure random password for each new driver
  const generateUniqueDriverUsername = (name, storeCode) => {
    const rawName = (name || "driver").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "driver";
    const storeSuffix = (storeCode || "sm").toLowerCase().replace(/[^a-z0-9]/g, "") || "sm";
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${rawName}_${storeSuffix}_${rand}`;
  };

  const generateSecureDriverPassword = () => {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghjkmnpqrstuvwxyz";
    const nums = "23456789";
    const symbols = "@#$%&*!";
    let pwd =
      upper[Math.floor(Math.random() * upper.length)] +
      lower[Math.floor(Math.random() * lower.length)] +
      nums[Math.floor(Math.random() * nums.length)] +
      symbols[Math.floor(Math.random() * symbols.length)];
    const all = upper + lower + nums + symbols;
    for (let i = 0; i < 6; i++) {
      pwd += all[Math.floor(Math.random() * all.length)];
    }
    return pwd;
  };

  // Open Staff Modal for Add or Edit
  const handleAutoGenerateUsername = (name) => {
    const gen = generateUniqueDriverUsername(name !== undefined ? name : staffForm.name, currentSupermarket?.code);
    setStaffForm((prev) => ({ ...prev, username: gen }));
  };

  const handleOpenAddStaff = () => {
    setEditingStaff(null);
    setStaffForm({
      name: "",
      phone: "",
      email: "",
      username: "",
      password: "",
      status: "Active",
    });
    setStaffFormError("");
    setStaffModalOpen(true);
  };

  const handleOpenEditStaff = (staff) => {
    setEditingStaff(staff);
    setStaffForm({
      name: staff.name || "",
      phone: staff.phone ? String(staff.phone).replace(/\D/g, "").slice(-10) : "",
      email: staff.email || "",
      username: staff.username || "",
      password: "",
      status: staff.status === "Inactive" ? "Inactive" : "Active",
    });
    setStaffFormError("");
    setStaffModalOpen(true);
  };

  // Save Staff (Add or Edit)
  const handleSaveStaff = async (e) => {
    if (e) e.preventDefault();
    setStaffFormError("");

    if (!staffForm.name.trim()) {
      setStaffFormError("Staff name is required.");
      return;
    }
    const cleanP = staffForm.phone.replace(/\D/g, "").slice(-10);
    if (cleanP.length !== 10 || !/^[6-9]/.test(cleanP)) {
      setStaffFormError("Valid 10-digit Indian mobile number starting with 6, 7, 8, or 9 is required (e.g. 9876543210).");
      return;
    }
    if (!staffForm.username.trim()) {
      setStaffFormError("Login username is required.");
      return;
    }
    if (!editingStaff && (!staffForm.password || staffForm.password.length < 4)) {
      setStaffFormError("Password must be at least 4 characters long.");
      return;
    }
    if (!editingStaff && !staffForm.photoUrl) {
      setStaffFormError("Driver Photo is mandatory. Please upload a JPG, JPEG, or PNG photo.");
      return;
    }

    try {
      setIsSavingStaff(true);
      if (editingStaff) {
        const res = await API.put(`/delivery/staff/${editingStaff._id}`, {
          ...staffForm,
          phone: `+91 ${cleanP}`,
        });
        if (res.data?.success) {
          const successMsg = res.data?.message || `✓ Staff member "${staffForm.name}" updated successfully!`;
          showToast(successMsg);
          setStaffModalOpen(false);
          fetchStaff();
        } else {
          setStaffFormError(res.data?.message || "Failed to update staff.");
        }
      } else {
        const res = await API.post("/delivery/staff", {
          ...staffForm,
          phone: `+91 ${cleanP}`,
        });
        if (res.data?.success) {
          const successMsg = res.data?.message || `✓ Delivery staff "${staffForm.name}" created!`;
          if (res.data?.staff) {
            setStaffList((prev) => [
              { totalAssigned: 0, activeOrders: 0, deliveredOrders: 0, ...res.data.staff },
              ...prev.filter((s) => s._id !== res.data.staff._id),
            ]);
          }
          showToast(`${successMsg} Username: ${staffForm.username} | Password: ${staffForm.password}`);
          setStaffModalOpen(false);
          fetchStaff();
        } else {
          setStaffFormError(res.data?.message || "Failed to create staff.");
        }
      }
    } catch (err) {
      setStaffFormError(err.response?.data?.message || err.message);
    } finally {
      setIsSavingStaff(false);
    }
  };

  // Toggle Staff Active / Inactive Status
  const handleToggleStaffStatus = async (staff) => {
    try {
      const res = await API.put(`/delivery/staff/${staff._id}/status`);
      if (res.data?.success) {
        showToast(`✓ Status updated to ${res.data.status}`);
        fetchStaff();
      } else {
        showToast(`⚠️ ${res.data?.message || "Failed to toggle status."}`);
      }
    } catch (err) {
      showToast(`⚠️ ${err.response?.data?.message || err.message}`);
    }
  };

  // Counts for Badges with canonical status mapping
  const countNewOrders = orders.filter((o) => getNormStatus(o.deliveryStatus) === "Order Confirmed").length;
  const countPreparingOrders = orders.filter((o) => getNormStatus(o.deliveryStatus) === "Preparing").length;
  const countAssignedOrders = orders.filter((o) => ["Assigned", "Products Collected"].includes(getNormStatus(o.deliveryStatus))).length;
  const countOutOrders = orders.filter((o) => getNormStatus(o.deliveryStatus) === "Out for Delivery").length;

  // Delivered Today check (Active shift completed deliveries in local date)
  const isDeliveredToday = (o) => {
    const norm = getNormStatus(o.deliveryStatus);
    if (norm !== "Delivered") return false;
    const raw = o.deliveryCompletedAt || o.completedAt || o.updatedAt || o.createdAt;
    if (!raw) return false;
    const d = new Date(raw);
    const now = new Date();
    return d.toDateString() === now.toDateString();
  };

  const countDeliveredTodayOrders = orders.filter(isDeliveredToday).length;
  const countDeliveredOrders = orders.filter((o) => getNormStatus(o.deliveryStatus) === "Delivered").length;
  const countAllDeliveredOrders = countDeliveredOrders;
  const countReviewedOrders = orders.filter((o) => Boolean(o.review && o.review.rating && o.review.rating > 0)).length;
  const countActiveOrders = countNewOrders + countPreparingOrders + countAssignedOrders + countOutOrders;

  // History list of completed/closed orders (all past completed deliveries, failed, and cancelled)
  const historyOrdersList = orders.filter((o) => {
    const norm = getNormStatus(o.deliveryStatus);
    return norm === "Delivered" || norm === "Failed Delivery" || norm === "Cancelled";
  });

  const countHistoryToday = historyOrdersList.filter((o) => {
    const raw = o.deliveryCompletedAt || o.completedAt || o.createdAt;
    return new Date(raw).toDateString() === new Date().toDateString();
  }).length;

  const countHistoryWeek = historyOrdersList.filter((o) => {
    const raw = o.deliveryCompletedAt || o.completedAt || o.createdAt;
    return new Date(raw) >= new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  }).length;

  const countHistoryMonth = historyOrdersList.filter((o) => {
    const raw = o.deliveryCompletedAt || o.completedAt || o.createdAt;
    return new Date(raw) >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  }).length;

  // Filter Active Orders using normalized canonical status
  const filteredOrders = orders.filter((o) => {
    const norm = getNormStatus(o.deliveryStatus);
    if (orderStatusFilter === "all_active" && (norm === "Delivered" || norm === "Failed Delivery")) return false;
    if (orderStatusFilter === "new" && norm !== "Order Confirmed") return false;
    if (orderStatusFilter === "preparing" && norm !== "Preparing") return false;
    if (orderStatusFilter === "assigned" && norm !== "Assigned" && norm !== "Products Collected") return false;
    if (orderStatusFilter === "out_for_delivery" && norm !== "Out for Delivery") return false;
    if (orderStatusFilter === "delivered" && norm !== "Delivered") return false;
    if (orderStatusFilter === "reviewed" && (!o.review || !o.review.rating)) return false;
    if (orderStatusFilter === "history") return false; // Handled separately by filteredHistoryOrders

    if (orderSearch.trim()) {
      const q = orderSearch.toLowerCase();
      const matchNum = o.orderNumber?.toLowerCase().includes(q);
      const matchCust = o.customer?.name?.toLowerCase().includes(q) || o.customerName?.toLowerCase().includes(q);
      const matchPhone = o.customer?.phone?.includes(q) || o.customerPhone?.includes(q);
      const matchAddr = o.deliveryAddress?.toLowerCase().includes(q) || o.customer?.address?.toLowerCase().includes(q);
      if (!matchNum && !matchCust && !matchPhone && !matchAddr) return false;
    }
    return true;
  });

  // Filter History Orders
  const filteredHistoryOrders = historyOrdersList.filter((o) => {
    // Period filter
    if (historyPeriod !== "all") {
      const raw = o.deliveryCompletedAt || o.completedAt || o.createdAt;
      const orderDate = new Date(raw);
      const now = new Date();
      if (historyPeriod === "today" && orderDate.toDateString() !== now.toDateString()) return false;
      if (historyPeriod === "week" && orderDate < new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)) return false;
      if (historyPeriod === "month" && orderDate < new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)) return false;
    }

    if (orderSearch.trim()) {
      const q = orderSearch.toLowerCase();
      const matchNum = o.orderNumber?.toLowerCase().includes(q);
      const matchCust = o.customer?.name?.toLowerCase().includes(q) || o.customerName?.toLowerCase().includes(q);
      const matchPhone = o.customer?.phone?.includes(q) || o.customerPhone?.includes(q);
      const matchAddr = o.deliveryAddress?.toLowerCase().includes(q) || o.customer?.address?.toLowerCase().includes(q);
      const matchStaff = o.assignedStaffName?.toLowerCase().includes(q) || o.assignedStaff?.name?.toLowerCase().includes(q);
      if (!matchNum && !matchCust && !matchPhone && !matchAddr && !matchStaff) return false;
    }
    return true;
  });

  // Filter Staff
  const filteredStaff = staffList.filter((s) => {
    if (staffStatusFilter !== "all" && s.status !== staffStatusFilter) return false;
    if (staffSearch.trim()) {
      const q = staffSearch.toLowerCase();
      const matchName = s.name?.toLowerCase().includes(q);
      const matchUser = s.username?.toLowerCase().includes(q);
      const matchPhone = s.phone?.includes(q);
      const matchEmail = s.email?.toLowerCase().includes(q);
      if (!matchName && !matchUser && !matchPhone && !matchEmail) return false;
    }
    return true;
  });

  return (
    <div className="grocer-page-container">
      {/* Toast Notification */}
      {toastMessage && <div className="del-toast-bar">{toastMessage}</div>}

      {/* Header Banner - Standardized ERP Banner */}
      <ErpPageBanner
        title="Delivery Fleet & Order Management"
        subtitle={`Track real-time doorstep delivery orders, assign fleet personnel, and monitor fulfillment for ${currentSupermarket?.name || "Your Supermarket"} (${currentSupermarket?.code || "SM"}).`}
        badges={["Doorstep Deliveries", "Fleet Staff Dispatch", "Live Order Tracking"]}
        icon={<Truck size={22} color="#ffffff" strokeWidth={2.4} />}
      />

      {/* Executive 4-Card Delivery KPI Strip */}
      <section className="pm-kpi-grid" style={{ marginBottom: "22px" }}>
        {/* Card 1: Total Orders */}
        <div className="pm-kpi-card blue-theme">
          <div className="pm-kpi-icon-pill blue">
            <Truck size={20} color="#2563EB" strokeWidth={2.4} />
          </div>
          <div className="pm-kpi-content">
            <h3 className="pm-kpi-number">{orders.length}</h3>
            <span className="pm-kpi-label">Total Delivery Orders</span>
            <div className="pm-kpi-trend blue">
              <span className="trend-arrow">🚚</span>
              <span>Doorstep fulfillment</span>
            </div>
          </div>
        </div>

        {/* Card 2: Active Staff */}
        <div className="pm-kpi-card green-theme">
          <div className="pm-kpi-icon-pill green">
            <Users size={20} color="#059669" strokeWidth={2.4} />
          </div>
          <div className="pm-kpi-content">
            <h3 className="pm-kpi-number">
              {staffList.filter((s) => s.status !== "Inactive").length}
            </h3>
            <span className="pm-kpi-label">Active Fleet Staff</span>
            <div className="pm-kpi-trend green">
              <span className="trend-arrow">✓</span>
              <span>{staffList.length} total drivers</span>
            </div>
          </div>
        </div>

        {/* Card 3: Out for Delivery */}
        <div className="pm-kpi-card purple-theme">
          <div className="pm-kpi-icon-pill purple">
            <Navigation size={20} color="#7C3AED" strokeWidth={2.4} />
          </div>
          <div className="pm-kpi-content">
            <h3 className="pm-kpi-number">{countOutOrders}</h3>
            <span className="pm-kpi-label">Out for Delivery</span>
            <div className="pm-kpi-trend purple">
              <span className="trend-arrow">📍</span>
              <span>In transit right now</span>
            </div>
          </div>
        </div>

        {/* Card 4: Delivered Orders */}
        <div className="pm-kpi-card green-theme">
          <div className="pm-kpi-icon-pill green">
            <CheckCircle2 size={20} color="#16A34A" strokeWidth={2.4} />
          </div>
          <div className="pm-kpi-content">
            <h3 className="pm-kpi-number">{countDeliveredOrders}</h3>
            <span className="pm-kpi-label">Successfully Delivered</span>
            <div className="pm-kpi-trend green">
              <span className="trend-arrow">✓</span>
              <span>Customer handoffs</span>
            </div>
          </div>
        </div>
      </section>

      {/* Top Level View Switcher & Action Toolbar */}
      <div className="del-toolbar-card">
        <div className="del-switch-pills">
          <button
            type="button"
            className={`del-switch-pill ${activeView === "orders" ? "active" : ""}`}
            onClick={() => {
              setActiveView("orders");
              if (orderStatusFilter === "history") {
                setOrderStatusFilter("all");
              }
            }}
          >
            <Truck size={16} />
            <span>Delivery Orders</span>
            <span className="del-switch-count">{orders.length}</span>
          </button>
          <button
            type="button"
            className={`del-switch-pill ${activeView === "staff" ? "active" : ""}`}
            onClick={() => setActiveView("staff")}
          >
            <Users size={16} />
            <span>Delivery Staff Fleet</span>
            <span className="del-switch-count">{staffList.length}</span>
          </button>
        </div>

        {activeView === "staff" ? (
          <button
            type="button"
            className="del-primary-btn"
            onClick={handleOpenAddStaff}
          >
            <PlusCircle size={16} />
            <span>Add Delivery Staff</span>
          </button>
        ) : (
          <button
            type="button"
            className="del-secondary-btn"
            onClick={() => {
              fetchOrders();
              fetchStaff();
            }}
          >
            <RefreshCw size={14} className={loadingOrders ? "del-spin" : ""} />
            <span>Refresh Orders</span>
          </button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: ACTIVE DELIVERY ORDERS MANAGEMENT                                 */}
      {/* ========================================================================= */}
      {activeView === "orders" && (
        <div className="del-view-wrap">
          {/* Status Filter Strip */}
          <div className="del-status-strip">
            {[
              { id: "all", label: "All Orders", count: orders.length },
              { id: "new", label: "New Orders", count: countNewOrders },
              { id: "preparing", label: "Preparing", count: countPreparingOrders },
              { id: "assigned", label: "Assigned Orders", count: countAssignedOrders },
              { id: "out_for_delivery", label: "Out for Delivery", count: countOutOrders },
              { id: "delivered", label: "Delivered", count: countDeliveredOrders },
              { id: "reviewed", label: "⭐ Customer Reviews", count: countReviewedOrders },
              { id: "history", label: "Order History", count: historyOrdersList.length },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`del-status-chip ${orderStatusFilter === f.id ? "active" : ""}`}
                onClick={() => setOrderStatusFilter(f.id)}
              >
                <span>{f.label}</span>
                <span className="del-status-badge">{f.count}</span>
              </button>
            ))}
          </div>

          {orderStatusFilter === "history" ? (
            /* Historical Orders Section */
            <div className="del-history-view-block">
              {/* History Time Period Filter Strip */}
              <div className="del-status-strip" style={{ marginTop: "0.25rem", marginBottom: "0.75rem" }}>
                {[
                  { id: "all", label: "All Completed Deliveries", count: historyOrdersList.length },
                  { id: "today", label: "Delivered Today", count: countHistoryToday },
                  { id: "week", label: "Delivered This Week", count: countHistoryWeek },
                  { id: "month", label: "Delivered This Month", count: countHistoryMonth },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`del-status-chip ${historyPeriod === p.id ? "active" : ""}`}
                    onClick={() => setHistoryPeriod(p.id)}
                  >
                    <span>{p.label}</span>
                    <span className="del-status-badge">{p.count}</span>
                  </button>
                ))}
              </div>

              {/* History Search Box */}
              <div className="del-search-card">
                <div className="del-search-box">
                  <Search size={18} color="#2563EB" />
                  <input
                    type="text"
                    placeholder="Search history by Order #, Customer Name, Mobile, Address, or Driver..."
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    autoComplete="off"
                    spellCheck="false"
                  />
                  {orderSearch && (
                    <button type="button" onClick={() => setOrderSearch("")} className="del-clear-btn" title="Clear Search">
                      ✕
                    </button>
                  )}
                  <span className="del-search-count-pill">
                    Showing {filteredHistoryOrders.length} of {historyOrdersList.length} fulfilled orders
                  </span>
                </div>
              </div>

              {/* Historical Orders Table */}
              {loadingOrders ? (
                <div className="del-loading-box">
                  <RefreshCw size={26} className="del-spin" />
                  <p>Fetching historical orders...</p>
                </div>
              ) : filteredHistoryOrders.length === 0 ? (
                <div className="del-empty-card">
                  <div className="del-empty-icon-wrap">
                    <Clock size={34} color="#2563EB" />
                  </div>
                  <h4>No Historical Deliveries Found</h4>
                  <p>
                    {orderSearch
                      ? `No fulfilled orders matched "${orderSearch}". Try searching with a different term.`
                      : "No completed delivery records found in this selected time range."}
                  </p>
                  {orderSearch && (
                    <button
                      type="button"
                      className="del-secondary-btn"
                      style={{ marginTop: 14 }}
                      onClick={() => setOrderSearch("")}
                    >
                      Clear Search Filter
                    </button>
                  )}
                </div>
              ) : (
                <div className="orders-table-card pm-catalog-card">
                  <div className="pm-catalog-header">
                    <div className="pm-catalog-title-group">
                      <div
                        className="pm-catalog-icon-box"
                        style={{ background: "linear-gradient(135deg, #059669, #10B981)" }}
                      >
                        <CheckCircle2 size={18} color="#FFFFFF" />
                      </div>
                      <div>
                        <h3 className="pm-catalog-heading">
                          Delivery Order History &amp; Fulfilled Archive ({filteredHistoryOrders.length}{" "}
                          {filteredHistoryOrders.length === 1 ? "Order" : "Orders"})
                        </h3>
                        <span style={{ fontSize: "11.5px", color: "#64748B", fontWeight: "600" }}>
                          Historical audit records of completed doorstep deliveries with delivery timestamps &amp; fleet drivers
                        </span>
                      </div>
                    </div>

                    <div className="cm-header-controls" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                      <button
                        type="button"
                        className="pm-action-btn primary"
                        onClick={fetchOrders}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "6px 14px",
                          borderRadius: "8px",
                          fontSize: "12px",
                          fontWeight: 700,
                          background: "#059669",
                          color: "#FFFFFF",
                          border: "none",
                          cursor: "pointer",
                        }}
                      >
                        <RefreshCw size={13} className={loadingOrders ? "del-spin" : ""} />
                        <span>Refresh Archive</span>
                      </button>
                    </div>
                  </div>

                  <div className="orders-table-responsive pm-table-wrapper">
                    <table className="orders-table pm-products-table">
                      <thead>
                        <tr>
                          <th className="th-idx">#</th>
                          <th className="th-orderid">ORDER ID</th>
                          <th className="th-datetime">ORDER PLACED</th>
                          <th style={{ minWidth: 140 }}>DELIVERED AT</th>
                          <th className="th-customer">CUSTOMER</th>
                          <th className="th-address">DELIVERY ADDRESS</th>
                          <th className="th-partner">DELIVERED BY</th>
                          <th className="th-items">ITEMS</th>
                          <th className="th-amount">TOTAL AMOUNT</th>
                          <th className="th-status">STATUS</th>
                          <th className="th-action">ACTIONS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredHistoryOrders.map((ord, index) => {
                          const staffAssigned = ord.assignedStaff || ord.deliveryStaff;
                          const custName = ord.customer?.name || ord.customerName || "Customer";
                          const custPhone = ord.customer?.phone || ord.customerPhone || "—";
                          const deliveryAddress =
                            ord.deliveryAddress || ord.customer?.address || "Address not provided";
                          const itemCount = ord.items?.length || ord.totalItems || 1;
                          const firstItemName =
                            ord.items?.[0]?.name ||
                            ord.items?.[0]?.product?.name ||
                            (ord.items?.length ? "Package Items" : "Groceries");
                          const formattedDate = ord.createdAt
                            ? new Date(ord.createdAt).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              })
                            : "—";

                          const deliveredTimestamp =
                            ord.deliveryCompletedAt ||
                            ord.completedAt ||
                            (ord.trackingTimeline &&
                              [...ord.trackingTimeline].reverse().find((t) =>
                                String(t.status || t.stage || "").toLowerCase().includes("deliver")
                              )?.timestamp);

                          const formattedDeliveredAt = deliveredTimestamp
                            ? new Date(deliveredTimestamp).toLocaleString("en-IN", {
                                day: "numeric",
                                month: "short",
                                hour: "2-digit",
                                minute: "2-digit",
                                hour12: true,
                              })
                            : formattedDate;

                          return (
                            <tr key={ord._id} className="row-completed-highlight">
                              <td className="td-idx">{index + 1}</td>
                              <td className="td-orderid">
                                <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                                  <span style={{ fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A" }}>{ord.orderNumber}</span>
                                  <button
                                    type="button"
                                    className="order-id-copy-btn"
                                    onClick={(e) => handleCopyOrderId(ord.orderNumber, e)}
                                    title="Copy Order ID"
                                  >
                                    {copiedOrderId === ord.orderNumber ? (
                                      <Check size={12} color={isDark ? "#60a5fa" : "#2563EB"} />
                                    ) : (
                                      <Copy size={12} />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="td-datetime">{formattedDate}</td>
                              <td style={{ fontSize: "12px", color: isDark ? "#60a5fa" : "#2563EB", fontWeight: 700 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                  <Clock size={12} />
                                  <span>{formattedDeliveredAt}</span>
                                </div>
                              </td>
                              <td className="td-customer">
                                <span style={{ fontWeight: 700, color: isDark ? "#eff6ff" : "#0F172A" }}>{custName}</span>
                                <div style={{ fontSize: "11px", color: isDark ? "#93c5fd" : "#64748B" }}>{custPhone}</div>
                              </td>
                              <td className="td-address">
                                <span title={deliveryAddress}>{deliveryAddress}</span>
                              </td>
                              <td className="td-partner">
                                <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                                  <Truck size={13} color={isDark ? "#60a5fa" : "#2563EB"} />
                                  <span style={{ fontWeight: 700, color: isDark ? "#eff6ff" : "#0F172A" }}>
                                    {staffAssigned?.name || ord.assignedStaffName || "Fleet Partner"}
                                  </span>
                                </div>
                              </td>
                              <td className="td-items">
                                <span style={{ fontWeight: 700 }}>
                                  {itemCount} {itemCount === 1 ? "item" : "items"}
                                </span>
                                <div style={{ fontSize: "11px", color: isDark ? "#93c5fd" : "#64748B" }}>({firstItemName})</div>
                              </td>
                              <td className="td-amount" style={{ fontWeight: 800, color: isDark ? "#60a5fa" : "#2563EB" }}>
                                ₹{Number(ord.totalAmount || 0).toFixed(2)}
                              </td>
                              <td className="td-status">
                                <span className="order-status-pill status-completed">
                                  <CheckCircle2 size={13} color={isDark ? "#93c5fd" : "#1D4ED8"} strokeWidth={2.4} />
                                  <span>Delivered</span>
                                </span>
                              </td>
                              <td className="td-action">
                                <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                                  <button
                                    type="button"
                                    className="order-action-view-btn"
                                    onClick={() => {
                                      setSelectedOrderForView(ord);
                                      setViewOrderModalOpen(true);
                                    }}
                                  >
                                    <Eye size={13} />
                                    <span>View Details</span>
                                  </button>
                                  {ord.review?.rating ? (
                                    <button
                                      type="button"
                                      className="del-quick-action-btn review"
                                      onClick={() => setSelectedReviewOrder(ord)}
                                      title="View Customer Review & Rating"
                                    >
                                      ⭐ Review
                                    </button>
                                  ) : null}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Full-Width Standard Search Box */}
          <div className="del-search-card">
            <div className="del-search-box">
              <Search size={18} color="#2563EB" />
              <input
                type="text"
                placeholder="Search by Order #, Customer Name, Mobile Number, or Delivery Address..."
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                autoComplete="off"
                spellCheck="false"
              />
              {orderSearch && (
                <button type="button" onClick={() => setOrderSearch("")} className="del-clear-btn" title="Clear Search">
                  ✕
                </button>
              )}
              <span className="del-search-count-pill">
                Showing {filteredOrders.length} of {orders.length} orders
              </span>
            </div>
          </div>

          {/* Orders Table strictly matching Reference Mockup Design */}
          {loadingOrders ? (
            <div className="del-loading-box">
              <RefreshCw size={26} className="del-spin" />
              <p>Fetching real-time delivery orders...</p>
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="del-empty-card" style={{ padding: "44px 20px", textAlign: "center" }}>
              <div
                className="del-empty-icon-wrap"
                style={{
                  width: 58,
                  height: 58,
                  borderRadius: "50%",
                  background: isDark ? "rgba(37, 99, 235, 0.2)" : "#EFF6FF",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 14px",
                }}
              >
                <CheckCircle2 size={30} color={isDark ? "#60a5fa" : "#2563EB"} />
              </div>
              <h4 style={{ fontSize: 17, fontWeight: 850, color: isDark ? "#eff6ff" : "#0F172A", margin: "0 0 6px" }}>
                {orderStatusFilter === "reviewed"
                  ? "No Customer Reviews Submitted Yet"
                  : orderStatusFilter === "all_active"
                  ? "All Current Deliveries Fulfilled!"
                  : "No Delivery Orders in this Category"}
              </h4>
              <p style={{ maxWidth: 460, margin: "0 auto 18px", color: isDark ? "#93c5fd" : "#64748B", fontSize: 13, lineHeight: 1.5 }}>
                {orderSearch
                  ? `No delivery orders matched "${orderSearch}". Try searching with a different term.`
                  : orderStatusFilter === "reviewed"
                  ? "No customer reviews have been submitted for delivery orders yet. When customers receive their doorstep deliveries and submit ratings and feedback, verified customer reviews will appear here."
                  : orderStatusFilter === "all_active"
                  ? "There are currently 0 active orders in transit. All customer doorstep deliveries have been completed and stored in Order History."
                  : "There are currently no active delivery orders in this status category. Live customer orders will appear here automatically."}
              </p>
              <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="del-primary-btn"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    padding: "8px 16px",
                    borderRadius: 8,
                    fontSize: 12.5,
                    fontWeight: 700,
                    background: "#2563EB",
                    color: "#FFFFFF",
                    border: "none",
                    cursor: "pointer",
                  }}
                  onClick={() => setActiveView("history")}
                >
                  <Clock size={13} />
                  <span>View Order History ({historyOrdersList.length})</span>
                </button>
                {orderSearch ? (
                  <button
                    type="button"
                    className="del-secondary-btn"
                    style={{ padding: "8px 14px", fontSize: 12.5 }}
                    onClick={() => setOrderSearch("")}
                  >
                    Clear Search Filter
                  </button>
                ) : (
                  <button
                    type="button"
                    className="del-secondary-btn"
                    style={{ padding: "8px 14px", fontSize: 12.5 }}
                    onClick={fetchOrders}
                  >
                    <RefreshCw size={13} className={loadingOrders ? "del-spin" : ""} />
                    <span>Check for New Orders</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="orders-table-card pm-catalog-card">
              <div className="pm-catalog-header">
                <div className="pm-catalog-title-group">
                  <div
                    className="pm-catalog-icon-box"
                    style={{ background: "linear-gradient(135deg, #1455D9, #2563EB)" }}
                  >
                    <Truck size={18} color="#FFFFFF" />
                  </div>
                  <div>
                    <h3 className="pm-catalog-heading">
                      Home Delivery Orders Directory ({filteredOrders.length}{" "}
                      {filteredOrders.length === 1 ? "Order" : "Orders"} Listed)
                    </h3>
                    <span
                      style={{
                        fontSize: "11.5px",
                        color: "#64748B",
                        fontWeight: "600",
                      }}
                    >
                      Real-time door-to-door delivery fulfillment &amp; driver assignments
                    </span>
                  </div>
                </div>

                <div
                  className="cm-header-controls"
                  style={{
                    display: "flex",
                    gap: "8px",
                    alignItems: "center",
                    flexWrap: "wrap",
                  }}
                >
                  <button
                    type="button"
                    className="pm-action-btn primary"
                    onClick={fetchOrders}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "6px 14px",
                      borderRadius: "8px",
                      fontSize: "12px",
                      fontWeight: 700,
                      background: "#059669",
                      color: "#FFFFFF",
                      border: "none",
                      cursor: "pointer",
                    }}
                  >
                    <RefreshCw size={13} />
                    <span>Refresh Orders</span>
                  </button>
                </div>
              </div>

              <div className="orders-table-responsive pm-table-wrapper">
                <table className="orders-table pm-products-table">
                  <thead>
                    <tr>
                      <th className="th-idx">#</th>
                      <th className="th-orderid">ORDER ID</th>
                      <th className="th-datetime">DATE &amp; TIME</th>
                      <th className="th-customer">CUSTOMER</th>
                      <th className="th-mobile">MOBILE</th>
                      <th className="th-address">DELIVERY ADDRESS</th>
                      <th className="th-partner">DELIVERY PARTNER</th>
                      <th className="th-items">ITEMS</th>
                      <th className="th-amount">TOTAL AMOUNT</th>
                      {orderStatusFilter === "reviewed" ? (
                        <th className="th-review">CUSTOMER REVIEW</th>
                      ) : null}
                      <th className="th-status">STATUS</th>
                      <th className="th-action">ACTIONS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.map((ord, index) => {
                      const s = ord.deliveryStatus || "New";
                      const staffAssigned = ord.assignedStaff || ord.deliveryStaff;
                      const custName = ord.customer?.name || ord.customerName || "Customer";
                      const custPhone = ord.customer?.phone || ord.customerPhone || "—";
                      const deliveryAddress =
                        ord.deliveryAddress || ord.customer?.address || "Address not provided";
                      const itemCount = ord.items?.length || ord.totalItems || 1;
                      const firstItemName =
                        ord.items?.[0]?.name ||
                        ord.items?.[0]?.product?.name ||
                        (ord.items?.length ? "Package Items" : "Groceries");
                      const formattedDate = ord.createdAt
                        ? new Date(ord.createdAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                          })
                        : "Recent";

                      const isDelivered =
                        s === "Delivered" || s === "Completed";

                      return (
                        <tr
                          key={ord._id || index}
                          className={isDelivered ? "row-completed-highlight" : ""}
                        >
                          <td className="td-idx">{index + 1}</td>
                          <td className="td-orderid">
                            <div className="order-id-cell">
                              <span
                                className="order-id-link"
                                onClick={() => {
                                  setSelectedOrderForView(ord);
                                  setViewOrderModalOpen(true);
                                }}
                              >
                                {ord.orderNumber}
                              </span>
                              <button
                                type="button"
                                className="order-id-copy-btn"
                                title="Copy Order ID"
                                onClick={(e) => handleCopyOrderId(ord.orderNumber, e)}
                              >
                                {copiedOrderId === ord.orderNumber ? (
                                  <Check size={13} color="#16A34A" />
                                ) : (
                                  <Copy size={13} />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="td-datetime">
                            <span className="order-datetime-text">{formattedDate}</span>
                          </td>
                          <td className="td-customer">
                            <span className="order-customer-name">{custName}</span>
                          </td>
                          <td className="td-mobile">
                            <span className="order-mobile-text">
                              <Phone size={12} color="#64748B" />
                              <span>{custPhone}</span>
                            </span>
                          </td>
                          <td className="td-address">
                            <div className="order-address-cell" title={deliveryAddress}>
                              📍 {deliveryAddress}
                            </div>
                          </td>
                          <td className="td-partner">
                            {staffAssigned ? (
                              <span className="order-partner-cell">
                                <UserCheck size={12} />
                                <span>{staffAssigned.name || ord.assignedStaffName || "Driver"}</span>
                              </span>
                            ) : (
                              <span className="order-partner-unassigned">
                                Unassigned
                              </span>
                            )}
                          </td>
                          <td className="td-items">
                            <div className="order-items-cell">
                              <span className="order-items-count-badge">
                                {itemCount} {itemCount === 1 ? "item" : "items"}
                              </span>
                              <span className="order-items-preview">
                                ({firstItemName})
                              </span>
                            </div>
                          </td>
                          <td className="td-amount">
                            <span className="order-amount-text">
                              ₹{Number(ord.totalAmount || 0).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                          </td>
                          {orderStatusFilter === "reviewed" ? (
                            <td className="td-review">
                              {ord.review?.rating ? (
                                <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                    <span style={{ color: "#F59E0B", fontSize: 13 }}>
                                      {"★".repeat(ord.review.rating)}{"☆".repeat(5 - ord.review.rating)}
                                    </span>
                                    <strong style={{ fontSize: 12, color: isDark ? "#eff6ff" : "#0F172A" }}>
                                      {ord.review.rating}.0
                                    </strong>
                                    <span
                                      style={{
                                        fontSize: 10.5,
                                        background: isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7",
                                        color: isDark ? "#fcd34d" : "#92400E",
                                        padding: "1px 6px",
                                        borderRadius: 4,
                                        fontWeight: 700,
                                      }}
                                    >
                                      {ord.review.rating === 5 ? "5-Star" : `${ord.review.rating} Stars`}
                                    </span>
                                  </div>
                                  {ord.review.comment ? (
                                    <span style={{ fontSize: 11.5, color: isDark ? "#dbeafe" : "#334155", fontStyle: "italic", maxWidth: 220, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={ord.review.comment}>
                                      "{ord.review.comment}"
                                    </span>
                                  ) : (
                                    <span style={{ fontSize: 11, color: isDark ? "#93c5fd" : "#94A3B8", fontStyle: "italic" }}>Rating submitted</span>
                                  )}
                                  <span style={{ fontSize: 10.5, color: isDark ? "#93c5fd" : "#64748B" }}>
                                    Reviewed: {ord.review.submittedAt
                                      ? new Date(ord.review.submittedAt).toLocaleDateString("en-IN", {
                                          day: "numeric",
                                          month: "short",
                                          hour: "2-digit",
                                          minute: "2-digit",
                                          hour12: true,
                                        })
                                      : formattedDate}
                                  </span>
                                </div>
                              ) : (
                                <span style={{ fontSize: 11, color: "#94A3B8" }}>No review</span>
                              )}
                            </td>
                          ) : null}
                          <td className="td-status">
                            {(() => {
                              const norm = getNormStatus(ord.deliveryStatus);
                              if (norm === "Delivered") {
                                return (
                                  <span className="order-status-pill status-completed">
                                    <CheckCircle2 size={13} color="#15803D" strokeWidth={2.4} />
                                    <span>Delivered</span>
                                  </span>
                                );
                              }
                              if (norm === "Out for Delivery") {
                                return (
                                  <span className="order-status-pill status-outfordelivery">
                                    <Navigation size={13} color="#0284C7" strokeWidth={2.4} />
                                    <span>Out for Delivery</span>
                                  </span>
                                );
                              }
                              if (norm === "Products Collected") {
                                return (
                                  <span className="order-status-pill status-orderpickedup">
                                    <Package size={13} color="#7E22CE" strokeWidth={2.4} />
                                    <span>Products Collected</span>
                                  </span>
                                );
                              }
                              if (norm === "Assigned") {
                                return (
                                  <span className="order-status-pill status-assigned">
                                    <UserCheck size={13} color="#6B21A8" strokeWidth={2.4} />
                                    <span>Assigned</span>
                                  </span>
                                );
                              }
                              if (norm === "Preparing") {
                                return (
                                  <span className="order-status-pill status-preparing">
                                    <Package size={13} color="#1D4ED8" strokeWidth={2.4} />
                                    <span>Preparing</span>
                                  </span>
                                );
                              }
                              return (
                                <span className="order-status-pill status-confirmed">
                                  <CheckCircle2 size={13} color="#1D4ED8" strokeWidth={2.4} />
                                  <span>Order Confirmed</span>
                                </span>
                              );
                            })()}
                          </td>
                          <td className="td-action">
                            <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                              <button
                                type="button"
                                className="order-action-view-btn"
                                onClick={() => {
                                  setSelectedOrderForView(ord);
                                  setViewOrderModalOpen(true);
                                }}
                              >
                                <Eye size={13} />
                                <span>View Details</span>
                              </button>

                              {ord.review?.rating ? (
                                <button
                                  type="button"
                                  className="del-quick-action-btn review"
                                  onClick={() => setSelectedReviewOrder(ord)}
                                  title="View Customer Review & Rating"
                                >
                                  ⭐ Review
                                </button>
                              ) : null}

                              {(() => {
                                const norm = getNormStatus(ord.deliveryStatus);
                                if (norm === "Order Confirmed") {
                                  return (
                                    <button
                                      type="button"
                                      className="del-quick-action-btn prepare"
                                      onClick={() => handleUpdateOrderStatus(ord._id, "Preparing")}
                                      title="Start Preparing Order"
                                    >
                                      Prepare
                                    </button>
                                  );
                                }
                                if (norm === "Preparing") {
                                  return (
                                    <button
                                      type="button"
                                      className="del-quick-action-btn assign"
                                      onClick={() => handleOpenAssignModal(ord)}
                                      title="Assign Active Delivery Driver"
                                    >
                                      Assign Driver
                                    </button>
                                  );
                                }
                                if (norm === "Assigned" || norm === "Products Collected") {
                                  return (
                                    <button
                                      type="button"
                                      className="del-quick-action-btn dispatch"
                                      onClick={() => handleUpdateOrderStatus(ord._id, "Out for Delivery")}
                                      title="Dispatch for Delivery"
                                    >
                                      Dispatch
                                    </button>
                                  );
                                }
                                if (norm === "Out for Delivery") {
                                  return (
                                    <button
                                      type="button"
                                      className="del-quick-action-btn deliver"
                                      onClick={() => handleUpdateOrderStatus(ord._id, "Delivered")}
                                      title="Mark Order as Delivered"
                                    >
                                      Deliver
                                    </button>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )}

      {/* ========================================================================= */}
      {/* VIEW 3: DELIVERY STAFF FLEET MANAGEMENT                                  */}
      {/* ========================================================================= */}
      {activeView === "staff" && (
        <div className="del-view-wrap">
          {/* Search & Status Filter */}
          <div className="del-staff-filter-bar">
            <div className="del-search-card del-staff-search-card">
              <div className="del-search-box">
                <Search size={18} color="#2563EB" style={{ flexShrink: 0 }} />
                <input
                  type="search"
                  name="staff_fleet_search_filter"
                  id="staff_fleet_search_filter"
                  placeholder="Search staff by Name, Mobile, Email, or Username..."
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck="false"
                  data-lpignore="true"
                  data-form-type="other"
                />
                {staffSearch && (
                  <button type="button" onClick={() => setStaffSearch("")} className="del-clear-btn" title="Clear Search">
                    ✕
                  </button>
                )}
                <span className="del-search-count-pill">
                  {filteredStaff.length} staff
                </span>
              </div>
            </div>

            <div className="del-filter-pills">
              {["all", "Active", "Inactive"].map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`del-filter-pill ${staffStatusFilter === st ? "active" : ""}`}
                  onClick={() => setStaffStatusFilter(st)}
                >
                  {st === "all" ? "All Staff" : st}
                </button>
              ))}
            </div>
          </div>

          {/* Staff Grid */}
          {loadingStaff ? (
            <div className="del-loading-box">
              <RefreshCw size={26} className="del-spin" />
              <p>Fetching delivery staff fleet...</p>
            </div>
          ) : filteredStaff.length === 0 ? (
            <div className="del-empty-card">
              <div
                className="del-empty-icon-wrap"
                style={{
                  background: isDark ? "rgba(16, 185, 129, 0.16)" : "#F0FDF4",
                  borderColor: isDark ? "rgba(52, 211, 153, 0.35)" : "#BBF7D0",
                }}
              >
                <Users size={34} color={isDark ? "#34d399" : "#059669"} />
              </div>
              <h4>No Delivery Staff Added</h4>
              <p>Add authorized delivery personnel to handle doorstep grocery delivery for this supermarket.</p>
              <button
                type="button"
                className="del-primary-btn"
                style={{ marginTop: 14 }}
                onClick={handleOpenAddStaff}
              >
                <PlusCircle size={15} />
                <span>Add First Delivery Staff</span>
              </button>
            </div>
          ) : (
            <div className="del-staff-grid">
              {filteredStaff.map((staff) => {
                const isActive = staff.status !== "Inactive" && staff.status !== "Suspended";

                return (
                  <div key={staff._id} className="del-staff-card">
                    <div className="del-staff-card-header">
                      <div className="del-staff-avatar-box">
                        <Truck size={20} color="#10B981" />
                      </div>
                      <div className="del-staff-info">
                        <strong className="del-staff-name">{staff.name}</strong>
                        <span className="del-staff-user">@{staff.username}</span>
                      </div>
                      <span className={`del-staff-status-badge ${isActive ? "active" : "inactive"}`}>
                        {isActive ? "Active" : "Inactive"}
                      </span>
                    </div>

                    <div className="del-staff-contact-list">
                      <div className="del-contact-item">
                        <Phone size={13} color="#64748B" />
                        <span>{staff.phone || "No phone added"}</span>
                      </div>
                      <div className="del-contact-item">
                        <Mail size={13} color="#64748B" />
                        <span>{staff.email || `${staff.username}@delivery.store`}</span>
                      </div>
                    </div>

                    {/* Stats Strip */}
                    <div className="del-staff-stats-strip">
                      <div className="del-stat-cell">
                        <strong>{staff.totalAssigned || 0}</strong>
                        <span>Assigned</span>
                      </div>
                      <div className="del-stat-cell">
                        <strong style={{ color: "#D97706" }}>{staff.activeOrders || 0}</strong>
                        <span>Active</span>
                      </div>
                      <div className="del-stat-cell">
                        <strong style={{ color: "#059669" }}>{staff.deliveredOrders || 0}</strong>
                        <span>Delivered</span>
                      </div>
                    </div>

                    {/* Staff Actions */}
                    <div className="del-staff-actions">
                      <button
                        type="button"
                        className="del-staff-action-btn edit"
                        onClick={() => handleOpenEditStaff(staff)}
                        title="Edit Staff Details"
                      >
                        <Edit2 size={13} />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        className={`del-staff-action-btn ${isActive ? "deactivate" : "activate"}`}
                        onClick={() => handleToggleStaffStatus(staff)}
                      >
                        {isActive ? <UserX size={13} /> : <UserCheck size={13} />}
                        <span>{isActive ? "Deactivate" : "Activate"}</span>
                      </button>

                      <button
                        type="button"
                        className="del-staff-action-btn view-orders"
                        onClick={() => {
                          setOrderSearch(staff.name);
                          setActiveView("orders");
                        }}
                        title="Filter Orders for this staff"
                      >
                        <Truck size={13} />
                        <span>Orders</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL: VIEW DELIVERY ORDER DETAILS (Modern Interactive Action Modal)      */}
      {/* ========================================================================= */}
      {viewOrderModalOpen && selectedOrderForView && (() => {
        const normStatus = getNormStatus(selectedOrderForView.deliveryStatus);
        const isDelivered = normStatus === "Delivered";

        // 6 Sequential Delivery Stages
        const stagesList = [
          { id: "Order Confirmed", step: 1, label: "Order Confirmed", time: selectedOrderForView.orderConfirmedAt || selectedOrderForView.createdAt },
          { id: "Preparing", step: 2, label: "Preparing", time: selectedOrderForView.preparingAt },
          { id: "Assigned", step: 3, label: "Driver Assigned", time: selectedOrderForView.assignedAt || selectedOrderForView.deliveryAcceptedAt },
          { id: "Products Collected", step: 4, label: "Products Collected", time: selectedOrderForView.productsCollectedAt || selectedOrderForView.pickedUpAt },
          { id: "Out for Delivery", step: 5, label: "Out for Delivery", time: selectedOrderForView.deliveryOutAt },
          { id: "Delivered", step: 6, label: "Delivered", time: selectedOrderForView.deliveryCompletedAt || selectedOrderForView.completedAt },
        ];

        const currentStepIndex =
          normStatus === "Delivered" ? 6 :
          normStatus === "Out for Delivery" ? 5 :
          normStatus === "Products Collected" ? 4 :
          normStatus === "Assigned" ? 3 :
          normStatus === "Preparing" ? 2 : 1;

        const customerPhone = selectedOrderForView.customer?.phone || selectedOrderForView.customerPhone || "";
        const assignedStaffObj = selectedOrderForView.assignedStaff || (selectedOrderForView.assignedStaffName ? { name: selectedOrderForView.assignedStaffName, phone: selectedOrderForView.assignedStaffPhone } : null);

        return (
          <div
            className="del-modal-overlay"
            onClick={() => setViewOrderModalOpen(false)}
          >
            <div
              className="del-modal-card del-modal-view-card"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="del-modal-view-header">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "14px",
                      background: isDark ? "rgba(139, 92, 246, 0.22)" : "linear-gradient(135deg, #F3E8FF, #EDE9FE)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: isDark ? "#c4b5fd" : "#6D28D9",
                      boxShadow: "0 2px 8px rgba(109, 40, 217, 0.15)",
                    }}
                  >
                    <ShoppingBag size={22} />
                  </div>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <h3 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A" }}>
                        {selectedOrderForView.orderNumber}
                      </h3>
                      <button
                        type="button"
                        className="order-id-copy-btn"
                        onClick={(e) => handleCopyOrderId(selectedOrderForView.orderNumber, e)}
                        title="Copy Order ID"
                      >
                        {copiedOrderId === selectedOrderForView.orderNumber ? (
                          <Check size={14} color={isDark ? "#60a5fa" : "#2563EB"} />
                        ) : (
                          <Copy size={14} />
                        )}
                      </button>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 3 }}>
                      <span style={{ fontSize: 12, color: isDark ? "#93c5fd" : "#64748B" }}>
                        Placed on{" "}
                        {selectedOrderForView.createdAt
                          ? new Date(selectedOrderForView.createdAt).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })
                          : "Recent"}
                      </span>
                      <span style={{ color: isDark ? "#334155" : "#CBD5E1" }}>•</span>
                      <span style={{ fontSize: 11, fontWeight: 700, color: isDark ? "#60a5fa" : "#2563EB" }}>
                        💳 Paid Online (₹{Number(selectedOrderForView.totalAmount || 0).toFixed(2)})
                      </span>
                    </div>
                  </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {normStatus === "Delivered" ? (
                    <span className="order-status-pill status-completed">
                      <CheckCircle2 size={13} color={isDark ? "#93c5fd" : "#1D4ED8"} strokeWidth={2.4} />
                      <span>Delivered</span>
                    </span>
                  ) : normStatus === "Out for Delivery" ? (
                    <span className="order-status-pill status-outfordelivery">
                      <Navigation size={13} color="#0284C7" strokeWidth={2.4} />
                      <span>Out for Delivery</span>
                    </span>
                  ) : normStatus === "Products Collected" ? (
                    <span className="order-status-pill status-collected">
                      <Package size={13} color="#6D28D9" strokeWidth={2.4} />
                      <span>Products Collected</span>
                    </span>
                  ) : normStatus === "Assigned" ? (
                    <span className="order-status-pill status-assigned">
                      <UserCheck size={13} color="#6B21A8" strokeWidth={2.4} />
                      <span>Driver Assigned</span>
                    </span>
                  ) : normStatus === "Preparing" ? (
                    <span className="order-status-pill status-preparing">
                      <Package size={13} color="#1D4ED8" strokeWidth={2.4} />
                      <span>Preparing</span>
                    </span>
                  ) : (
                    <span className="order-status-pill status-confirmed">
                      <CheckCircle2 size={13} color="#1D4ED8" strokeWidth={2.4} />
                      <span>Order Confirmed</span>
                    </span>
                  )}

                  <button
                    type="button"
                    className="del-modal-close"
                    onClick={() => setViewOrderModalOpen(false)}
                    title="Close"
                  >
                    ✕
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div
                className="del-modal-view-body"
                style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}
              >
                {/* 1. Interactive 6-Stage Progress Stepper */}
                <div className="del-stepper-container">
                  <div className="del-stepper-title-row">
                    <span className="del-stepper-heading">Fulfillment Progress (Stage {currentStepIndex} of 6)</span>
                    <span className="del-stepper-current-badge">Current: {normStatus}</span>
                  </div>

                  <div className="del-stepper-track">
                    {stagesList.map((stg, idx) => {
                      const isCompleted = currentStepIndex > stg.step || isDelivered;
                      const isActive = currentStepIndex === stg.step && !isDelivered;
                      const isPending = currentStepIndex < stg.step && !isDelivered;
                      const isLast = idx === stagesList.length - 1;

                      return (
                        <div key={stg.id} className="del-step-item">
                          <div
                            className={`del-step-node ${isCompleted ? "completed" : isActive ? "active" : "pending"}`}
                          >
                            {isCompleted ? "✓" : stg.step}
                          </div>

                          {!isLast && (
                            <div
                              className={`del-step-line ${isCompleted ? "completed" : "pending"}`}
                            />
                          )}

                          <span className={`del-step-label ${isCompleted ? "completed" : isActive ? "active" : ""}`}>
                            {stg.label}
                          </span>

                          {isCompleted && stg.time ? (
                            <span className="del-step-time">
                              {new Date(stg.time).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })}
                            </span>
                          ) : isActive ? (
                            <span className="del-step-time" style={{ color: "#2563EB" }}>
                              In Progress
                            </span>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Direct Stage Action Bar */}
                <div className="del-action-control-card">
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: isDark ? "#93c5fd" : "#1D4ED8", textTransform: "uppercase" }}>
                      Next Action:
                    </span>
                    {normStatus === "Order Confirmed" ? (
                      <button
                        type="button"
                        className="del-action-cta-btn"
                        style={{ background: "#7C3AED" }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Preparing")}
                      >
                        <Package size={15} />
                        <span>Start Preparing Order</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : normStatus === "Preparing" ? (
                      <button
                        type="button"
                        className="del-action-cta-btn"
                        style={{ background: "#2563EB" }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Products Collected")}
                      >
                        <Package size={15} />
                        <span>Mark Products Collected</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : normStatus === "Assigned" ? (
                      <button
                        type="button"
                        className="del-action-cta-btn"
                        style={{ background: "#2563EB" }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Products Collected")}
                      >
                        <Package size={15} />
                        <span>Confirm Products Collected</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : normStatus === "Products Collected" ? (
                      <button
                        type="button"
                        className="del-action-cta-btn"
                        style={{ background: "#0284C7" }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Out for Delivery")}
                      >
                        <Navigation size={15} />
                        <span>Dispatch: Out for Delivery</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : normStatus === "Out for Delivery" ? (
                      <button
                        type="button"
                        className="del-action-cta-btn"
                        style={{ background: "#2563EB" }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Delivered")}
                      >
                        <CheckCircle2 size={15} />
                        <span>Confirm Order Delivered</span>
                        <ArrowRight size={14} />
                      </button>
                    ) : (
                      <span style={{ fontSize: 13, fontWeight: 800, color: isDark ? "#60a5fa" : "#1D4ED8", display: "flex", alignItems: "center", gap: 5 }}>
                        <CheckCircle2 size={16} />
                        Order Fully Delivered &amp; Completed!
                      </span>
                    )}
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: isDark ? "#93c5fd" : "#64748B" }}>
                      Jump Stage:
                    </span>
                    <select
                      className="del-quick-stage-select"
                      value={normStatus}
                      onChange={(e) => handleUpdateOrderStatus(selectedOrderForView._id, e.target.value)}
                    >
                      <option value="Order Confirmed">1. Order Confirmed</option>
                      <option value="Preparing">2. Preparing</option>
                      <option value="Assigned">3. Driver Assigned</option>
                      <option value="Products Collected">4. Products Collected</option>
                      <option value="Out for Delivery">5. Out for Delivery</option>
                      <option value="Delivered">6. Delivered</option>
                      <option value="Failed Delivery">Failed Delivery</option>
                    </select>
                  </div>
                </div>

                {/* 3. Customer & Delivery Destination Grid */}
                <div className="del-info-grid">
                  <div className="del-info-card">
                    <span className="del-info-header">Customer Information</span>
                    <div className="del-info-primary">
                      {selectedOrderForView.customer?.name || selectedOrderForView.customerName || "Customer"}
                    </div>
                    <div style={{ fontSize: 13, color: isDark ? "#dbeafe" : "#334155", marginTop: 4, display: "flex", alignItems: "center", gap: 5 }}>
                      <Phone size={13} color={isDark ? "#60a5fa" : "#2563EB"} />
                      <strong>{customerPhone || "Not provided"}</strong>
                    </div>
                    {customerPhone && (
                      <div className="del-info-actions">
                        <a href={`tel:${customerPhone}`} className="del-small-action-btn">
                          <Phone size={11} /> Call
                        </a>
                        <button
                          type="button"
                          className="del-small-action-btn"
                          onClick={() => {
                            navigator.clipboard.writeText(customerPhone);
                            showToast(`✓ Phone copied: ${customerPhone}`);
                          }}
                        >
                          <Copy size={11} /> Copy
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="del-info-card">
                    <span className="del-info-header">Delivery Destination</span>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: isDark ? "#eff6ff" : "#0F172A", marginTop: 2, display: "flex", alignItems: "flex-start", gap: 6 }}>
                      <MapPin size={15} color={isDark ? "#60a5fa" : "#2563EB"} style={{ flexShrink: 0, marginTop: 2 }} />
                      <span style={{ lineHeight: 1.4 }}>
                        {selectedOrderForView.deliveryAddress || selectedOrderForView.customer?.address || "Address not provided"}
                      </span>
                    </div>
                    {selectedOrderForView.deliveryNotes && (
                      <div style={{ fontSize: 12, color: isDark ? "#93c5fd" : "#64748B", marginTop: 6, fontStyle: "italic" }}>
                        Note: {selectedOrderForView.deliveryNotes}
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. Assigned Delivery Partner Card */}
                <div className={`del-driver-section-card ${assignedStaffObj ? "assigned" : "unassigned"}`}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: "10px",
                          background: assignedStaffObj ? (isDark ? "rgba(37, 99, 235, 0.24)" : "#DBEAFE") : isDark ? "rgba(245, 158, 11, 0.2)" : "#FEF3C7",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: assignedStaffObj ? (isDark ? "#93c5fd" : "#1D4ED8") : isDark ? "#fcd34d" : "#D97706",
                        }}
                      >
                        <Truck size={20} />
                      </div>
                      <div>
                        <span style={{ fontSize: 11, fontWeight: 800, color: assignedStaffObj ? (isDark ? "#93c5fd" : "#1D4ED8") : isDark ? "#fcd34d" : "#92400E", textTransform: "uppercase" }}>
                          Assigned Delivery Driver
                        </span>
                        <div style={{ fontSize: 14.5, fontWeight: 800, color: assignedStaffObj ? (isDark ? "#eff6ff" : "#1E3A8A") : isDark ? "#fde68a" : "#B45309", marginTop: 1 }}>
                          {assignedStaffObj?.name || "Unassigned (No Driver Assigned Yet)"}
                        </div>
                        {assignedStaffObj?.phone && (
                          <span style={{ fontSize: 12, color: isDark ? "#60a5fa" : "#2563EB", fontWeight: 600 }}>
                            📞 {assignedStaffObj.phone}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {/* Inline Driver Selection for instant 1-click assignment */}
                      <select
                        className="del-quick-stage-select"
                        style={{ maxWidth: 220 }}
                        value={inlineStaffId}
                        onChange={(e) => setInlineStaffId(e.target.value)}
                      >
                        <option value="">-- Select Driver --</option>
                        {staffList
                          .filter((st) => st.status !== "Inactive")
                          .map((st) => (
                            <option key={st._id} value={st._id}>
                              {st.name} ({st.phone || "No phone"})
                            </option>
                          ))}
                      </select>

                      <button
                        type="button"
                        className="del-assign-btn"
                        style={{ padding: "7px 14px", fontSize: "12px", background: "#2563EB", color: "#fff", border: "none" }}
                        onClick={() => {
                          if (inlineStaffId) {
                            handleInlineAssignStaff(selectedOrderForView._id, inlineStaffId);
                          } else {
                            setViewOrderModalOpen(false);
                            handleOpenAssignModal(selectedOrderForView);
                          }
                        }}
                      >
                        <UserCheck size={13} />
                        <span>{assignedStaffObj ? "Reassign" : "Assign Driver"}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* 5. Items Purchased Table */}
                <div>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                      Items Purchased ({selectedOrderForView.items?.length || selectedOrderForView.totalItems || 1})
                    </span>
                    <span style={{ fontSize: 12, color: isDark ? "#93c5fd" : "#64748B", fontWeight: 600 }}>
                      Payment: <strong style={{ color: isDark ? "#60a5fa" : "#2563EB" }}>{selectedOrderForView.paymentStatus || "Completed"} ({selectedOrderForView.paymentMethod || "UPI"})</strong>
                    </span>
                  </div>

                  <div
                    style={{
                      border: isDark ? "1px solid rgba(59, 130, 246, 0.25)" : "1px solid #E2E8F0",
                      borderRadius: "12px",
                      overflow: "hidden",
                    }}
                  >
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                      <thead>
                        <tr style={{ background: isDark ? "#06122a" : "#F8FAFC", textAlign: "left", borderBottom: isDark ? "1px solid rgba(59, 130, 246, 0.24)" : "1px solid #E2E8F0" }}>
                          <th style={{ padding: "10px 14px", fontWeight: 800, color: isDark ? "#93c5fd" : "#334155" }}>Item</th>
                          <th style={{ padding: "10px 14px", textAlign: "center", fontWeight: 800, color: isDark ? "#93c5fd" : "#334155" }}>Qty</th>
                          <th style={{ padding: "10px 14px", textAlign: "right", fontWeight: 800, color: isDark ? "#93c5fd" : "#334155" }}>Price</th>
                          <th style={{ padding: "10px 14px", textAlign: "right", fontWeight: 800, color: isDark ? "#93c5fd" : "#334155" }}>Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(selectedOrderForView.items || []).map((it, idx) => (
                          <tr key={idx} style={{ borderBottom: isDark ? "1px solid rgba(59, 130, 246, 0.14)" : "1px solid #F1F5F9" }}>
                            <td style={{ padding: "10px 14px" }}>
                              <strong style={{ color: isDark ? "#eff6ff" : "#0F172A", display: "block" }}>{it.name}</strong>
                              {it.barcode && (
                                <span style={{ fontSize: 11, color: isDark ? "#93c5fd" : "#64748B", fontFamily: "monospace" }}>#{it.barcode}</span>
                              )}
                            </td>
                            <td style={{ padding: "10px 14px", textAlign: "center", fontWeight: 800 }}>
                              <span style={{ background: isDark ? "rgba(37, 99, 235, 0.2)" : "#F1F5F9", color: isDark ? "#dbeafe" : "#0f172a", padding: "2px 8px", borderRadius: "6px" }}>
                                {it.quantity}
                              </span>
                            </td>
                            <td style={{ padding: "10px 14px", textAlign: "right", color: isDark ? "#93c5fd" : "#64748B", fontWeight: 600 }}>
                              ₹{Number(it.price || 0).toFixed(2)}
                            </td>
                            <td style={{ padding: "10px 14px", textAlign: "right", fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A" }}>
                              ₹{Number((it.price || 0) * (it.quantity || 1)).toFixed(2)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: isDark ? "#06122a" : "#F8FAFC", borderTop: isDark ? "1.5px solid rgba(59, 130, 246, 0.25)" : "1.5px solid #E2E8F0" }}>
                          <td colSpan="3" style={{ padding: "12px 14px", fontWeight: 800, textAlign: "right", color: isDark ? "#eff6ff" : "#0F172A" }}>
                            Grand Total (Online Paid):
                          </td>
                          <td style={{ padding: "12px 14px", fontWeight: 900, textAlign: "right", color: isDark ? "#60a5fa" : "#2563EB", fontSize: 16 }}>
                            ₹{Number(selectedOrderForView.totalAmount || 0).toFixed(2)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Customer Review Card if submitted */}
                {selectedOrderForView.review?.rating ? (
                  <div
                    style={{
                      background: isDark ? "rgba(245, 158, 11, 0.14)" : "#FFFBEB",
                      borderRadius: "14px",
                      padding: "16px 20px",
                      border: isDark ? "1.5px solid rgba(251, 191, 36, 0.35)" : "1.5px solid #FDE68A",
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span style={{ fontSize: "16px" }}>⭐</span>
                        <strong style={{ fontSize: "14px", color: "#92400E" }}>
                          Verified Customer Review &amp; Rating
                        </strong>
                      </div>
                      <span
                        style={{
                          fontSize: "11px",
                          color: "#92400E",
                          background: "#FEF3C7",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          fontWeight: 850,
                        }}
                      >
                        {selectedOrderForView.review.rating}.0 / 5.0
                      </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      {[...Array(5)].map((_, i) => (
                        <span
                          key={i}
                          style={{
                            fontSize: "18px",
                            color: i < selectedOrderForView.review.rating ? "#F59E0B" : "#CBD5E1",
                          }}
                        >
                          ★
                        </span>
                      ))}
                      <span style={{ fontSize: "12px", color: "#78350F", fontWeight: 700, marginLeft: "4px" }}>
                        {selectedOrderForView.review.rating === 5
                          ? "Outstanding Experience!"
                          : selectedOrderForView.review.rating >= 4
                          ? "Very Good"
                          : "Customer Feedback"}
                      </span>
                    </div>

                    <div
                      style={{
                        fontSize: "13.5px",
                        color: "#78350F",
                        fontStyle: "italic",
                        fontWeight: 600,
                        lineHeight: 1.45,
                      }}
                    >
                      "{selectedOrderForView.review.comment || "Customer submitted star rating."}"
                    </div>

                    <div
                      style={{
                        fontSize: "11.5px",
                        color: "#92400E",
                        display: "flex",
                        justifyContent: "space-between",
                        borderTop: "1px solid #FEF08A",
                        paddingTop: "6px",
                        marginTop: "2px",
                      }}
                    >
                      <span>
                        Reviewed by: <strong>{selectedOrderForView.review.customerName || selectedOrderForView.customer?.name || "Verified Customer"}</strong>
                      </span>
                      <span>
                        {selectedOrderForView.review.submittedAt
                          ? new Date(selectedOrderForView.review.submittedAt).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              hour: "2-digit",
                              minute: "2-digit",
                              hour12: true,
                            })
                          : "Recent"}
                      </span>
                    </div>
                  </div>
                ) : null}

                {/* 6. Collapsible Full Timeline & Audit History */}
                <div>
                  <button
                    type="button"
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#2563EB",
                      fontSize: 12.5,
                      fontWeight: 750,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "4px 0",
                    }}
                    onClick={() => setShowModalTimeline((prev) => !prev)}
                  >
                    <Clock size={13} />
                    <span>{showModalTimeline ? "Hide Audit History & Timestamps" : "View Full Timeline & Audit Log"}</span>
                    {showModalTimeline ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>

                  {showModalTimeline && (
                    <div
                      style={{
                        marginTop: 10,
                        background: isDark ? "#06122a" : "#F8FAFC",
                        border: isDark ? "1px solid rgba(59, 130, 246, 0.24)" : "1px solid #E2E8F0",
                        borderRadius: 12,
                        padding: "12px 16px",
                      }}
                    >
                      {Array.isArray(selectedOrderForView.trackingTimeline) && selectedOrderForView.trackingTimeline.length > 0 ? (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                          {selectedOrderForView.trackingTimeline.map((tl, i) => (
                            <div
                              key={i}
                              style={{
                                display: "flex",
                                alignItems: "flex-start",
                                gap: 10,
                                borderBottom:
                                  i < selectedOrderForView.trackingTimeline.length - 1
                                    ? isDark ? "1px solid rgba(59, 130, 246, 0.2)" : "1px solid #E2E8F0"
                                    : "none",
                                paddingBottom: 8,
                              }}
                            >
                              <div style={{ width: 8, height: 8, borderRadius: "50%", background: isDark ? "#60a5fa" : "#2563EB", marginTop: 5 }} />
                              <div style={{ flex: 1 }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                  <strong style={{ fontSize: 13, color: isDark ? "#eff6ff" : "#0F172A" }}>{tl.title || tl.stage}</strong>
                                  <span style={{ fontSize: 11, color: isDark ? "#93c5fd" : "#64748B", fontWeight: 600 }}>
                                    {tl.timestamp ? new Date(tl.timestamp).toLocaleString("en-IN") : ""}
                                  </span>
                                </div>
                                <p style={{ margin: "2px 0 0 0", fontSize: 12, color: isDark ? "#dbeafe" : "#475569" }}>{tl.description}</p>
                                <span style={{ fontSize: 11, color: isDark ? "#93c5fd" : "#94A3B8" }}>Updated by: {tl.updatedBy || "System"} ({tl.role || "SYSTEM"})</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span style={{ fontSize: 12, color: isDark ? "#93c5fd" : "#64748B" }}>
                          Order Confirmed at {new Date(selectedOrderForView.createdAt).toLocaleString("en-IN")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Actions Footer */}
              <div
                className="del-modal-view-footer"
                style={{
                  flexShrink: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "16px 24px",
                  background: isDark ? "#06122a" : "#ffffff",
                  borderTop: isDark ? "1px solid rgba(59, 130, 246, 0.24)" : "1px solid #F1F5F9",
                }}
              >
                <button
                  type="button"
                  className="del-secondary-btn"
                  style={{
                    padding: "9px 16px",
                    fontSize: "13px",
                    fontWeight: 700,
                    borderRadius: "10px",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                  }}
                  onClick={() => {
                    setViewOrderModalOpen(false);
                    handleOpenTimelineModal(selectedOrderForView);
                  }}
                >
                  <Clock size={14} />
                  <span>Open Full Screen Timeline</span>
                </button>

                <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <button
                    type="button"
                    className="del-btn-secondary"
                    style={{
                      padding: "9px 18px",
                      borderRadius: "10px",
                      fontSize: "13px",
                      fontWeight: 700,
                    }}
                    onClick={() => setViewOrderModalOpen(false)}
                  >
                    Close
                  </button>

                  {normStatus === "Order Confirmed" ? (
                    <button
                      type="button"
                      className="del-advance-btn"
                      style={{
                        background: "#7C3AED",
                        color: "#fff",
                        padding: "9px 18px",
                        borderRadius: "10px",
                        fontSize: "13px",
                        fontWeight: 700,
                      }}
                      onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Preparing")}
                    >
                      Start Preparing
                    </button>
                  ) : normStatus === "Preparing" ? (
                    assignedStaffObj ? (
                      <button
                        type="button"
                        className="del-advance-btn"
                        style={{
                          background: "#0284C7",
                          color: "#fff",
                          padding: "9px 18px",
                          borderRadius: "10px",
                          fontSize: "13px",
                          fontWeight: 700,
                        }}
                        onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Out for Delivery")}
                      >
                        Dispatch (Out for Delivery)
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="del-advance-btn"
                        style={{
                          background: "#D97706",
                          color: "#fff",
                          padding: "9px 18px",
                          borderRadius: "10px",
                          fontSize: "13px",
                          fontWeight: 700,
                        }}
                        onClick={() => {
                          setViewOrderModalOpen(false);
                          handleOpenAssignModal(selectedOrderForView);
                        }}
                      >
                        Assign Delivery Driver
                      </button>
                    )
                  ) : (normStatus === "Assigned" || normStatus === "Products Collected") ? (
                    <button
                      type="button"
                      className="del-advance-btn"
                      style={{
                        background: "#0284C7",
                        color: "#fff",
                        padding: "9px 18px",
                        borderRadius: "10px",
                        fontSize: "13px",
                        fontWeight: 700,
                      }}
                      onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Out for Delivery")}
                    >
                      Dispatch (Out for Delivery)
                    </button>
                  ) : normStatus === "Out for Delivery" ? (
                    <button
                      type="button"
                      className="del-delivered-btn"
                      style={{
                        padding: "9px 18px",
                        borderRadius: "10px",
                        fontSize: "13px",
                        fontWeight: 700,
                      }}
                      onClick={() => handleUpdateOrderStatus(selectedOrderForView._id, "Delivered")}
                    >
                      Mark Delivered
                    </button>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        color: "#16A34A",
                        fontSize: 13,
                        fontWeight: 700,
                        padding: "7px 14px",
                        background: "#DCFCE7",
                        borderRadius: 10,
                      }}
                    >
                      <CheckCircle2 size={16} />
                      <span>Order Delivered</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 1: ASSIGN ORDER TO STAFF                                            */}
      {/* ========================================================================= */}
      {assignModalOpen && selectedOrderForAssign && (
        <div className="del-modal-overlay" onClick={() => !isAssigning && setAssignModalOpen(false)}>
          <div className="del-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="del-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="del-modal-icon-circle">
                  <UserCheck size={18} color="#059669" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>Assign Delivery Staff</h3>
                  <p style={{ margin: 0, fontSize: 12, color: "#64748B" }}>
                    Order {selectedOrderForAssign.orderNumber} • ₹{Number(selectedOrderForAssign.totalAmount || 0).toFixed(2)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="del-modal-close"
                onClick={() => !isAssigning && setAssignModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="del-modal-body">
              <div className="del-order-mini-summary">
                <div>
                  <span className="del-mini-label">Deliver To:</span>
                  <strong className="del-mini-val">
                    {selectedOrderForAssign.customer?.name || selectedOrderForAssign.customerName || "Customer"}
                  </strong>
                </div>
                <div>
                  <span className="del-mini-label">Address:</span>
                  <p className="del-mini-addr">
                    {selectedOrderForAssign.deliveryAddress || selectedOrderForAssign.customer?.address || "Address"}
                  </p>
                </div>
              </div>

              <label className="del-form-label" style={{ marginTop: 14 }}>
                Select Authorized Delivery Personnel:
              </label>

              {staffList.filter((s) => s.status !== "Inactive").length === 0 ? (
                <div className="del-no-staff-alert">
                  <AlertCircle size={16} color="#DC2626" />
                  <span>
                    No active delivery staff found. Please add delivery staff in the Delivery Staff Fleet tab first.
                  </span>
                </div>
              ) : (
                <div className="del-staff-picker-list">
                  {staffList
                    .filter((s) => s.status !== "Inactive")
                    .map((st) => (
                      <label
                        key={st._id}
                        className={`del-staff-pick-item ${selectedStaffId === st._id ? "selected" : ""}`}
                      >
                        <input
                          type="radio"
                          name="assignedStaffRadio"
                          value={st._id}
                          checked={selectedStaffId === st._id}
                          onChange={() => setSelectedStaffId(st._id)}
                        />
                        <div className="del-pick-avatar">
                          <Truck size={15} color="#059669" />
                        </div>
                        <div style={{ flex: 1 }}>
                          <strong className="del-pick-name">{st.name}</strong>
                          <span className="del-pick-meta">
                            {st.phone} • {st.activeOrders || 0} active orders
                          </span>
                        </div>
                        {selectedStaffId === st._id && (
                          <CheckCircle2 size={18} color="#059669" />
                        )}
                      </label>
                    ))}
                </div>
              )}
            </div>

            <div className="del-modal-footer">
              <button
                type="button"
                className="del-btn-secondary"
                onClick={() => setAssignModalOpen(false)}
                disabled={isAssigning}
              >
                Cancel
              </button>
              <button
                type="button"
                className="del-btn-primary"
                onClick={handleExecuteAssign}
                disabled={isAssigning || !selectedStaffId}
              >
                {isAssigning ? "Assigning..." : "Confirm Staff Assignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: ADD / EDIT DELIVERY STAFF                                        */}
      {/* ========================================================================= */}
      {staffModalOpen && (
        <div className="del-modal-overlay" onClick={() => !isSavingStaff && setStaffModalOpen(false)}>
          <div className="del-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="del-modal-header">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="del-modal-icon-circle">
                  <Users size={18} color={isDark ? "#60a5fa" : "#059669"} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 16 }}>
                    {editingStaff ? "Edit Delivery Staff" : "Add Delivery Staff"}
                  </h3>
                  <p style={{ margin: 0, fontSize: 12, color: isDark ? "#bfdbfe" : "#64748B" }}>
                    Multi-tenant isolated to {currentSupermarket?.name || "Your Supermarket"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="del-modal-close"
                onClick={() => !isSavingStaff && setStaffModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveStaff}>
              <div className="del-modal-body">
                {staffFormError && (
                  <div className="del-form-error-banner">
                    <AlertCircle size={15} />
                    <span>{staffFormError}</span>
                  </div>
                )}

                <DriverPhotoUpload
                  photoUrl={staffForm.photoUrl}
                  onChange={({ photoUrl, photoPublicId }) =>
                    setStaffForm((prev) => ({ ...prev, photoUrl, photoPublicId }))
                  }
                />

                <div className="del-form-group">
                  <label className="del-form-label">Staff Full Name *</label>
                  <input
                    type="text"
                    className="del-form-input"
                    placeholder="e.g. Ramesh Kumar"
                    value={staffForm.name}
                    onChange={(e) => {
                      const newName = e.target.value;
                      setStaffForm((prev) => {
                        const update = { ...prev, name: newName };
                        if (!editingStaff) {
                          const base = newName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10);
                          const storeSuffix = (currentSupermarket?.code || "sm").toLowerCase().replace(/[^a-z0-9]/g, "");
                          if (base && (!prev.username || prev.username.startsWith("driver_"))) {
                            update.username = `${base}_${storeSuffix}`;
                          }
                        }
                        return update;
                      });
                    }}
                    required
                  />
                </div>

                <div className="del-form-grid-2">
                  <div className="del-form-group">
                    <label className="del-form-label">Mobile Number (10 Digits) *</label>
                    <div
                      className={`del-phone-input-wrap ${
                        staffForm.phone && !/^[6-9]/.test(staffForm.phone)
                          ? "has-error"
                          : staffForm.phone.length === 10
                          ? "is-valid"
                          : ""
                      }`}
                    >
                      <span className="del-phone-prefix">🇮🇳 +91</span>
                      <input
                        type="tel"
                        className="del-phone-input"
                        placeholder="e.g. 9876543210"
                        maxLength={10}
                        value={staffForm.phone}
                        onChange={(e) => {
                          const val = e.target.value.replace(/\D/g, "").slice(0, 10);
                          setStaffForm({ ...staffForm, phone: val });
                        }}
                        required
                      />
                    </div>
                    {staffForm.phone && !/^[6-9]/.test(staffForm.phone) ? (
                      <span className="del-field-hint error">
                        ⚠️ Mobile number must start with 6, 7, 8, or 9
                      </span>
                    ) : staffForm.phone.length === 10 ? (
                      <span className="del-field-hint success">
                        ✓ Valid 10-digit mobile number (+91 {staffForm.phone})
                      </span>
                    ) : (
                      <span className="del-field-hint">
                        10 digits starting with 6, 7, 8, or 9
                      </span>
                    )}
                  </div>

                  <div className="del-form-group">
                    <div className="del-form-label-row">
                      <label className="del-form-label">Email Address</label>
                      {staffForm.email && staffForm.email.includes("@") && (
                        <button
                          type="button"
                          className="del-auto-gen-btn"
                          onClick={() =>
                            setStaffForm((prev) => ({
                              ...prev,
                              username: prev.email.trim().toLowerCase(),
                            }))
                          }
                          title="Use email as username"
                        >
                          Use as Username
                        </button>
                      )}
                    </div>
                    <input
                      type="email"
                      className="del-form-input"
                      placeholder="e.g. ramesh@store.com"
                      value={staffForm.email}
                      onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                    />
                    <span className="del-field-hint" style={{ color: "#0369a1" }}>
                      ✉️ Welcome email with credentials will be sent here.
                    </span>
                  </div>
                </div>

                <div className="del-form-grid-2">
                  <div className="del-form-group">
                    <div className="del-form-label-row">
                      <label className="del-form-label">Login Username *</label>
                      <button
                        type="button"
                        className="del-auto-gen-btn"
                        onClick={() => handleAutoGenerateUsername()}
                        title="Auto-generate a clean username"
                      >
                        ⚡ Auto-Generate
                      </button>
                    </div>
                    <div className="del-username-input-wrap">
                      <span className="del-username-at">@</span>
                      <input
                        type="text"
                        className="del-username-input"
                        placeholder="e.g. ramesh_hh8912 or email"
                        value={staffForm.username}
                        onChange={(e) =>
                          setStaffForm({
                            ...staffForm,
                            username: e.target.value.toLowerCase().trim(),
                          })
                        }
                        required
                      />
                    </div>
                    <span className="del-field-hint">
                      💡 Staff can sign in using this username or email!
                    </span>
                  </div>

                  <div className="del-form-group">
                    <label className="del-form-label">
                      {editingStaff ? "New Password (leave blank to keep)" : "Password *"}
                    </label>
                    <input
                      type="text"
                      className="del-form-input"
                      placeholder="e.g. Delivery@123"
                      value={staffForm.password}
                      onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
                      required={!editingStaff}
                    />
                    <span className="del-field-hint">
                      {editingStaff
                        ? "Only fill to change password."
                        : "Credentials for the mobile Delivery Dashboard."}
                    </span>
                  </div>
                </div>

                <div className="del-form-group">
                  <label className="del-form-label">Account Status</label>
                  <select
                    className="del-form-select"
                    value={staffForm.status}
                    onChange={(e) => setStaffForm({ ...staffForm, status: e.target.value })}
                  >
                    <option value="Active">Active (Can accept delivery assignments)</option>
                    <option value="Inactive">Inactive (Suspended from assignments)</option>
                  </select>
                </div>
              </div>

              <div className="del-modal-footer">
                <button
                  type="button"
                  className="del-btn-secondary"
                  onClick={() => setStaffModalOpen(false)}
                  disabled={isSavingStaff}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="del-btn-primary"
                  disabled={isSavingStaff}
                >
                  {isSavingStaff
                    ? "Saving..."
                    : editingStaff
                    ? "Update Staff"
                    : "Create Delivery Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: VIEW COMPLETE 6-STAGE DELIVERY TIMELINE PROGRESS                 */}
      {/* ========================================================================= */}
      {timelineModalOpen && selectedOrderForTimeline && (
        <div className="del-modal-backdrop" onClick={() => setTimelineModalOpen(false)}>
          <div
            className="del-modal-card"
            style={{ maxWidth: 650, maxHeight: "90vh", overflowY: "auto" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="del-modal-header"
              style={{ borderBottom: isDark ? "1px solid rgba(59, 130, 246, 0.24)" : "1px solid #E2E8F0", paddingBottom: 16 }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <h3 style={{ margin: 0, fontSize: "18px", fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A" }}>
                    Order Delivery Progress
                  </h3>
                  <span className={`del-badge-status status-${(selectedOrderForTimeline.deliveryStatus || "new").toLowerCase()}`}>
                    {selectedOrderForTimeline.deliveryStatus || "New"}
                  </span>
                </div>
                <p style={{ margin: "4px 0 0", color: isDark ? "#93c5fd" : "#64748B", fontSize: "13px" }}>
                  Order #{selectedOrderForTimeline.orderNumber} • Placed {new Date(selectedOrderForTimeline.createdAt).toLocaleString("en-IN")}
                </p>
              </div>
              <button
                type="button"
                className="del-modal-close"
                onClick={() => setTimelineModalOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: "16px 20px" }}>
              {/* Delivery Partner Details Card */}
              <div
                style={{
                  background: isDark ? "#06122a" : "#F8FAFC",
                  border: isDark ? "1px solid rgba(59, 130, 246, 0.24)" : "1px solid #E2E8F0",
                  borderRadius: 12,
                  padding: "14px 16px",
                  marginBottom: 20,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: 12,
                }}
              >
                <div>
                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#93c5fd" : "#64748B", textTransform: "uppercase" }}>
                    Assigned Delivery Partner
                  </div>
                  {selectedOrderForTimeline.assignedStaff || selectedOrderForTimeline.assignedStaffName ? (
                    <div style={{ marginTop: 4 }}>
                      <strong style={{ fontSize: "15px", color: isDark ? "#eff6ff" : "#0F172A" }}>
                        {selectedOrderForTimeline.assignedStaff?.name || selectedOrderForTimeline.assignedStaffName}
                      </strong>
                      <div style={{ fontSize: "13px", color: isDark ? "#60a5fa" : "#2563EB", display: "flex", alignItems: "center", gap: 4, marginTop: 2 }}>
                        <Phone size={13} />
                        <span>{selectedOrderForTimeline.assignedStaff?.phone || selectedOrderForTimeline.assignedStaffPhone || "Phone not provided"}</span>
                      </div>
                      {selectedOrderForTimeline.assignedAt && (
                        <div style={{ fontSize: "12px", color: isDark ? "#93c5fd" : "#64748B", marginTop: 4 }}>
                          Assigned: {new Date(selectedOrderForTimeline.assignedAt).toLocaleString("en-IN")}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div style={{ color: isDark ? "#fcd34d" : "#D97706", fontWeight: 600, fontSize: "13px", marginTop: 4 }}>
                      ⚠️ No delivery partner assigned yet
                    </div>
                  )}
                </div>

                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: "11px", fontWeight: 800, color: isDark ? "#93c5fd" : "#64748B", textTransform: "uppercase" }}>
                    Delivery Address
                  </div>
                  <div style={{ fontSize: "13px", color: isDark ? "#dbeafe" : "#334155", maxWidth: 260, marginTop: 2 }}>
                    {selectedOrderForTimeline.deliveryAddress || selectedOrderForTimeline.customer?.address || "Address not provided"}
                  </div>
                </div>
              </div>

              {/* 6-Stage Timeline */}
              <h4 style={{ fontSize: "14px", fontWeight: 800, color: isDark ? "#eff6ff" : "#1E293B", marginBottom: 16 }}>
                Delivery Stages Timeline
              </h4>

              {(() => {
                const s = (selectedOrderForTimeline.deliveryStatus || "New").toLowerCase();
                const tl = selectedOrderForTimeline.trackingTimeline || [];

                const getTimelineEntry = (stageName) => {
                  return tl.find((item) =>
                    (item.stage || item.status || item.title || "").toLowerCase().includes(stageName.toLowerCase())
                  );
                };

                const stages = [
                  {
                    step: 1,
                    name: "Order Confirmed",
                    desc: "Customer placed order and payment was successfully verified.",
                    isDone: true,
                    isActive: s === "new" || s === "pending" || s === "order confirmed",
                    time: selectedOrderForTimeline.orderConfirmedAt || selectedOrderForTimeline.createdAt,
                    entry: getTimelineEntry("Confirmed"),
                  },
                  {
                    step: 2,
                    name: "Preparing",
                    desc: "Supermarket staff is picking and packing grocery items.",
                    isDone: ["preparing", "assigned", "accepted", "products collected", "orderpickedup", "out for delivery", "outfordelivery", "delivered"].includes(s) && s !== "preparing",
                    isActive: s === "preparing",
                    time: selectedOrderForTimeline.preparingAt || (getTimelineEntry("Preparing")?.timestamp),
                    entry: getTimelineEntry("Preparing"),
                  },
                  {
                    step: 3,
                    name: "Delivery Partner Assigned",
                    desc: selectedOrderForTimeline.assignedStaffName
                      ? `${selectedOrderForTimeline.assignedStaffName} assigned for doorstep dispatch.`
                      : "Delivery partner assigned to pickup items.",
                    isDone: ["products collected", "orderpickedup", "out for delivery", "outfordelivery", "delivered"].includes(s),
                    isActive: s === "assigned" || s === "accepted",
                    time: selectedOrderForTimeline.assignedAt || (getTimelineEntry("Assigned")?.timestamp),
                    entry: getTimelineEntry("Assigned"),
                  },
                  {
                    step: 4,
                    name: "Products Collected",
                    desc: "Delivery partner has verified and collected packed products from supermarket.",
                    isDone: ["out for delivery", "outfordelivery", "delivered"].includes(s),
                    isActive: s === "products collected" || s === "orderpickedup",
                    time: selectedOrderForTimeline.productsCollectedAt || selectedOrderForTimeline.pickedUpAt || (getTimelineEntry("Collected")?.timestamp),
                    entry: getTimelineEntry("Collected"),
                  },
                  {
                    step: 5,
                    name: "Out for Delivery",
                    desc: "Delivery partner is on the way to customer address.",
                    isDone: s === "delivered",
                    isActive: s === "out for delivery" || s === "outfordelivery",
                    time: selectedOrderForTimeline.deliveryOutAt || (getTimelineEntry("Out for Delivery")?.timestamp),
                    entry: getTimelineEntry("Out for Delivery"),
                  },
                  {
                    step: 6,
                    name: "Delivered",
                    desc: "Package safely handed over to customer at doorstep.",
                    isDone: s === "delivered",
                    isActive: false,
                    time: selectedOrderForTimeline.deliveryCompletedAt || selectedOrderForTimeline.completedAt || (getTimelineEntry("Delivered")?.timestamp),
                    entry: getTimelineEntry("Delivered"),
                  },
                ];

                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: 0, paddingLeft: 8 }}>
                    {stages.map((st, idx) => {
                      const isLast = idx === stages.length - 1;
                      return (
                        <div key={st.step} style={{ display: "flex", gap: 16, position: "relative" }}>
                          {/* Left Line & Icon */}
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <div
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 14,
                                background: st.isDone ? "#16A34A" : st.isActive ? "#2563EB" : "#E2E8F0",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                color: "#FFFFFF",
                                fontSize: "12px",
                                fontWeight: 800,
                                zIndex: 2,
                                boxShadow: st.isActive ? "0 0 0 4px rgba(37, 99, 235, 0.2)" : "none",
                              }}
                            >
                              {st.isDone ? "✓" : st.step}
                            </div>
                            {!isLast && (
                              <div
                                style={{
                                  width: 2,
                                  flex: 1,
                                  minHeight: 44,
                                  background: st.isDone ? "#16A34A" : "#E2E8F0",
                                  margin: "4px 0",
                                }}
                              />
                            )}
                          </div>

                          {/* Right Content */}
                          <div style={{ paddingBottom: isLast ? 0 : 20, flex: 1 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                              <strong
                                style={{
                                  fontSize: "14px",
                                  color: st.isDone ? "#16A34A" : st.isActive ? "#2563EB" : "#475569",
                                }}
                              >
                                {st.name} {st.isActive && "(In Progress)"}
                              </strong>
                              {st.time && (
                                <span style={{ fontSize: "12px", color: "#64748B", fontWeight: 600 }}>
                                  {new Date(st.time).toLocaleTimeString("en-IN", {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                    day: "numeric",
                                    month: "short",
                                  })}
                                </span>
                              )}
                            </div>
                            <p style={{ margin: "4px 0 0", fontSize: "12.5px", color: "#64748B" }}>
                              {st.entry?.description || st.desc}
                            </p>
                            {st.entry?.updatedBy && (
                              <div style={{ fontSize: "11px", color: "#94A3B8", marginTop: 2 }}>
                                Updated by: {st.entry.updatedBy} ({st.entry.role || "Staff"})
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}

                    {/* Failed Delivery Stage if applicable */}
                    {s === "failed delivery" || selectedOrderForTimeline.failedDeliveryAt ? (
                      <div style={{ marginTop: 12, padding: 12, background: isDark ? "rgba(220,38,38,0.16)" : "#FEF2F2", border: `1px solid ${isDark ? "rgba(248,113,113,0.45)" : "#FCA5A5"}`, borderRadius: 8 }}>
                        <strong style={{ color: isDark ? "#fca5a5" : "#DC2626", fontSize: "13px" }}>⚠️ Delivery Failed</strong>
                        <p style={{ margin: "4px 0 0", color: isDark ? "#fecaca" : "#991B1B", fontSize: "12px" }}>
                          Reason: {selectedOrderForTimeline.failedReason || "Customer unreachable or address issue"}
                        </p>
                      </div>
                    ) : null}
                  </div>
                );
              })()}

              {/* Order Products Snapshot */}
              <div style={{ marginTop: 20, borderTop: `1px solid ${isDark ? "rgba(96,165,250,0.22)" : "#E2E8F0"}`, paddingTop: 16 }}>
                <h4 style={{ fontSize: "14px", fontWeight: 800, color: isDark ? "#eff6ff" : "#1E293B", marginBottom: 10 }}>
                  Purchased Products Snapshot ({selectedOrderForTimeline.items?.length || 0} items)
                </h4>
                <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 180, overflowY: "auto" }}>
                  {(selectedOrderForTimeline.items || []).map((itm, i) => (
                    <div
                      key={i}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        background: isDark ? "#06122a" : "#F8FAFC",
                        border: isDark ? "1px solid rgba(96,165,250,0.16)" : "none",
                        padding: "8px 12px",
                        borderRadius: 8,
                      }}
                    >
                      <div>
                        <strong style={{ fontSize: "13px", color: isDark ? "#eff6ff" : "#1E293B" }}>{itm.name}</strong>
                        <div style={{ fontSize: "11px", color: isDark ? "#93c5fd" : "#64748B" }}>
                          Qty: {itm.quantity} × ₹{Number(itm.price || 0).toFixed(2)}
                        </div>
                      </div>
                      <strong style={{ fontSize: "13px", color: isDark ? "#dbeafe" : "#0F172A" }}>
                        ₹{Number((itm.quantity || 1) * (itm.price || 0)).toFixed(2)}
                      </strong>
                    </div>
                  ))}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 12, padding: "8px 12px", background: isDark ? "rgba(37,99,235,0.22)" : "#EFF6FF", border: isDark ? "1px solid rgba(96,165,250,0.3)" : "none", borderRadius: 8 }}>
                  <strong style={{ color: isDark ? "#93c5fd" : "#1E40AF" }}>Total Amount</strong>
                  <strong style={{ color: isDark ? "#eff6ff" : "#1E40AF", fontSize: "15px" }}>
                    ₹{Number(selectedOrderForTimeline.totalAmount || 0).toFixed(2)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="del-modal-footer" style={{ borderTop: `1px solid ${isDark ? "rgba(96,165,250,0.22)" : "#E2E8F0"}`, padding: "12px 20px" }}>
              <button
                type="button"
                className="del-btn-secondary"
                onClick={() => setTimelineModalOpen(false)}
              >
                Close Progress View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Customer Review Details Modal */}
      {selectedReviewOrder && (
        <div
          className="pm-modal-backdrop"
          onClick={() => setSelectedReviewOrder(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.6)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "20px",
          }}
        >
          <div
            className="pm-modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{
              background: isDark ? "#091836" : "#FFFFFF",
              borderRadius: "16px",
              padding: "24px",
              width: "100%",
              maxWidth: "520px",
              boxShadow: isDark ? "0 20px 45px rgba(0,0,0,0.55)" : "0 20px 40px -15px rgba(0,0,0,0.25)",
              border: `1px solid ${isDark ? "rgba(96,165,250,0.32)" : "#E2E8F0"}`,
            }}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "18px",
                borderBottom: `1px solid ${isDark ? "rgba(96,165,250,0.22)" : "#F1F5F9"}`,
                paddingBottom: "12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: isDark ? "rgba(245,158,11,0.2)" : "#FEF3C7",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "18px",
                  }}
                >
                  ⭐
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "16px", fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A" }}>
                    Customer Delivery Review
                  </h3>
                  <span style={{ fontSize: "12px", color: isDark ? "#93c5fd" : "#64748B" }}>
                    Order #{selectedReviewOrder.orderNumber}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReviewOrder(null)}
                style={{
                  background: isDark ? "rgba(37,99,235,0.22)" : "#F1F5F9",
                  border: isDark ? "1px solid rgba(96,165,250,0.3)" : "none",
                  borderRadius: "8px",
                  width: "30px",
                  height: "30px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: isDark ? "#dbeafe" : "#64748B",
                  fontWeight: 800,
                }}
              >
                ✕
              </button>
            </div>

            {/* Customer Details Box */}
            <div
              style={{
                background: isDark ? "#06122a" : "#F8FAFC",
                borderRadius: "12px",
                padding: "12px 16px",
                marginBottom: "16px",
                border: `1px solid ${isDark ? "rgba(96,165,250,0.22)" : "#E2E8F0"}`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <span style={{ fontSize: "11px", fontWeight: 700, color: isDark ? "#93c5fd" : "#64748B", textTransform: "uppercase" }}>
                    Reviewed By
                  </span>
                  <div style={{ fontSize: "15px", fontWeight: 800, color: isDark ? "#eff6ff" : "#0F172A", marginTop: "2px" }}>
                    {selectedReviewOrder.review?.customerName ||
                      selectedReviewOrder.customer?.name ||
                      selectedReviewOrder.customerName ||
                      "Verified Customer"}
                  </div>
                  {(selectedReviewOrder.customer?.phone || selectedReviewOrder.customerPhone) && (
                    <div style={{ fontSize: "12px", color: isDark ? "#93c5fd" : "#64748B", marginTop: "2px" }}>
                      📞 {selectedReviewOrder.customer?.phone || selectedReviewOrder.customerPhone}
                    </div>
                  )}
                  <div style={{ fontSize: "12px", color: isDark ? "#bfdbfe" : "#334155", marginTop: "4px" }}>
                    📍 {selectedReviewOrder.deliveryAddress || selectedReviewOrder.customer?.address || "Address"}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <span
                    style={{
                      display: "inline-block",
                      background: isDark ? "rgba(37,99,235,0.22)" : "#EFF6FF",
                      color: isDark ? "#93c5fd" : "#1D4ED8",
                      fontSize: "11px",
                      fontWeight: 800,
                      padding: "3px 8px",
                      borderRadius: "6px",
                      border: `1px solid ${isDark ? "rgba(96,165,250,0.38)" : "#BFDBFE"}`,
                    }}
                  >
                    ✓ Verified Delivery Buyer
                  </span>
                  <div style={{ fontSize: "11px", color: isDark ? "#60a5fa" : "#94A3B8", marginTop: "4px" }}>
                    {selectedReviewOrder.review?.submittedAt
                      ? new Date(selectedReviewOrder.review.submittedAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Recent"}
                  </div>
                  {(selectedReviewOrder.assignedStaff?.name ||
                    selectedReviewOrder.assignedStaffName ||
                    selectedReviewOrder.deliveryStaff?.name) && (
                    <div style={{ fontSize: "11.5px", color: isDark ? "#60a5fa" : "#2563EB", fontWeight: 700, marginTop: "4px" }}>
                      🚚 Delivered by{" "}
                      {selectedReviewOrder.assignedStaff?.name ||
                        selectedReviewOrder.assignedStaffName ||
                        selectedReviewOrder.deliveryStaff?.name}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Star Rating & Comment Display */}
            <div
              style={{
                background: isDark ? "rgba(245,158,11,0.14)" : "#FFFBEB",
                borderRadius: "12px",
                padding: "16px",
                marginBottom: "18px",
                border: `1.5px solid ${isDark ? "rgba(245,158,11,0.38)" : "#FDE68A"}`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "8px" }}>
                {[...Array(5)].map((_, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: "20px",
                      color: i < (selectedReviewOrder.review?.rating || 5) ? "#F59E0B" : (isDark ? "#1e3a5f" : "#CBD5E1"),
                    }}
                  >
                    ★
                  </span>
                ))}
                <span style={{ fontSize: "15px", fontWeight: 800, color: isDark ? "#fde68a" : "#92400E", marginLeft: "6px" }}>
                  {selectedReviewOrder.review?.rating || 5}.0 / 5
                </span>
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 700,
                    color: isDark ? "#fef3c7" : "#B45309",
                    marginLeft: "auto",
                    background: isDark ? "rgba(245,158,11,0.22)" : "#FEF3C7",
                    padding: "2px 8px",
                    borderRadius: "6px",
                  }}
                >
                  {selectedReviewOrder.review?.rating === 5
                    ? "Outstanding!"
                    : selectedReviewOrder.review?.rating >= 4
                    ? "Very Good"
                    : "Feedback"}
                </span>
              </div>
              <div
                style={{
                  fontSize: "14px",
                  color: isDark ? "#fef3c7" : "#78350F",
                  fontStyle: "italic",
                  fontWeight: 600,
                  lineHeight: 1.5,
                }}
              >
                "{selectedReviewOrder.review?.comment || "Customer submitted star rating."}"
              </div>
            </div>

            {/* Delivered Items Purchased */}
            <div style={{ marginBottom: "18px" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: isDark ? "#93c5fd" : "#475569", textTransform: "uppercase" }}>
                Delivered Items ({selectedReviewOrder.items?.length || selectedReviewOrder.totalItems || 1} items)
              </span>
              <div
                style={{
                  marginTop: "6px",
                  maxHeight: "110px",
                  overflowY: "auto",
                  border: `1px solid ${isDark ? "rgba(96,165,250,0.22)" : "#F1F5F9"}`,
                  borderRadius: "8px",
                  padding: "8px 12px",
                  background: isDark ? "#06122a" : "#FAFAFA",
                }}
              >
                {(selectedReviewOrder.items || []).map((it, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontSize: "12px",
                      padding: "3px 0",
                      color: isDark ? "#bfdbfe" : "#334155",
                    }}
                  >
                    <span>
                      • {it.name} (x{it.quantity})
                    </span>
                    <strong style={{ color: isDark ? "#eff6ff" : "#0F172A" }}>₹{Number(it.price * it.quantity).toFixed(2)}</strong>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", fontWeight: 700, color: isDark ? "#60a5fa" : "#2563EB" }}>
                Total Paid: ₹{Number(selectedReviewOrder.totalAmount || 0).toFixed(2)}
              </span>
              <button
                type="button"
                onClick={() => setSelectedReviewOrder(null)}
                style={{
                  padding: "8px 18px",
                  borderRadius: "8px",
                  background: isDark ? "#2563eb" : "#0F172A",
                  color: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 700,
                  border: "none",
                  cursor: "pointer",
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

