import { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Camera, Mic, PenLine, UserCircle } from "lucide-react-native";
import { ExpenseCard } from "@/components/ExpenseCard";
import { CameraCaptureMode } from "@/components/capture/CameraCaptureMode";
import { VoiceCaptureMode } from "@/components/capture/VoiceCaptureMode";
import { ManualEntryMode } from "@/components/capture/ManualEntryMode";
import { SectionHeader } from "@/components/ui/SourceIcon";
import { formatCurrency, useAppStore } from "@/store/useAppStore";
import { getGreeting, cardShadow } from "@/lib/utils";
import { cn } from "@/lib/cn";

type CaptureMode = "camera" | "voice" | "manual";

const MODES: { id: CaptureMode; label: string; icon: typeof Camera; color: string; bg: string }[] = [
  { id: "camera", label: "Receipt", icon: Camera, color: "#2563EB", bg: "bg-blue-50" },
  { id: "voice", label: "Voice", icon: Mic, color: "#8B5CF6", bg: "bg-purple-50" },
  { id: "manual", label: "Type", icon: PenLine, color: "#10B981", bg: "bg-emerald-50" },
];

export default function HomeScreen() {
  const client = useAppStore((s) => s.client);
  const expenses = useAppStore((s) => s.expenses);
  const getMonthlyTotal = useAppStore((s) => s.getMonthlyTotal);
  const [activeMode, setActiveMode] = useState<CaptureMode>("camera");
  const [refreshing, setRefreshing] = useState(false);

  const recentExpenses = expenses.slice(0, 3);
  const monthlyTotal = getMonthlyTotal();

  const onRefresh = () => {
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView
        className="flex-1"
        contentContainerClassName="pb-8"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View className="px-5 pt-2 pb-4">
          <Text className="text-sm text-slate-500">{getGreeting()},</Text>
          <Text className="text-2xl font-bold text-slate-900 mt-0.5">
            {client?.name?.split(" ")[0] || "Client"}
          </Text>

          <View className="flex-row items-center justify-between mt-4">
            <View className="bg-white rounded-2xl px-4 py-3 flex-1 mr-3 border border-slate-100">
              <Text className="text-xs text-slate-400 uppercase tracking-wide">
                This Month
              </Text>
              <Text className="text-xl font-bold text-slate-900 mt-0.5">
                {formatCurrency(monthlyTotal)}
              </Text>
            </View>

            <View className="bg-primary-50 rounded-2xl px-4 py-3 flex-row items-center border border-primary-100">
              <UserCircle size={18} color="#2563EB" />
              <View className="ml-2">
                <Text className="text-[10px] text-primary-600 uppercase font-medium">
                  Assigned CPA
                </Text>
                <Text className="text-sm font-bold text-primary-700">
                  {client?.accountant.name || "—"}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Hero Capture Card */}
        <View className="mx-5 bg-white rounded-2xl p-5 border border-slate-100" style={cardShadow}>
          <Text className="text-lg font-bold text-slate-900 mb-1">
            Log an Expense
          </Text>
          <Text className="text-sm text-slate-500 mb-4">
            Choose how you'd like to capture this expense
          </Text>

          {/* Mode Tabs */}
          <View className="flex-row mb-4 gap-2">
            {MODES.map((mode) => {
              const Icon = mode.icon;
              const isActive = activeMode === mode.id;
              return (
                <Pressable
                  key={mode.id}
                  onPress={() => setActiveMode(mode.id)}
                  className={cn(
                    "flex-1 items-center py-3 rounded-xl",
                    isActive ? mode.bg : "bg-slate-50"
                  )}
                >
                  <Icon
                    size={22}
                    color={isActive ? mode.color : "#94A3B8"}
                  />
                  <Text
                    className={cn(
                      "text-xs font-semibold mt-1.5",
                      isActive ? "text-slate-800" : "text-slate-400"
                    )}
                  >
                    {mode.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {activeMode === "camera" && <CameraCaptureMode />}
          {activeMode === "voice" && <VoiceCaptureMode />}
          {activeMode === "manual" && <ManualEntryMode />}
        </View>

        {/* Recent Submissions */}
        <View className="px-5 mt-6">
          <SectionHeader
            title="Recent Submissions"
            subtitle="Your latest expense uploads"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {recentExpenses.length > 0 ? (
              recentExpenses.map((expense) => (
                <ExpenseCard key={expense.id} expense={expense} compact />
              ))
            ) : (
              <View className="bg-white rounded-2xl p-6 items-center w-full border border-slate-100">
                <Text className="text-slate-400">No expenses yet</Text>
              </View>
            )}
          </ScrollView>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
