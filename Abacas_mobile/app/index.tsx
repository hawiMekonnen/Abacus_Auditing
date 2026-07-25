import { Redirect } from "expo-router";
import { useAppStore } from "@/store/useAppStore";

export default function Index() {
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const isUnlocked = useAppStore((s) => s.isUnlocked);
  const pin = useAppStore((s) => s.pin);

  if (!isAuthenticated) {
    return <Redirect href="/invite" />;
  }

  if (pin && !isUnlocked) {
    return <Redirect href="/unlock" />;
  }

  return <Redirect href="/(app)/(tabs)" />;
}
