import React, { useState, useEffect, useRef } from "react";
import {
  Send,
  MessageSquare,
  Shield,
  Clock,
  Check,
  CheckCheck,
  AlertCircle,
  Building2,
  Sparkles,
  Phone,
  Mail,
  HelpCircle,
  Crown,
} from "lucide-react";
import { io } from "socket.io-client";
import API, { SOCKET_URL } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useTheme } from "../../context/ThemeContext";
import ErpPageBanner from "../../components/ErpPageBanner";
import "./ProductManagement.css";
import "./StoreChat.css";

export default function StoreChat() {
  const { user, currentSupermarket } = useAuth();
  const { storeAdminTheme } = useTheme();
  const isDark = storeAdminTheme === "dark";
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [storeInfo, setStoreInfo] = useState({
    id: currentSupermarket?._id || "",
    name: currentSupermarket?.name || "Supermarket",
    code: currentSupermarket?.code || "",
  });

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. Initial Load of Messages & Socket Connection
  useEffect(() => {
    let isMounted = true;

    const fetchChatHistory = async () => {
      try {
        setLoading(true);
        // Get fresh user and supermarket identity
        const meRes = await API.get("/auth/me");
        if (meRes.data?.success) {
          const sm = meRes.data.supermarket || currentSupermarket;
          if (sm) {
            setStoreInfo({
              id: sm._id,
              name: sm.name,
              code: sm.code,
            });
          }
        }

        const res = await API.get("/chat/messages");
        if (res.data?.success && isMounted) {
          setMessages(res.data.messages || []);
          setTimeout(scrollToBottom, 100);

          // Mark unread Super Admin messages as read
          if (res.data.supermarketId) {
            API.put(`/chat/read/${res.data.supermarketId}`).catch(() => {});
          }
        }
      } catch (err) {
        console.warn("Fetch chat error:", err.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchChatHistory();

    // 2. Setup Socket.IO for real-time private chat
    const socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      auth: {
        role: "STORE_ADMIN",
        supermarketId: currentSupermarket?._id || "",
        supermarketCode: currentSupermarket?.code || "",
        token: localStorage.getItem("grocerease_auth_token") || "",
      },
    });

    socketRef.current = socket;

    socket.on("connect", () => {
      socket.emit("join-tenant", {
        role: "STORE_ADMIN",
        supermarketId: currentSupermarket?._id,
        supermarketCode: currentSupermarket?.code,
      });
    });

    socket.on("chat:new_message", (msg) => {
      if (!isMounted) return;
      setMessages((prev) => {
        // Prevent duplicate append
        if (prev.some((m) => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
      setTimeout(scrollToBottom, 80);

      // If message came from Super Admin, mark as read
      if (msg.senderRole === "SUPER_ADMIN" && msg.supermarketId) {
        API.put(`/chat/read/${msg.supermarketId}`).catch(() => {});
      }
    });

    return () => {
      isMounted = false;
      socket.disconnect();
    };
  }, [currentSupermarket]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // 3. Send Message
  const handleSendMessage = async (e) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || sending) return;

    const textToSend = inputText.trim();
    setInputText("");
    setSending(true);

    try {
      const res = await API.post("/chat/send", {
        message: textToSend,
      });

      if (res.data?.success && res.data.chatMessage) {
        setMessages((prev) => {
          if (prev.some((m) => m._id === res.data.chatMessage._id)) return prev;
          return [...prev, res.data.chatMessage];
        });
        setTimeout(scrollToBottom, 80);
      }
    } catch (err) {
      console.error("Send message error:", err);
      // Revert text on failure
      setInputText(textToSend);
      alert(err.response?.data?.message || "Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  const formatMessageTime = (isoString) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    return d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="grocer-page-container store-chat-page-wrapper">
      {/* 1. TOP HERO BANNER WITH FRESH PRODUCE CART ART (EXACT ERP STYLE) */}
      <ErpPageBanner
        title="Super Admin Chat"
        subtitle={`Direct encrypted communication channel with GrocerEase Super Admin • Dedicated private support line for ${storeInfo.name}`}
        badges={[
          "Online • Dedicated Private Line",
          "End-to-End Encrypted",
          `Tenant ID: ${storeInfo.code || "SM-Branch"}`
        ]}
        icon={<MessageSquare size={22} color="#ffffff" strokeWidth={2.4} />}
      />

      {/* 2. Main Chat Box Container */}
      <div className="store-chat-box">
        {/* Chat Window Top Bar */}
        <div className="store-chat-top-bar">
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <div
              style={{
                width: "40px",
                height: "40px",
                borderRadius: "50%",
                background: isDark ? "#1d4ed8" : "#1e40af",
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: "14px",
                boxShadow: "0 2px 6px rgba(37, 99, 235, 0.25)",
                flexShrink: 0,
              }}
            >
              SA
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                <strong style={{ fontSize: "0.92rem", color: isDark ? "#eff6ff" : "#0f172a" }}>
                  GrocerEase Super Admin
                </strong>
                <Crown size={14} color="#f59e0b" />
              </div>
              <span style={{ fontSize: "0.74rem", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.8 : 1, display: "block" }}>
                Platform Support &bull; Multi-Tenant Head Office
              </span>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            {/* Store Identifier Pill */}
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                background: isDark ? "#0b1b3a" : "#ffffff",
                border: isDark ? "1px solid rgba(59, 130, 246, 0.3)" : "1px solid #bfdbfe",
                padding: "4px 10px",
                borderRadius: "8px",
                fontSize: "0.76rem",
                fontWeight: 700,
                color: isDark ? "#eff6ff" : "#0f172a",
                boxShadow: isDark ? "0 2px 6px rgba(0, 0, 0, 0.25)" : "0 1px 4px rgba(37, 99, 235, 0.08)",
              }}
            >
              <Building2 size={13} color={isDark ? "#60a5fa" : "#2563eb"} />
              <span>{storeInfo.name}</span>
              <span style={{ color: isDark ? "#93c5fd" : "#2563eb", fontWeight: 600 }}>({storeInfo.code || "Branch"})</span>
            </div>

            <div
              className="store-chat-encrypted-badge"
              style={{
                fontSize: "0.76rem",
                color: isDark ? "#93c5fd" : "#1d4ed8",
                background: isDark ? "rgba(37, 99, 235, 0.2)" : "#eff6ff",
                border: isDark ? "1px solid rgba(96, 165, 250, 0.35)" : "1px solid #bfdbfe",
                padding: "4px 10px",
                borderRadius: "8px",
                fontWeight: 700,
                whiteSpace: "nowrap",
              }}
            >
              Encrypted &bull; Strictly Tenant-Isolated
            </div>
          </div>
        </div>

        {/* Chat Messages Stream Area */}
        <div className="store-chat-messages-area">
          {loading ? (
            <div style={{ margin: "auto", textAlign: "center", color: isDark ? "#93c5fd" : "#2563eb" }}>
              <div style={{ fontSize: "14px", fontWeight: 600 }}>Loading conversation...</div>
            </div>
          ) : messages.length === 0 ? (
            <div
              style={{
                margin: "auto",
                maxWidth: "460px",
                textAlign: "center",
                padding: "2rem",
                background: isDark ? "#091836" : "#ffffff",
                borderRadius: "16px",
                border: isDark ? "1px dashed rgba(59, 130, 246, 0.35)" : "1px dashed #93c5fd",
              }}
            >
              <div
                style={{
                  width: "52px",
                  height: "52px",
                  borderRadius: "50%",
                  background: isDark ? "rgba(37, 99, 235, 0.22)" : "#eff6ff",
                  color: isDark ? "#60a5fa" : "#2563eb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  margin: "0 auto 12px auto",
                }}
              >
                <Sparkles size={24} />
              </div>
              <h3 style={{ margin: "0 0 6px 0", fontSize: "1.05rem", fontWeight: 800, color: isDark ? "#eff6ff" : "#0f172a" }}>
                Start a Conversation with Super Admin
              </h3>
              <p style={{ margin: "0 0 16px 0", fontSize: "0.82rem", color: isDark ? "#93c5fd" : "#64748b", opacity: isDark ? 0.85 : 1, lineHeight: 1.5 }}>
                Have questions regarding your subscription plan, POS turnstile clearance, inventory sync, or billing? Messages sent here go directly to the GrocerEase Super Admin console.
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" }}>
                <button
                  type="button"
                  onClick={() => setInputText("Hello Super Admin, I have an inquiry regarding our subscription plan.")}
                  style={{
                    background: isDark ? "rgba(37, 99, 235, 0.18)" : "#eff6ff",
                    border: isDark ? "1px solid rgba(96, 165, 250, 0.35)" : "1px solid #bfdbfe",
                    borderRadius: "8px",
                    padding: "6px 12px",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    color: isDark ? "#bfdbfe" : "#1d4ed8",
                    cursor: "pointer",
                  }}
                >
                  Plan Inquiry
                </button>
                <button
                  type="button"
                  onClick={() => setInputText("Hello Super Admin, our POS exit turnstiles are running smoothly.")}
                  style={{
                    background: isDark ? "rgba(37, 99, 235, 0.18)" : "#eff6ff",
                    border: isDark ? "1px solid rgba(96, 165, 250, 0.35)" : "1px solid #bfdbfe",
                    borderRadius: "8px",
                    padding: "6px 12px",
                    fontSize: "0.78rem",
                    fontWeight: 600,
                    color: isDark ? "#bfdbfe" : "#1d4ed8",
                    cursor: "pointer",
                  }}
                >
                  Turnstile Status
                </button>
              </div>
            </div>
          ) : (
            messages.map((m, idx) => {
              const isMe = m.senderRole === "STORE_ADMIN";
              return (
                <div
                  key={m._id || idx}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: isMe ? "flex-end" : "flex-start",
                  }}
                >
                  {/* Sender Label */}
                  <span
                    style={{
                      fontSize: "0.72rem",
                      fontWeight: 700,
                      color: isMe ? (isDark ? "#60a5fa" : "#2563eb") : isDark ? "#93c5fd" : "#475569",
                      marginBottom: "3px",
                      padding: "0 4px",
                    }}
                  >
                    {isMe ? `${storeInfo.name} (You)` : "GrocerEase Super Admin"}
                  </span>

                  {/* Message Bubble */}
                  <div
                    style={{
                      maxWidth: "75%",
                      padding: "11px 16px",
                      borderRadius: isMe ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                      background: isMe ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)" : isDark ? "#0b1b3a" : "#ffffff",
                      color: isMe ? "#ffffff" : isDark ? "#eff6ff" : "#0f172a",
                      border: isMe ? "none" : isDark ? "1px solid rgba(59, 130, 246, 0.28)" : "1px solid #dbeafe",
                      boxShadow: isMe
                        ? "0 4px 14px rgba(37, 99, 235, 0.35)"
                        : isDark
                        ? "0 2px 10px rgba(0, 0, 0, 0.3)"
                        : "0 2px 8px rgba(15, 23, 42, 0.06)",
                      fontSize: "0.9rem",
                      lineHeight: 1.45,
                      wordBreak: "break-word",
                    }}
                  >
                    {m.message}
                  </div>

                  {/* Timestamp & Status */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "4px",
                      marginTop: "3px",
                      padding: "0 4px",
                      fontSize: "0.68rem",
                      color: isDark ? "#93c5fd" : "#64748b",
                      opacity: isDark ? 0.72 : 0.9,
                    }}
                  >
                    <span>{formatMessageTime(m.createdAt)}</span>
                    {isMe && (
                      <span>
                        {m.isRead ? (
                          <CheckCheck size={12} color={isDark ? "#60a5fa" : "#2563eb"} title="Read by Super Admin" />
                        ) : (
                          <Check size={12} color={isDark ? "#93c5fd" : "#64748b"} title="Delivered" />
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

        {/* Message Input Bar */}
        <form onSubmit={handleSendMessage} className="store-chat-input-form">
          <input
            type="text"
            className="store-chat-input"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder={`Message Super Admin...`}
            disabled={sending}
          />
          <button
            type="submit"
            className="store-chat-send-btn"
            disabled={!inputText.trim() || sending}
            style={{
              background:
                inputText.trim() && !sending
                  ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                  : isDark
                  ? "rgba(59, 130, 246, 0.22)"
                  : "#cbd5e1",
              color: "#ffffff",
              cursor: inputText.trim() && !sending ? "pointer" : "not-allowed",
              boxShadow: inputText.trim() && !sending ? "0 4px 14px rgba(37, 99, 235, 0.38)" : "none",
            }}
          >
            <span>{sending ? "Sending..." : "Send"}</span>
            <Send size={15} />
          </button>
        </form>
      </div>
    </div>
  );
}

