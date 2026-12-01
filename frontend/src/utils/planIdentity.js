import { Zap, Shield, Crown, Gem } from "lucide-react";

/**
 * Shared visual identity for the 4 SaaS subscription plans:
 * - Basic: Grey + Starter (Zap)
 * - Standard: Blue + Shield
 * - Premium: Purple + Crown
 * - Enterprise: Gold + Diamond (Gem)
 */
export function getPlanIdentity(planName = "", isDark = false) {
  const normalized = String(planName || "").toLowerCase();

  if (normalized.includes("enterprise")) {
    return {
      key: "enterprise",
      label: "Enterprise",
      Icon: Gem,
      color: isDark ? "#fbbf24" : "#b45309",
      bg: isDark ? "rgba(245, 158, 11, 0.18)" : "#fef3c7",
      border: isDark ? "rgba(251, 191, 36, 0.42)" : "#fcd34d",
      accent: "#d97706",
    };
  }

  if (normalized.includes("premium")) {
    return {
      key: "premium",
      label: "Premium",
      Icon: Crown,
      color: isDark ? "#c4b5fd" : "#6d28d9",
      bg: isDark ? "rgba(139, 92, 246, 0.2)" : "#f3e8ff",
      border: isDark ? "rgba(167, 139, 250, 0.42)" : "#d8b4fe",
      accent: "#7c3aed",
    };
  }

  if (normalized.includes("standard")) {
    return {
      key: "standard",
      label: "Standard",
      Icon: Shield,
      color: isDark ? "#93c5fd" : "#1d4ed8",
      bg: isDark ? "rgba(37, 99, 235, 0.2)" : "#eff6ff",
      border: isDark ? "rgba(96, 165, 250, 0.42)" : "#bfdbfe",
      accent: "#2563eb",
    };
  }

  return {
    key: "basic",
    label: "Basic",
    Icon: Zap,
    color: isDark ? "#cbd5e1" : "#475569",
    bg: isDark ? "rgba(148, 163, 184, 0.18)" : "#f1f5f9",
    border: isDark ? "rgba(148, 163, 184, 0.35)" : "#cbd5e1",
    accent: "#64748b",
  };
}

