import { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  ActivityIndicator,
  Pressable,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Link2, LogIn, ClipboardPaste } from "lucide-react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as Linking from "expo-linking";
import * as Clipboard from "expo-clipboard";
import { parseInviteToken } from "@/lib/inviteUtils";
import { Button } from "@/components/ui/Button";
import { loginWithInviteLink } from "@/lib/loginWithInvite";
import { ApiError } from "@/lib/api";
import { useAppStore } from "@/store/useAppStore";

export default function InviteLoginScreen() {
  const router = useRouter();
  const { token: queryToken } = useLocalSearchParams<{ token?: string }>();
  const setClient = useAppStore((s) => s.setClient);
  const setAuthToken = useAppStore((s) => s.setAuthToken);
  const setAuthenticated = useAppStore((s) => s.setAuthenticated);
  const setUnlocked = useAppStore((s) => s.setUnlocked);
  const setInviteToken = useAppStore((s) => s.setInviteToken);
  const refreshExpenses = useAppStore((s) => s.refreshExpenses);

  const [linkInput, setLinkInput] = useState("");
  const [loading, setLoading] = useState(false);
  const autoLoginAttempted = useRef(false);

  const performLogin = useCallback(
    async (link: string) => {
      setLoading(true);
      try {
        const result = await loginWithInviteLink(link);
        setAuthToken(result.jwt);
        setClient(result.client);
        setInviteToken(result.inviteToken);
        setAuthenticated(true);
        setUnlocked(true);
        refreshExpenses().catch(() => {});
        router.replace("/(app)/(tabs)");
      } catch (err) {
        const msg =
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Could not verify invite link.";
        Alert.alert("Login Failed", msg);
      } finally {
        setLoading(false);
      }
    },
    [
      router,
      setAuthToken,
      setClient,
      setInviteToken,
      setAuthenticated,
      setUnlocked,
      refreshExpenses,
    ]
  );

  // Deep link opened the app directly — sign in without any input.
  useEffect(() => {
    if (!queryToken || autoLoginAttempted.current) return;
    const parsed = parseInviteToken(String(queryToken)) || String(queryToken);
    setLinkInput(`accountingapp://invite?token=${parsed}`);
    autoLoginAttempted.current = true;
    performLogin(parsed);
  }, [queryToken, performLogin]);

  useEffect(() => {
    const handleUrl = (url: string | null) => {
      if (!url) return;
      const parsed = parseInviteToken(url);
      if (!parsed || autoLoginAttempted.current) return;
      setLinkInput(url);
      autoLoginAttempted.current = true;
      performLogin(parsed);
    };
    Linking.getInitialURL().then(handleUrl);
    const sub = Linking.addEventListener("url", (e) => handleUrl(e.url));
    return () => sub.remove();
  }, [performLogin]);

  const handlePaste = async () => {
    const text = await Clipboard.getStringAsync();
    if (text?.trim()) setLinkInput(text.trim());
  };

  const handleSignIn = () => {
    if (!linkInput.trim()) {
      Alert.alert(
        "Invite link required",
        "Paste the invite link your accountant sent you."
      );
      return;
    }
    performLogin(linkInput);
  };

  if (loading) {
    return (
      <SafeAreaView className="flex-1 bg-surface items-center justify-center px-8">
        <ActivityIndicator size="large" color="#2563EB" />
        <Text className="text-lg font-bold text-slate-900 mt-6">
          Signing you in...
        </Text>
        <Text className="text-sm text-slate-500 mt-2 text-center">
          Checking your invite link with your accountant
        </Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-surface">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          className="flex-1"
          contentContainerClassName="px-6 py-8"
          keyboardShouldPersistTaps="handled"
        >
          <Text className="text-2xl font-bold text-slate-900">Client Login</Text>
          <Text className="text-sm text-slate-500 mt-2 mb-6">
            Paste the invite link your accountant sent you to sign in.
          </Text>

          <View className="bg-white rounded-2xl p-4 border border-slate-200 mb-6">
            <View className="flex-row items-center justify-between mb-2">
              <View className="flex-row items-center">
                <Link2 size={16} color="#2563EB" />
                <Text className="text-sm font-semibold text-slate-700 ml-2">
                  Invite Link
                </Text>
              </View>
              <Pressable
                onPress={handlePaste}
                hitSlop={8}
                className="flex-row items-center"
              >
                <ClipboardPaste size={14} color="#2563EB" />
                <Text className="text-xs font-semibold text-primary-600 ml-1">
                  Paste
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={linkInput}
              onChangeText={setLinkInput}
              placeholder="accountingapp://invite?token=..."
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              className="text-sm font-mono bg-slate-50 rounded-xl p-3 border border-slate-100 text-slate-800 min-h-[80px]"
            />
          </View>

          <Button
            title="Sign In with Invite Link"
            onPress={handleSignIn}
            icon={<LogIn size={18} color="#fff" />}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
