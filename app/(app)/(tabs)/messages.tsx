import { View, Text, ScrollView, Pressable } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Bell, MessageSquare, User } from "lucide-react-native";
import { useAppStore } from "@/store/useAppStore";
import { cn } from "@/lib/cn";
import { Message } from "@/types";

function MessageBubble({ message }: { message: Message }) {
  const markMessageRead = useAppStore((s) => s.markMessageRead);
  const client = useAppStore((s) => s.client);

  const isSystem = message.type === "system";
  const isClient = message.type === "client";
  const isAccountant = message.type === "comment";

  const handlePress = () => {
    if (!message.read) markMessageRead(message.id);
  };

  const time = new Date(message.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  if (isSystem) {
    return (
      <Pressable onPress={handlePress} className="mb-4">
        <View className="bg-primary-50 rounded-2xl p-4 flex-row items-start border border-primary-100">
          <View className="h-10 w-10 rounded-full bg-primary-100 items-center justify-center">
            <Bell size={18} color="#2563EB" />
          </View>
          <View className="flex-1 ml-3">
            <Text className="text-xs font-semibold text-primary-600 uppercase mb-1">
              System Alert
            </Text>
            <Text className="text-sm text-slate-800">{message.content}</Text>
            <Text className="text-xs text-slate-400 mt-2">{time}</Text>
          </View>
          {!message.read && (
            <View className="h-2.5 w-2.5 rounded-full bg-primary-500" />
          )}
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable onPress={handlePress} className="mb-4">
      <View
        className={cn(
          "rounded-2xl p-4",
          isClient ? "bg-white ml-8 border border-slate-100" : "bg-slate-100 mr-8"
        )}
      >
        <View className="flex-row items-center mb-2">
          {isAccountant ? (
            <View className="h-7 w-7 rounded-full bg-primary-100 items-center justify-center mr-2">
              <User size={14} color="#2563EB" />
            </View>
          ) : (
            <View className="h-7 w-7 rounded-full bg-emerald-100 items-center justify-center mr-2">
              <MessageSquare size={14} color="#10B981" />
            </View>
          )}
          <Text className="text-xs font-semibold text-slate-600">
            {message.sender || client?.accountant.name}
          </Text>
          {!message.read && (
            <View className="h-2 w-2 rounded-full bg-primary-500 ml-2" />
          )}
        </View>
        <Text className="text-sm text-slate-800 leading-5">{message.content}</Text>
        <Text className="text-xs text-slate-400 mt-2">{time}</Text>
      </View>
    </Pressable>
  );
}

export default function MessagesScreen() {
  const messages = useAppStore((s) => s.messages);
  const client = useAppStore((s) => s.client);
  const sorted = [...messages].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-bold text-slate-900">Messages</Text>
        <Text className="text-sm text-slate-500 mt-1">
          Chat with {client?.accountant.name || "your accountant"}
        </Text>
      </View>

      <ScrollView className="flex-1 px-5 pt-3" contentContainerClassName="pb-8">
        {sorted.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
