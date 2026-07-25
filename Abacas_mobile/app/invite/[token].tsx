import { useEffect, useState } from "react";
import { ActivityIndicator, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { parseInviteToken } from "@/lib/inviteUtils";
import { loginWithInviteLink } from "@/lib/loginWithInvite";
import { useAppStore } from "@/store/useAppStore";

/** Deep-link route: /invite/<token> — signs in with no further input. */
export default function InviteTokenScreen() {
  const params = useLocalSearchParams<{ token: string | string[] }>();
  const rawParam = Array.isArray(params.token) ? params.token[0] : params.token;
  const router = useRouter();
  const setClient = useAppStore((s) => s.setClient);
  const setAuthToken = useAppStore((s) => s.setAuthToken);
  const setAuthenticated = useAppStore((s) => s.setAuthenticated);
  const setUnlocked = useAppStore((s) => s.setUnlocked);
  const setInviteToken = useAppStore((s) => s.setInviteToken);
  const refreshExpenses = useAppStore((s) => s.refreshExpenses);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!rawParam) {
      router.replace("/invite");
      return;
    }

    const inviteToken = parseInviteToken(rawParam) || rawParam;

    (async () => {
      try {
        const result = await loginWithInviteLink(inviteToken);
        setAuthToken(result.jwt);
        setClient(result.client);
        setInviteToken(result.inviteToken);
        setAuthenticated(true);
        setUnlocked(true);
        refreshExpenses().catch(() => {});
        router.replace("/(app)/(tabs)");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Login failed");
        setTimeout(() => router.replace(`/invite?token=${inviteToken}`), 2000);
      }
    })();
  }, [rawParam]);

  return (
    <SafeAreaView className="flex-1 bg-surface items-center justify-center px-8">
      {!error ? <ActivityIndicator size="large" color="#2563EB" /> : null}
      <Text className="text-lg font-bold text-slate-900 mt-6 text-center">
        {error ? "Couldn't sign you in" : "Signing you in..."}
      </Text>
      {error ? (
        <Text className="text-sm text-rose-600 mt-2 text-center">{error}</Text>
      ) : null}
    </SafeAreaView>
  );
}
