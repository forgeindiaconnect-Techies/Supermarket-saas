import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Send,
  MessageSquare,
  Search,
  Building2,
  Crown,
  Check,
  CheckCheck,
  Clock,
  Sparkles,
  Phone,
  Mail,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Filter,
  User,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Layers,
  ArrowLeft,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import "./SuperAdmin.css";

// Formats timestamp for conversation list: "Today, 01:25 PM" or "16 Nov, 01:25 PM"
function formatConvTime(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";

  const today = new Date();
  const isToday = d.toDateString() === today.toDateString();
  const timeStr = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });

  if (isToday) return `Today, ${timeStr}`;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = d.getDate();
  const month = months[d.getMonth()];
  return `${day} ${month}, ${timeStr}`;
}

// Formats timestamp for individual chat bubbles
function formatBubbleTime(isoString) {
  if (!isoString) return "";
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return "";

  const timeStr = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear();

  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return `Today, ${timeStr}`;
  }
  return `${day} ${month} ${year}, ${timeStr}`;
}

export default function SuperAdminChat() {
  const { user } = useAuth();
  const { superAdminTheme } = useTheme();
  const isDark = superAdminTheme === "dark";

  const [conversations, setConversations] = useState([]);
  const [selectedStore, setSelectedStore] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all"); // "all" | "unread" | "new" | "replied" | "resolved"
  const [loadingList, setLoadingList] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [mobileTab, setMobileTab] = useState("list");

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const selectedStoreRef = useRef(selectedStore);

  useEffect(() => {
    selectedStoreRef.current = selectedStore;
  }, [selectedStore]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. Fetch all supermarket conversations dynamically from database
  const fetchConversations = async (autoSelectFirst = true) => {
    try {
      setLoadingList(true);
      const res = await API.get("/chat/conversations");
      if (res.data?.success && Array.isArray(res.data.conversations)) {
        setConversations(res.data.conversations);

        // Auto-select first supermarket or preserve active selection
        if (autoSelectFirst && res.data.conversations.length > 0 && !selectedStoreRef.current) {
          handleSelectSupermarket(res.data.conversations[0]);
        } else if (selectedStoreRef.current) {
          const updatedActive = res.data.conversations.find(
            (c) => String(c.supermarketId) === String(selectedStoreRef.current.supermarketId)
          );
          if (updatedActive) {
            setSelectedStore(updatedActive);
            selectedStoreRef.current = updatedActive;
          }
        }
      }
    } catch (err) {
      console.warn("Fetch conversations notice:", err.message);
    } finally {
      setLoadingList(false);
    }
  };

  // 2. Select a Supermarket to load private thread
  const handleSelectSupermarket = async (store) => {
    setSelectedStore(store);
    selectedStoreRef.current = store;
    setInputText("");
    setStatusDropdownOpen(false);
    setMobileTab("chat");

    try {
      setLoadingMessages(true);
      const res = await API.get(`/chat/messages/${store.supermarketId}`);
      if (res.data?.success) {
        setMessages(res.data.messages || []);
        setTimeout(scrollToBottom, 60);

        // Mark incoming messages as read in database
        API.put(`/chat/read/${store.supermarketId}`).catch(() => {});

        // Clear local unread badge and sync status in both list and active header
        setConversations((prev) =>
          prev.map((c) =>
            c.supermarketId === store.supermarketId
              ? {
                  ...c,
                  unreadCount: 0,
                  chatStatus: c.chatStatus === "Unread" ? "Read" : c.chatStatus,
                }
              : c
          )
        );
        setSelectedStore((prev) =>
          prev && prev.supermarketId === store.supermarketId
            ? {
                ...prev,
                unreadCount: 0,
                chatStatus: prev.chatStatus === "Unread" ? "Read" : prev.chatStatus,
              }
            : prev
        );
      }
    } catch (err) {
      console.warn("Fetch store messages notice:", err.message);
    } finally {
      setLoadingMessages(false);
    }
  };

  // 3. Update Chat Status (New, Unread, Replied, Resolved)
  const handleUpdateStatus = async (newStatus) => {
    if (!selectedStore) return;
    setStatusDropdownOpen(false);

    try {
      const res = await API.put(`/chat/status/${selectedStore.supermarketId}`, { status: newStatus });
      if (res.data?.success) {
        setSelectedStore((prev) => ({ ...prev, chatStatus: newStatus }));
        setConversations((prev) =>
          prev.map((c) =>
            c.supermarketId === selectedStore.supermarketId ? { ...c, chatStatus: newStatus } : c
          )
        );
      }
    } catch (err) {
      console.error("Update status error:", err);
      alert(err.response?.data?.message || "Failed to update chat status.");
    }
  };

  // 4. Setup Socket.IO listener for real-time multi-tenant messages
  useEffect(() => {
    fetchConversations(true);

    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      auth: {
        role: "SUPER_ADMIN",
        supermarketCode: "ALL",
        token: localStorage.getItem("grocerease_auth_token") || "",
      },
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-tenant", { role: "SUPER_ADMIN", supermarketCode: "ALL" });
    });

    socket.on("chat:new_message", (msg) => {
      const currentActive = selectedStoreRef.current;
      const isCurrentThread = currentActive && String(currentActive.supermarketId) === String(msg.supermarketId);

      // Append message if looking at this supermarket
      if (isCurrentThread) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === msg._id)) return prev;
          return [...prev, msg];
        });
        setTimeout(scrollToBottom, 60);

        if (msg.senderRole === "STORE_ADMIN") {
          API.put(`/chat/read/${msg.supermarketId}`).catch(() => {});
        }
      }

      // Update directory preview, status and unread counter
      setConversations((prev) => {
        return prev.map((c) => {
          if (String(c.supermarketId) === String(msg.supermarketId)) {
            const willBeUnread = !isCurrentThread && msg.senderRole === "STORE_ADMIN";
            return {
              ...c,
              latestMessage: {
                text: msg.message,
                createdAt: msg.createdAt,
                senderRole: msg.senderRole,
                senderName: msg.senderName,
              },
              unreadCount: willBeUnread ? (c.unreadCount || 0) + 1 : 0,
              chatStatus: msg.senderRole === "SUPER_ADMIN" ? "Replied" : (willBeUnread ? "Unread" : "Replied"),
            };
          }
          return c;
        });
      });
    });

    socket.on("chat:status_updated", ({ supermarketId, chatStatus }) => {
      setConversations((prev) =>
        prev.map((c) => (String(c.supermarketId) === String(supermarketId) ? { ...c, chatStatus } : c))
      );
      if (selectedStoreRef.current && String(selectedStoreRef.current.supermarketId) === String(supermarketId)) {
        setSelectedStore((prev) => ({ ...prev, chatStatus }));
      }
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 5. Send Reply directly to the selected Supermarket
  const handleSendReply = async (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || !selectedStore || sending) return;

    const textToSend = inputText.trim();
    setInputText("");
    setSending(true);

    try {
      const res = await API.post("/chat/send", {
        supermarketId: selectedStore.supermarketId,
        message: textToSend,
      });

      if (res.data?.success && res.data.chatMessage) {
        const newMsg = res.data.chatMessage;
        setMessages((prev) => {
          if (prev.some((m) => m._id === newMsg._id)) return prev;
          return [...prev, newMsg];
        });

        // Update latest message and status in conversation list
        setConversations((prev) =>
          prev.map((c) =>
            c.supermarketId === selectedStore.supermarketId
              ? {
                  ...c,
                  chatStatus: "Replied",
                  latestMessage: {
                    text: textToSend,
                    createdAt: new Date().toISOString(),
                    senderRole: "SUPER_ADMIN",
                    senderName: "GrocerEase Super Admin",
                  },
                }
              : c
          )
        );

        setSelectedStore((prev) => ({ ...prev, chatStatus: "Replied" }));
        setTimeout(scrollToBottom, 60);
      }
    } catch (err) {
      console.error("Super Admin send reply error:", err);
      setInputText(textToSend);
      alert(err.response?.data?.message || "Failed to send reply. Please try again.");
    } finally {
      setSending(false);
    }
  };

  // Status Filter Counts
  const counts = useMemo(() => {
    const res = {
      all: conversations.length,
      unread: 0,
      new: 0,
      replied: 0,
      resolved: 0,
    };
    conversations.forEach((c) => {
      const st = (c.chatStatus || "new").toLowerCase();
      if (c.unreadCount > 0 || st === "unread") {
        res.unread += 1;
      }
      if (st === "new") res.new += 1;
      if (st === "replied") res.replied += 1;
      if (st === "resolved") res.resolved += 1;
    });
    return res;
  }, [conversations]);

  // Filtered Conversations based on search query and status filter
  const filteredConversations = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return conversations.filter((c) => {
      // 1. Search matching
      const matchesSearch =
        !q ||
        c.supermarketName.toLowerCase().includes(q) ||
        c.supermarketCode.toLowerCase().includes(q) ||
        (c.adminName && c.adminName.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q)) ||
        (c.phone && c.phone.toLowerCase().includes(q));

      if (!matchesSearch) return false;

      // 2. Status filter matching
      const st = (c.chatStatus || "new").toLowerCase();
      if (statusFilter === "all") return true;
      if (statusFilter === "unread") return c.unreadCount > 0 || st === "unread";
      if (statusFilter === "new") return st === "new";
      if (statusFilter === "replied") return st === "replied";
      if (statusFilter === "resolved") return st === "resolved";
      return true;
    });
  }, [conversations, searchQuery, statusFilter]);

  // Render Status Badge Pill
  const renderStatusBadge = (status, unreadCount = 0) => {
    const normalized = (status || "New").toLowerCase();

    if (unreadCount > 0 || normalized === "unread") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: isDark ? "rgba(239, 68, 68, 0.2)" : "#fef2f2",
            color: isDark ? "#fca5a5" : "#dc2626",
            border: isDark ? "1px solid rgba(248, 113, 113, 0.4)" : "1px solid #fecaca",
            padding: "2px 8px",
            borderRadius: "9999px",
            fontSize: "0.68rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.3px",
          }}
        >
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: isDark ? "#f87171" : "#dc2626",
              boxShadow: isDark ? "0 0 6px #f87171" : "0 0 6px #dc2626",
            }}
          />
          <span>Unread</span>
        </span>
      );
    }

    if (normalized === "new") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: isDark ? "rgba(59, 130, 246, 0.2)" : "#eff6ff",
            color: isDark ? "#93c5fd" : "#1d4ed8",
            border: isDark ? "1px solid rgba(96, 165, 250, 0.35)" : "1px solid #bfdbfe",
            padding: "2px 8px",
            borderRadius: "9999px",
            fontSize: "0.68rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.3px",
          }}
        >
          <Sparkles size={10} color={isDark ? "#60a5fa" : "#2563eb"} />
          <span>New</span>
        </span>
      );
    }

    if (normalized === "replied") {
      return (
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "5px",
            background: isDark ? "rgba(16, 185, 129, 0.2)" : "#ecfdf5",
            color: isDark ? "#6ee7b7" : "#047857",
            border: isDark ? "1px solid rgba(52, 211, 153, 0.35)" : "1px solid #a7f3d0",
            padding: "2px 8px",
            borderRadius: "9999px",
            fontSize: "0.68rem",
            fontWeight: 800,
            textTransform: "uppercase",
            letterSpacing: "0.3px",
          }}
        >
          <Check size={11} color={isDark ? "#34d399" : "#059669"} strokeWidth={2.4} />
          <span>Replied</span>
        </span>
      );
    }

    // Resolved
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          background: isDark ? "rgba(148, 163, 184, 0.16)" : "#f1f5f9",
          color: isDark ? "#cbd5e1" : "#475569",
          border: isDark ? "1px solid rgba(148, 163, 184, 0.28)" : "1px solid #cbd5e1",
          padding: "2px 8px",
          borderRadius: "9999px",
          fontSize: "0.68rem",
          fontWeight: 800,
          textTransform: "uppercase",
          letterSpacing: "0.3px",
        }}
      >
        <CheckCircle2 size={11} color={isDark ? "#94a3b8" : "#64748b"} />
        <span>Resolved</span>
      </span>
    );
  };

  return (
    <div className="sa-page-container" style={{ maxWidth: "1440px", margin: "0 auto", paddingBottom: "2rem" }}>
      {/* 1. Header with Live SaaS Platform Communications Badge & Grocery Art Banner */}
      <div className="sa-page-header" style={{ position: "relative", overflow: "hidden", minHeight: "120px" }}>
        <div className="sa-page-header-content" style={{ position: "relative", zIndex: 3, maxWidth: "60%" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
            <span className="sa-badge active">Multi-Tenant Communications</span>
            <span style={{ fontSize: "12px", color: isDark ? "#94b5a6" : "#64748b" }}>
              Dedicated Two-Way Supermarket Channels
            </span>
          </div>
          <h1 style={{ margin: "0 0 4px 0", fontSize: "1.45rem", fontWeight: 800, color: isDark ? "#ecfdf5" : "#064e3b" }}>
            Supermarket Support &amp; Chat Management
          </h1>
          <p style={{ margin: 0, fontSize: "0.86rem", color: isDark ? "#a7f3d0" : "#475569" }}>
            Centralized multi-tenant communication console. Easily identify each supermarket, monitor chat status, and send instant real-time replies.
          </p>
        </div>

        {/* Hero Cart Art Illustration matching supermarket banner */}
        <div
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            width: "48%",
            maxWidth: "520px",
            height: "100%",
            pointerEvents: "none",
            zIndex: 2,
            display: "flex",
            justifyContent: "flex-end",
            alignItems: "center",
            paddingRight: "135px",
            boxSizing: "border-box",
            overflow: "hidden",
          }}
        >
          <img
            src="/erp-banner-art.jpg"
            alt="Supermarket Support"
            style={{
              height: "100%",
              width: "auto",
              objectFit: "contain",
              objectPosition: "right center",
              maskImage: "linear-gradient(to right, transparent 0%, rgba(0, 0, 0, 0.25) 15%, black 45%)",
              WebkitMaskImage: "linear-gradient(to right, transparent 0%, rgba(0, 0, 0, 0.25) 15%, black 45%)",
              filter: "drop-shadow(0 3px 10px rgba(0,0,0,0.06))",
              opacity: isDark ? 0.85 : 1,
            }}
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        </div>

        <div
          className="sa-page-header-actions"
          style={{
            position: "relative",
            zIndex: 3,
            display: "flex",
            alignItems: "center",
            flexShrink: 0,
            marginLeft: "auto",
          }}
        >
          <button
            type="button"
            className="sa-btn-secondary"
            onClick={() => fetchConversations(false)}
            title="Refresh conversations"
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "9px 16px",
              borderRadius: "10px",
              border: isDark ? "1px solid rgba(52, 211, 153, 0.3)" : "1px solid #cbd5e1",
              background: isDark ? "#0c2b1f" : "#ffffff",
              color: isDark ? "#ecfdf5" : "#334155",
              fontWeight: 700,
              fontSize: "0.85rem",
              cursor: "pointer",
            }}
          >
            <RefreshCw size={15} className={loadingList ? "spin-icon" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 2. Main Two-Column Chat Command Center */}
      <div
        className={`sa-chat-grid-container ${mobileTab === "chat" ? "show-chat" : "show-list"}`}
      >
        {/* ================= Left Column: Supermarket Conversation Directory ================= */}
        <div
          className="sa-chat-list-col"
        >
          {/* Search Bar */}
          <div
            style={{
              padding: "14px 16px 10px 16px",
              borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.15)" : "1px solid #e2e8f0",
            }}
          >
            <div style={{ position: "relative" }}>
              <Search
                size={15}
                color={isDark ? "#6ee7b7" : "#64748b"}
                style={{ position: "absolute", left: "12px", top: "50%", transform: "translateY(-50%)" }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search supermarket, ID, admin or email..."
                style={{
                  width: "100%",
                  padding: "9px 12px 9px 36px",
                  borderRadius: "10px",
                  border: isDark ? "1.5px solid rgba(52, 211, 153, 0.25)" : "1.5px solid #cbd5e1",
                  background: isDark ? "#04120d" : "#f8fafc",
                  fontSize: "0.85rem",
                  outline: "none",
                  fontWeight: 500,
                  color: isDark ? "#ecfdf5" : "#0f172a",
                  boxSizing: "border-box",
                }}
              />
            </div>

            {/* Status Filter Tabs (All, Unread/Needs Reply, New, Replied, Resolved) */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                marginTop: "10px",
                overflowX: "auto",
                paddingBottom: "2px",
              }}
            >
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border:
                    statusFilter === "all"
                      ? "1.5px solid #10b981"
                      : isDark
                      ? "1px solid rgba(52, 211, 153, 0.2)"
                      : "1px solid #cbd5e1",
                  background: statusFilter === "all" ? "#059669" : isDark ? "#062117" : "#f8fafc",
                  color: statusFilter === "all" ? "#ffffff" : isDark ? "#a7f3d0" : "#334155",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>All</span>
                <span style={{ opacity: 0.85 }}>({counts.all})</span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("unread")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border:
                    statusFilter === "unread"
                      ? "1.5px solid #ef4444"
                      : isDark
                      ? "1px solid rgba(248, 113, 113, 0.3)"
                      : "1px solid #fecaca",
                  background: statusFilter === "unread" ? "#dc2626" : isDark ? "rgba(239, 68, 68, 0.14)" : "#fef2f2",
                  color: statusFilter === "unread" ? "#ffffff" : isDark ? "#fca5a5" : "#b91c1c",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>Unread</span>
                <span
                  style={{
                    background: statusFilter === "unread" ? "rgba(255,255,255,0.25)" : "#dc2626",
                    color: "#ffffff",
                    borderRadius: "9999px",
                    padding: "1px 5px",
                    fontSize: "0.65rem",
                    fontWeight: 800,
                  }}
                >
                  {counts.unread}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("new")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border:
                    statusFilter === "new"
                      ? "1.5px solid #3b82f6"
                      : isDark
                      ? "1px solid rgba(96, 165, 250, 0.25)"
                      : "1px solid #bfdbfe",
                  background: statusFilter === "new" ? "#2563eb" : isDark ? "rgba(37, 99, 235, 0.14)" : "#eff6ff",
                  color: statusFilter === "new" ? "#ffffff" : isDark ? "#93c5fd" : "#1d4ed8",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>New</span>
                <span>({counts.new})</span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("replied")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border:
                    statusFilter === "replied"
                      ? "1.5px solid #10b981"
                      : isDark
                      ? "1px solid rgba(52, 211, 153, 0.25)"
                      : "1px solid #a7f3d0",
                  background: statusFilter === "replied" ? "#059669" : isDark ? "rgba(16, 185, 129, 0.14)" : "#ecfdf5",
                  color: statusFilter === "replied" ? "#ffffff" : isDark ? "#6ee7b7" : "#047857",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>Replied</span>
                <span>({counts.replied})</span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter("resolved")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "8px",
                  border:
                    statusFilter === "resolved"
                      ? "1.5px solid #64748b"
                      : isDark
                      ? "1px solid rgba(148, 163, 184, 0.22)"
                      : "1px solid #cbd5e1",
                  background: statusFilter === "resolved" ? "#475569" : isDark ? "rgba(100, 116, 139, 0.14)" : "#f1f5f9",
                  color: statusFilter === "resolved" ? "#ffffff" : isDark ? "#94a3b8" : "#475569",
                  fontSize: "0.74rem",
                  fontWeight: 750,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                }}
              >
                <span>Resolved</span>
                <span>({counts.resolved})</span>
              </button>
            </div>
          </div>

          {/* Supermarket Conversation List */}
          <div style={{ flex: 1, overflowY: "auto" }}>
            {loadingList ? (
              <div style={{ padding: "3rem 1rem", textAlign: "center", color: isDark ? "#86efac" : "#047857", opacity: 0.85, fontSize: "13px" }}>
                <RefreshCw size={20} className="spin-icon" style={{ marginBottom: "8px" }} />
                <div>Loading conversations from database...</div>
              </div>
            ) : filteredConversations.length === 0 ? (
              <div style={{ padding: "3rem 1.5rem", textAlign: "center", color: isDark ? "#86efac" : "#64748b", opacity: 0.85 }}>
                <MessageSquare size={32} color={isDark ? "rgba(52, 211, 153, 0.4)" : "#94a3b8"} style={{ marginBottom: "8px" }} />
                <h4 style={{ margin: "0 0 4px 0", color: isDark ? "#ecfdf5" : "#0f172a", fontSize: "0.95rem" }}>No conversations found</h4>
                <p style={{ margin: 0, fontSize: "0.8rem" }}>
                  Try adjusting your search query or status filter.
                </p>
              </div>
            ) : (
              filteredConversations.map((store) => {
                const isSelected = selectedStore?.supermarketId === store.supermarketId;
                const hasUnread = store.unreadCount > 0;

                return (
                  <div
                    key={store.supermarketId}
                    onClick={() => handleSelectSupermarket(store)}
                    style={{
                      padding: "13px 15px",
                      borderBottom: isDark ? "1px solid rgba(52, 211, 153, 0.12)" : "1px solid #f1f5f9",
                      background: isSelected
                        ? isDark
                          ? "rgba(16, 185, 129, 0.18)"
                          : "#ecfdf5"
                        : hasUnread
                        ? isDark
                          ? "rgba(239, 68, 68, 0.1)"
                          : "#fef2f2"
                        : isDark
                        ? "#092017"
                        : "#ffffff",
                      borderLeft: isSelected
                        ? "4px solid #10b981"
                        : hasUnread
                        ? "4px solid #ef4444"
                        : "4px solid transparent",
                      cursor: "pointer",
                      transition: "all 0.15s ease",
                      display: "flex",
                      flexDirection: "column",
                      gap: "6px",
                    }}
                  >
                    {/* Top Row: Store Logo, Name, ID & Status Badge */}
                    <div style={{ display: "flex", alignItems: "flex-start", gap: "10px" }}>
                      {/* Logo / Avatar */}
                      <div
                        style={{
                          width: "42px",
                          height: "42px",
                          borderRadius: "12px",
                          background: isSelected ? "#059669" : isDark ? "rgba(16, 185, 129, 0.18)" : "#ecfdf5",
                          color: isSelected ? "#ffffff" : isDark ? "#34d399" : "#059669",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 850,
                          fontSize: "14px",
                          flexShrink: 0,
                          border: isDark ? "1.5px solid rgba(52, 211, 153, 0.3)" : "1.5px solid #a7f3d0",
                          overflow: "hidden",
                        }}
                      >
                        {store.logoUrl ? (
                          <img
                            src={store.logoUrl}
                            alt={store.supermarketName}
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          store.supermarketName.charAt(0).toUpperCase()
                        )}
                      </div>

                      {/* Store Name, Unique ID & Status */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                          <strong
                            style={{
                              fontSize: "0.92rem",
                              color: isDark ? "#ecfdf5" : "#0f172a",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              letterSpacing: "-0.01em",
                            }}
                            title={store.supermarketName}
                          >
                            {store.supermarketName}
                          </strong>

                          {/* Chat Status Badge */}
                          {renderStatusBadge(store.chatStatus, store.unreadCount)}
                        </div>

                        {/* Unique ID & Plan */}
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
                          <span
                            style={{
                              background: isDark ? "rgba(16, 185, 129, 0.18)" : "#ecfdf5",
                              color: isDark ? "#6ee7b7" : "#047857",
                              padding: "1px 6px",
                              borderRadius: "4px",
                              fontSize: "0.68rem",
                              fontWeight: 800,
                              letterSpacing: "0.2px",
                              border: isDark ? "none" : "1px solid #a7f3d0",
                            }}
                          >
                            {store.supermarketCode}
                          </span>
                          <span style={{ fontSize: "0.72rem", color: isDark ? "#bce3d3" : "#64748b" }}>
                            {store.plan} Plan
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Middle Row: Admin Name, Email & Phone */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        fontSize: "0.72rem",
                        color: isDark ? "#86efac" : "#475569",
                        background: isSelected
                          ? isDark
                            ? "rgba(4, 18, 13, 0.55)"
                            : "#ffffff"
                          : isDark
                          ? "rgba(6, 40, 26, 0.55)"
                          : "#f8fafc",
                        border: isDark ? "none" : "1px solid #e2e8f0",
                        padding: "5px 8px",
                        borderRadius: "6px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <User size={12} color={isDark ? "#34d399" : "#059669"} />
                        <span style={{ fontWeight: 650, color: isDark ? "#d1fae5" : "#0f172a" }}>{store.adminName}</span>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <Mail size={12} color={isDark ? "#6ee7b7" : "#059669"} />
                        <span style={{ wordBreak: "break-all" }}>{store.email}</span>
                      </div>
                      {store.phone && (
                        <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                          <Phone size={11} color={isDark ? "#6ee7b7" : "#059669"} />
                          <span>{store.phone}</span>
                        </div>
                      )}
                    </div>

                    {/* Bottom Row: Last Message Preview, Time & Unread Badge */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "2px" }}>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "0.78rem",
                          color: hasUnread
                            ? isDark
                              ? "#ecfdf5"
                              : "#0f172a"
                            : isDark
                            ? "#86efac"
                            : "#475569",
                          opacity: hasUnread ? 1 : isDark ? 0.72 : 0.9,
                          fontWeight: hasUnread ? 750 : 450,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          maxWidth: "220px",
                        }}
                      >
                        {store.latestMessage ? (
                          <>
                            <span
                              style={{
                                color:
                                  store.latestMessage.senderRole === "SUPER_ADMIN"
                                    ? isDark
                                      ? "#34d399"
                                      : "#059669"
                                    : isDark
                                    ? "#60a5fa"
                                    : "#2563eb",
                                fontWeight: 700,
                              }}
                            >
                              {store.latestMessage.senderRole === "SUPER_ADMIN" ? "You: " : `${store.adminName.split(" ")[0]}: `}
                            </span>
                            <span>{store.latestMessage.text}</span>
                          </>
                        ) : (
                          <span style={{ fontStyle: "italic", color: isDark ? "#6ee7b7" : "#64748b", opacity: 0.75 }}>
                            No messages yet
                          </span>
                        )}
                      </p>

                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        {store.latestMessage && (
                          <span style={{ fontSize: "0.68rem", color: isDark ? "#6ee7b7" : "#64748b", opacity: 0.85, whiteSpace: "nowrap" }}>
                            {formatConvTime(store.latestMessage.createdAt)}
                          </span>
                        )}

                        {hasUnread && (
                          <span
                            style={{
                              background: "#dc2626",
                              color: "#ffffff",
                              fontSize: "0.68rem",
                              fontWeight: 850,
                              borderRadius: "9999px",
                              padding: "2px 7px",
                              lineHeight: 1,
                              boxShadow: "0 2px 6px rgba(220, 38, 38, 0.4)",
                            }}
                          >
                            {store.unreadCount} New
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ================= Right Column: Private Supermarket Thread ================= */}
        <div
          className="sa-chat-thread-col"
        >
          {selectedStore ? (
            <>
              {/* Selected Supermarket Header with Full Details */}
              <div
                className="sa-chat-thread-header"
              >
                {/* Store Profile Details */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    className="sa-chat-mobile-back-btn"
                    onClick={() => setMobileTab("list")}
                    title="Back to Supermarket List"
                  >
                    <ArrowLeft size={16} />
                    <span>Stores</span>
                  </button>
                  <div
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "12px",
                      background: "#059669",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 850,
                      fontSize: "16px",
                      border: "2px solid rgba(52, 211, 153, 0.4)",
                      overflow: "hidden",
                      flexShrink: 0,
                    }}
                  >
                    {selectedStore.logoUrl ? (
                      <img
                        src={selectedStore.logoUrl}
                        alt={selectedStore.supermarketName}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                        }}
                      />
                    ) : (
                      selectedStore.supermarketName.charAt(0).toUpperCase()
                    )}
                  </div>

                  <div>
                    {/* Supermarket Name & Unique ID */}
                    <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                      <h2 style={{ margin: 0, fontSize: "1.18rem", fontWeight: 850, color: isDark ? "#ecfdf5" : "#0f172a" }}>
                        {selectedStore.supermarketName}
                      </h2>
                      <span
                        style={{
                          background: isDark ? "rgba(16, 185, 129, 0.18)" : "#ecfdf5",
                          color: isDark ? "#6ee7b7" : "#047857",
                          padding: "2px 8px",
                          borderRadius: "6px",
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          border: isDark ? "1px solid rgba(52, 211, 153, 0.3)" : "1px solid #a7f3d0",
                          letterSpacing: "0.3px",
                        }}
                      >
                        ID: {selectedStore.supermarketCode}
                      </span>
                      {renderStatusBadge(selectedStore.chatStatus, selectedStore.unreadCount)}
                    </div>

                    {/* Admin Contact Details Row */}
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "12px",
                        fontSize: "0.8rem",
                        color: isDark ? "#bce3d3" : "#475569",
                        marginTop: "4px",
                        flexWrap: "wrap",
                      }}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <User size={13} color={isDark ? "#34d399" : "#059669"} />
                        <strong>Admin:</strong> {selectedStore.adminName}
                      </span>
                      <span>&bull;</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <Mail size={13} color={isDark ? "#34d399" : "#059669"} />
                        <strong>Email:</strong> {selectedStore.email}
                      </span>
                      {selectedStore.phone && (
                        <>
                          <span>&bull;</span>
                          <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                            <Phone size={13} color={isDark ? "#34d399" : "#059669"} />
                            <strong>Contact:</strong> {selectedStore.phone}
                          </span>
                        </>
                      )}
                      <span>&bull;</span>
                      <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                        <Crown size={13} color="#d97706" />
                        <span>{selectedStore.plan} Plan</span>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status Toggle & Tenant Security Controls */}
                <div style={{ display: "flex", alignItems: "center", gap: "10px", position: "relative" }}>
                  {/* Status Dropdown Menu */}
                  <div style={{ position: "relative" }}>
                    <button
                      type="button"
                      onClick={() => setStatusDropdownOpen((prev) => !prev)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "7px 12px",
                        borderRadius: "8px",
                        border: isDark ? "1.5px solid rgba(52, 211, 153, 0.3)" : "1.5px solid #cbd5e1",
                        background: isDark ? "#062117" : "#ffffff",
                        color: isDark ? "#d1fae5" : "#334155",
                        fontSize: "0.78rem",
                        fontWeight: 750,
                        cursor: "pointer",
                      }}
                    >
                      <span>Status:</span>
                      <strong style={{ color: isDark ? "#34d399" : "#059669" }}>{selectedStore.chatStatus || "New"}</strong>
                      <ChevronDown size={14} color={isDark ? "#6ee7b7" : "#64748b"} />
                    </button>

                    {statusDropdownOpen && (
                      <div
                        style={{
                          position: "absolute",
                          top: "calc(100% + 4px)",
                          right: 0,
                          width: "160px",
                          background: isDark ? "#092017" : "#ffffff",
                          borderRadius: "10px",
                          border: isDark ? "1px solid rgba(52, 211, 153, 0.25)" : "1px solid #cbd5e1",
                          boxShadow: isDark ? "0 12px 32px rgba(0, 0, 0, 0.55)" : "0 10px 25px rgba(15, 23, 42, 0.12)",
                          padding: "4px",
                          zIndex: 50,
                        }}
                      >
                        {["New", "Unread", "Replied", "Resolved"].map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => handleUpdateStatus(st)}
                            style={{
                              width: "100%",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              padding: "7px 10px",
                              borderRadius: "6px",
                              border: "none",
                              background:
                                selectedStore.chatStatus === st
                                  ? isDark
                                    ? "rgba(16, 185, 129, 0.2)"
                                    : "#ecfdf5"
                                  : "transparent",
                              color:
                                selectedStore.chatStatus === st
                                  ? isDark
                                    ? "#34d399"
                                    : "#059669"
                                  : isDark
                                  ? "#d1fae5"
                                  : "#334155",
                              fontSize: "0.78rem",
                              fontWeight: 700,
                              cursor: "pointer",
                              textAlign: "left",
                            }}
                          >
                            <span>{st}</span>
                            {selectedStore.chatStatus === st && <Check size={14} color={isDark ? "#34d399" : "#059669"} />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Tenant Line Security Pill */}
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      background: isDark ? "rgba(16, 185, 129, 0.16)" : "#ecfdf5",
                      border: isDark ? "1.5px solid rgba(52, 211, 153, 0.3)" : "1.5px solid #a7f3d0",
                      color: isDark ? "#6ee7b7" : "#047857",
                      padding: "6px 12px",
                      borderRadius: "8px",
                      fontSize: "0.76rem",
                      fontWeight: 750,
                    }}
                  >
                    <ShieldCheck size={14} color={isDark ? "#34d399" : "#059669"} />
                    <span>Tenant Isolated</span>
                  </span>
                </div>
              </div>

              {/* Messages History Area */}
              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "1.5rem",
                  background: isDark ? "#04120d" : "#f8fafc",
                  display: "flex",
                  flexDirection: "column",
                  gap: "1rem",
                }}
              >
                {loadingMessages ? (
                  <div style={{ margin: "auto", color: isDark ? "#86efac" : "#047857", opacity: 0.85, fontSize: "14px", textAlign: "center" }}>
                    <RefreshCw size={20} className="spin-icon" style={{ marginBottom: "6px" }} />
                    <div>Loading private message history...</div>
                  </div>
                ) : messages.length === 0 ? (
                  <div style={{ margin: "auto", textAlign: "center", color: isDark ? "#86efac" : "#64748b", padding: "2rem" }}>
                    <div
                      style={{
                        width: "56px",
                        height: "56px",
                        borderRadius: "16px",
                        background: isDark ? "rgba(16, 185, 129, 0.16)" : "#ecfdf5",
                        color: isDark ? "#34d399" : "#059669",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 12px auto",
                      }}
                    >
                      <MessageSquare size={28} />
                    </div>
                    <h3 style={{ margin: "0 0 6px 0", color: isDark ? "#ecfdf5" : "#0f172a", fontSize: "1.05rem" }}>
                      Direct Communication Channel Active
                    </h3>
                    <p style={{ margin: 0, fontSize: "0.85rem", color: isDark ? "#86efac" : "#64748b", maxWidth: "340px" }}>
                      Send an official reply or welcome notice to <strong>{selectedStore.supermarketName}</strong>. All messages are securely isolated to this supermarket.
                    </p>
                  </div>
                ) : (
                  messages.map((m, idx) => {
                    const isSuperAdmin = m.senderRole === "SUPER_ADMIN";
                    return (
                      <div
                        key={m._id || idx}
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          alignItems: isSuperAdmin ? "flex-end" : "flex-start",
                        }}
                      >
                        {/* Sender Label */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            marginBottom: "3px",
                            padding: "0 4px",
                          }}
                        >
                          <span
                            style={{
                              fontSize: "0.72rem",
                              fontWeight: 750,
                              color: isSuperAdmin
                                ? isDark
                                  ? "#34d399"
                                  : "#059669"
                                : isDark
                                ? "#60a5fa"
                                : "#2563eb",
                            }}
                          >
                            {isSuperAdmin
                              ? "GrocerEase Super Admin (You)"
                              : `${selectedStore.supermarketName} (${selectedStore.adminName})`}
                          </span>
                          {!isSuperAdmin && (
                            <span
                              style={{
                                background: isDark ? "rgba(59, 130, 246, 0.2)" : "#dbeafe",
                                color: isDark ? "#93c5fd" : "#1d4ed8",
                                fontSize: "0.62rem",
                                fontWeight: 800,
                                padding: "1px 5px",
                                borderRadius: "4px",
                              }}
                            >
                              {selectedStore.supermarketCode}
                            </span>
                          )}
                        </div>

                        {/* Bubble */}
                        <div
                          style={{
                            maxWidth: "75%",
                            padding: "11px 16px",
                            borderRadius: isSuperAdmin ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                            background: isSuperAdmin ? "#059669" : isDark ? "#0b281d" : "#ffffff",
                            color: isSuperAdmin ? "#ffffff" : isDark ? "#ecfdf5" : "#0f172a",
                            border: isSuperAdmin
                              ? "none"
                              : isDark
                              ? "1.5px solid rgba(52, 211, 153, 0.22)"
                              : "1.5px solid #e2e8f0",
                            boxShadow: isSuperAdmin
                              ? "0 3px 12px rgba(16, 185, 129, 0.28)"
                              : isDark
                              ? "0 2px 8px rgba(0, 0, 0, 0.28)"
                              : "0 2px 8px rgba(15, 23, 42, 0.05)",
                            fontSize: "0.9rem",
                            lineHeight: 1.5,
                            wordBreak: "break-word",
                          }}
                        >
                          {m.message}
                        </div>

                        {/* Accurate Timestamp & Read Receipt */}
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "5px",
                            marginTop: "3px",
                            padding: "0 4px",
                            fontSize: "0.68rem",
                            color: isDark ? "#6ee7b7" : "#64748b",
                            opacity: isDark ? 0.65 : 0.9,
                          }}
                        >
                          <Clock size={11} color={isDark ? "#6ee7b7" : "#64748b"} />
                          <span>{formatBubbleTime(m.createdAt)}</span>
                          {isSuperAdmin && (
                            <span style={{ display: "inline-flex", alignItems: "center", marginLeft: "2px" }}>
                              {m.isRead ? (
                                <CheckCheck size={13} color={isDark ? "#34d399" : "#059669"} title="Read by Store Admin" />
                              ) : (
                                <Check size={13} color={isDark ? "#6ee7b7" : "#64748b"} title="Delivered to Store" />
                              )}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer Bar */}
              <form
                onSubmit={handleSendReply}
                style={{
                  padding: "14px 20px",
                  background: isDark ? "#092017" : "#ffffff",
                  borderTop: isDark ? "1px solid rgba(52, 211, 153, 0.2)" : "1px solid #e2e8f0",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                }}
              >
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={`Reply to ${selectedStore.supermarketName} (ID: ${selectedStore.supermarketCode})...`}
                  disabled={sending}
                  style={{
                    flex: 1,
                    padding: "11px 16px",
                    borderRadius: "12px",
                    border: isDark ? "1.5px solid rgba(52, 211, 153, 0.25)" : "1.5px solid #cbd5e1",
                    background: isDark ? "#04120d" : "#f8fafc",
                    fontSize: "0.9rem",
                    fontWeight: 500,
                    outline: "none",
                    color: isDark ? "#ecfdf5" : "#0f172a",
                    transition: "border 0.15s ease",
                  }}
                />
                <button
                  type="submit"
                  disabled={!inputText.trim() || sending}
                  style={{
                    background: inputText.trim() && !sending ? "#059669" : isDark ? "rgba(52, 211, 153, 0.2)" : "#cbd5e1",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "12px",
                    padding: "11px 24px",
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    fontSize: "0.88rem",
                    fontWeight: 800,
                    cursor: inputText.trim() && !sending ? "pointer" : "not-allowed",
                    boxShadow: inputText.trim() && !sending ? "0 4px 14px rgba(16, 185, 129, 0.35)" : "none",
                    transition: "all 0.15s ease",
                    minWidth: "100px",
                    justifyContent: "center",
                  }}
                >
                  <span>{sending ? "Sending..." : "Reply"}</span>
                  <Send size={15} />
                </button>
              </form>
            </>
          ) : (
            <div style={{ margin: "auto", textAlign: "center", color: isDark ? "#86efac" : "#64748b", padding: "2rem" }}>
              <Building2 size={40} color={isDark ? "rgba(52, 211, 153, 0.45)" : "#94a3b8"} style={{ marginBottom: "12px" }} />
              <h3 style={{ margin: "0 0 6px 0", color: isDark ? "#ecfdf5" : "#0f172a" }}>Select a Supermarket</h3>
              <p style={{ margin: 0, fontSize: "0.86rem", maxWidth: "340px" }}>
                Select a registered supermarket from the left directory to track messages and send private replies.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
