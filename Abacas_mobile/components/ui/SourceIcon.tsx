import { View, Text } from "react-native";
import { Camera, Mic, Keyboard } from "lucide-react-native";
import { ExpenseSource } from "@/types";

interface SourceIconProps {
  source: ExpenseSource;
  size?: number;
}

export function SourceIcon({ source, size = 18 }: SourceIconProps) {
  const iconProps = { size, color: "#64748B" };

  switch (source) {
    case "camera":
      return (
        <View className="h-9 w-9 rounded-xl bg-blue-50 items-center justify-center">
          <Camera {...iconProps} color="#3B82F6" />
        </View>
      );
    case "voice":
      return (
        <View className="h-9 w-9 rounded-xl bg-purple-50 items-center justify-center">
          <Mic {...iconProps} color="#8B5CF6" />
        </View>
      );
    case "text":
      return (
        <View className="h-9 w-9 rounded-xl bg-emerald-50 items-center justify-center">
          <Keyboard {...iconProps} color="#10B981" />
        </View>
      );
  }
}

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}

export function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  return (
    <View className="flex-row items-center justify-between mb-3">
      <View>
        <Text className="text-lg font-bold text-slate-900">{title}</Text>
        {subtitle && (
          <Text className="text-sm text-slate-500 mt-0.5">{subtitle}</Text>
        )}
      </View>
      {action}
    </View>
  );
}
