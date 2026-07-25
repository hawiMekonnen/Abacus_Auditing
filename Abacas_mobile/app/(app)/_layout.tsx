import { useEffect, useState } from "react";
import { Redirect, Stack } from "expo-router";
import { View, ActivityIndicator, StyleSheet } from "react-native";
import { useAppStore } from "@/store/useAppStore";

function useHydrated() {
  const [hydrated, setHydrated] = useState(() =>
    useAppStore.persist.hasHydrated()
  );

  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setHydrated(true));
    const timeout = setTimeout(() => setHydrated(true), 1500);
    return () => {
      unsub();
      clearTimeout(timeout);
    };
  }, []);

  return hydrated;
}

export default function AppLayout() {
  const hydrated = useHydrated();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isUnlocked = useAppStore((s) => s.isUnlocked);
  const pin = useAppStore((s) => s.pin);
  const refreshExpenses = useAppStore((s) => s.refreshExpenses);
  const refreshProfile = useAppStore((s) => s.refreshProfile);

  useEffect(() => {
    if (hydrated && isAuthenticated && isUnlocked) {
      refreshExpenses().catch(() => {});
      refreshProfile().catch(() => {});
    }
  }, [hydrated, isAuthenticated, isUnlocked]);

  if (!hydrated) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/invite" />;
  }

  if (pin && !isUnlocked) {
    return <Redirect href="/unlock" />;
  }

  return <Stack screenOptions={{ headerShown: false }} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F8FAFC",
  },
});
