import { View, Text, Pressable } from "react-native";
import { useRouter, type Href } from "expo-router";
import { useAppStore } from "@/store/useAppStore";

export default function NotFoundScreen() {
  const router = useRouter();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);

  const homeHref: Href = isAuthenticated ? "/(app)/(tabs)" : "/invite";

  return (
    <View className="flex-1 bg-surface items-center justify-center px-6">
      <Text className="text-2xl font-bold text-slate-900">Page Not Found</Text>
      <Text className="text-sm text-slate-500 mt-2 text-center">
        The page you're looking for doesn't exist.
      </Text>
      <Pressable
        onPress={() => router.replace(homeHref)}
        className="mt-6 bg-primary-600 rounded-2xl px-6 py-3"
      >
        <Text className="text-white font-semibold">Go Home</Text>
      </Pressable>
    </View>
  );
}
