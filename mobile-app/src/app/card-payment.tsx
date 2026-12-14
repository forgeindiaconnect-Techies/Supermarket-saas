import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Theme } from "../constants/colors";
import { useCart } from "../context/CartContext";

export default function CardPaymentScreen() {
  const router = useRouter();
  const { clearCart } = useCart();
  const { totalAmount = "0" } = useLocalSearchParams<{ totalAmount?: string }>();

  const [cardNumber, setCardNumber] = useState("");
  const [cardholderName, setCardholderName] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvv, setCvv] = useState("");
  const [error, setError] = useState("");
  const [demoSuccess, setDemoSuccess] = useState<{
    txnRef: string;
    status: "DEMO_PAID";
  } | null>(null);

  const formatCardNumber = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 16);
    return digits.replace(/(.{4})/g, "$1 ").trim();
  };

  const formatExpiry = (text: string) => {
    const digits = text.replace(/\D/g, "").slice(0, 4);
    if (digits.length >= 3) {
      return `${digits.slice(0, 2)}/${digits.slice(2)}`;
    }
    return digits;
  };

  const handlePayNow = () => {
    setError("");
    const rawDigits = cardNumber.replace(/\D/g, "");
    if (rawDigits.length < 13 || rawDigits.length > 16) {
      setError("Please enter a valid 13 to 16-digit demo card number.");
      return;
    }
    if (!cardholderName.trim()) {
      setError("Please enter the cardholder name.");
      return;
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
      setError("Please enter a valid expiry date in MM/YY format.");
      return;
    }
    if (cvv.replace(/\D/g, "").length < 3) {
      setError("Please enter a valid 3 or 4-digit CVV.");
      return;
    }

    // Clear sensitive inputs immediately; never store or transmit card number or CVV
    setCardNumber("");
    setCvv("");
    clearCart();

    const txnRef = `DEMO-TXN-${Date.now().toString().slice(-8)}`;
    setDemoSuccess({ txnRef, status: "DEMO_PAID" });
  };

  if (demoSuccess) {
    return (
      <View style={styles.container}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <SafeAreaView edges={["top"]} style={styles.headerSafe}>
            <View style={styles.headerRow}>
              <View style={{ width: 38 }} />
              <Text style={styles.headerTitle}>Demo Payment Successful</Text>
              <View style={{ width: 38 }} />
            </View>
          </SafeAreaView>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { flexGrow: 1, justifyContent: "center" },
          ]}
        >
          <View style={styles.successCard}>
            <Text style={styles.successEmoji}>✅</Text>
            <View style={styles.demoBadge}>
              <Text style={styles.demoBadgeText}>DEMO / SIMULATED TRANSACTION</Text>
            </View>
            <Text style={styles.successTitle}>Demo Payment Successful</Text>
            <Text style={styles.successSub}>
              This is a simulated demo transaction. No real money was charged.
            </Text>

            <View style={styles.receiptBox}>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptLabel}>Status</Text>
                <Text style={styles.receiptStatus}>{demoSuccess.status}</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptLabel}>Demo Reference</Text>
                <Text style={styles.receiptValue}>{demoSuccess.txnRef}</Text>
              </View>
              <View style={styles.receiptRow}>
                <Text style={styles.receiptLabel}>Amount</Text>
                <Text style={styles.receiptValue}>
                  ₹{Number(totalAmount || 0).toFixed(2)}
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={[styles.payBtn, { width: "100%" }]}
              onPress={() => router.replace("/orders")}
              activeOpacity={0.88}
            >
              <Text style={styles.payBtnText}>View My Orders</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <SafeAreaView edges={["top"]} style={styles.headerSafe}>
          <View style={styles.headerRow}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/checkout"))}
              activeOpacity={0.7}
            >
              <Text style={styles.backArrow}>‹</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Demo Card Payment</Text>
            <View style={{ width: 38 }} />
          </View>
        </SafeAreaView>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.demoNotice}>
            <Text style={styles.demoNoticeText}>
              DEMO / SIMULATED MODE ONLY — Do not enter real card details.
            </Text>
          </View>

          <View style={styles.amountBanner}>
            <Text style={styles.amountLabel}>Payable Amount</Text>
            <Text style={styles.amountValue}>₹{Number(totalAmount || 0).toFixed(2)}</Text>
          </View>

          <View style={styles.cardForm}>
            <Text style={styles.sectionTitle}>Enter Demo Card Details</Text>
            <Text style={styles.sectionSub}>
              Simulated Visa, MasterCard, or RuPay entry
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Demo Card Number</Text>
              <TextInput
                style={styles.input}
                value={cardNumber}
                onChangeText={(t) => setCardNumber(formatCardNumber(t))}
                placeholder="1234 5678 9012 3456"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                maxLength={19}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Cardholder Name (Demo)</Text>
              <TextInput
                style={styles.input}
                value={cardholderName}
                onChangeText={setCardholderName}
                placeholder="Name as printed on card"
                placeholderTextColor="#94A3B8"
                autoCapitalize="words"
              />
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.label}>Expiry Date (MM/YY)</Text>
                <TextInput
                  style={styles.input}
                  value={expiry}
                  onChangeText={(t) => setExpiry(formatExpiry(t))}
                  placeholder="MM/YY"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  maxLength={5}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.label}>Demo CVV</Text>
                <TextInput
                  style={styles.input}
                  value={cvv}
                  onChangeText={(t) => setCvv(t.replace(/\D/g, "").slice(0, 4))}
                  placeholder="•••"
                  placeholderTextColor="#94A3B8"
                  keyboardType="numeric"
                  secureTextEntry
                  maxLength={4}
                />
              </View>
            </View>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <TouchableOpacity style={styles.payBtn} onPress={handlePayNow} activeOpacity={0.88}>
              <Text style={styles.payBtnText}>
                Pay Now (Demo) • ₹{Number(totalAmount || 0).toFixed(2)}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F8FAFC" },
  header: {
    backgroundColor: Theme.primary || "#3B0764",
    paddingBottom: 14,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerSafe: { paddingHorizontal: 16, paddingTop: 6 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: { color: "#FFFFFF", fontSize: 24, fontWeight: "700", marginTop: -2 },
  headerTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "800" },
  scrollContent: { padding: 16, paddingBottom: 40 },
  demoNotice: {
    backgroundColor: "#FEF3C7",
    borderColor: "#F59E0B",
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  demoNoticeText: { fontSize: 12, fontWeight: "700", color: "#92400E", textAlign: "center" },
  amountBanner: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  amountLabel: { fontSize: 13, color: "#64748B", fontWeight: "600" },
  amountValue: { fontSize: 18, color: "#0F172A", fontWeight: "900" },
  cardForm: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#0F172A" },
  sectionSub: { fontSize: 12, color: "#64748B", marginTop: 2, marginBottom: 14 },
  fieldGroup: { marginBottom: 12 },
  label: { fontSize: 12.5, fontWeight: "700", color: "#334155", marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: "#0F172A",
    backgroundColor: "#F8FAFC",
  },
  rowTwo: { flexDirection: "row", gap: 12 },
  errorText: { color: "#DC2626", fontSize: 12.5, fontWeight: "600", marginBottom: 10 },
  payBtn: {
    marginTop: 6,
    backgroundColor: "#059669",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
  },
  payBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "800" },
  successCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  successEmoji: { fontSize: 42, marginBottom: 8 },
  demoBadge: {
    backgroundColor: "#FEF3C7",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 10,
  },
  demoBadgeText: { fontSize: 11, fontWeight: "800", color: "#92400E" },
  successTitle: { fontSize: 19, fontWeight: "800", color: "#0F172A", marginBottom: 6 },
  successSub: { fontSize: 13, color: "#64748B", textAlign: "center", marginBottom: 16 },
  receiptBox: {
    width: "100%",
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 14,
    gap: 10,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  receiptRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  receiptLabel: { fontSize: 12.5, color: "#64748B", fontWeight: "600" },
  receiptValue: { fontSize: 13, color: "#0F172A", fontWeight: "800" },
  receiptStatus: { fontSize: 12.5, color: "#D97706", fontWeight: "800" },
});
