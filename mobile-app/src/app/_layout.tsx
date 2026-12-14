import React, { useEffect } from "react";
import { View, Text, ScrollView } from "react-native";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CartProvider } from "../context/CartContext";

// Immediately dismiss any native splash screen so the app displays instantly
SplashScreen.hideAsync().catch(() => {});

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, padding: 24, justifyContent: "center", backgroundColor: "#fff" }}>
          <Text style={{ fontSize: 18, fontWeight: "800", color: "#b91c1c", marginBottom: 8 }}>
            App Startup Error
          </Text>
          <ScrollView style={{ maxHeight: 300 }}>
            <Text style={{ fontSize: 13, color: "#0f172a" }}>
              {this.state.error.message}
            </Text>
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RootLayout() {
  useEffect(() => {
    // Unconditionally dismiss splash screen as soon as RootLayout mounts
    SplashScreen.hideAsync().catch(() => {});
    console.log("🚀 [SuperMart Mobile] RootLayout mounted & connected to Metro successfully!");
  }, []);

  return (
    <SafeAreaProvider>
      <AppErrorBoundary>
        <CartProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="catalog" />
            <Stack.Screen name="scanner" />
            <Stack.Screen name="product-details" />
            <Stack.Screen name="cart" />
            <Stack.Screen name="checkout" />
            <Stack.Screen name="customer-details" />
            <Stack.Screen name="payment" />
            <Stack.Screen name="card-payment" />
            <Stack.Screen name="payment-success" />
            <Stack.Screen name="order-tracking" />
            <Stack.Screen name="orders" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="receipt" />
            <Stack.Screen name="delivery-login" />
            <Stack.Screen name="delivery-dashboard" />
          </Stack>
        </CartProvider>
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}
