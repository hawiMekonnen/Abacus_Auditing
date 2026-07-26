import { View, Text } from "react-native";
import { cn } from "@/lib/cn";
import { getStatusConfig } from "@/lib/utils";
import { ExpenseStatus } from "@/types";

interface StatusBadgeProps {
  status: ExpenseStatus;
  size?: "sm" | "md";
}

export function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const config = getStatusConfig(status);

  return (
    <View
      className={cn(
        "flex-row items-center rounded-full",
        config.bg,
        size === "sm" ? "px-2 py-0.5" : "px-3 py-1"
      )}
    >
      <View className={cn("rounded-full mr-1.5", config.dot, size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2")} />
      <Text
        className={cn(
          "font-medium",
          config.text,
          size === "sm" ? "text-xs" : "text-sm"
        )}
      >
        {config.label}
      </Text>
    </View>
  );
}
