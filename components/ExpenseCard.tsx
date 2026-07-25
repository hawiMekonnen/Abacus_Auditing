import { View, Text, Image, Pressable } from "react-native";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SourceIcon } from "@/components/ui/SourceIcon";
import { formatCurrency, formatDate } from "@/store/useAppStore";
import { cardShadow } from "@/lib/utils";
import { Expense } from "@/types";

interface ExpenseCardProps {
  expense: Expense;
  onPress?: () => void;
  compact?: boolean;
}

export function ExpenseCard({ expense, onPress, compact }: ExpenseCardProps) {
  if (compact) {
    return (
      <Pressable
        onPress={onPress}
        className="bg-white rounded-2xl p-4 mr-3 w-44 border border-slate-100"
        style={cardShadow}
      >
        {expense.imageUri ? (
          <Image
            source={{ uri: expense.imageUri }}
            className="h-20 w-full rounded-xl mb-3"
            resizeMode="cover"
          />
        ) : (
          <View className="h-20 w-full rounded-xl bg-slate-100 mb-3 items-center justify-center">
            <SourceIcon source={expense.source} size={24} />
          </View>
        )}
        <Text className="text-base font-bold text-slate-900">
          {formatCurrency(expense.amount)}
        </Text>
        <Text className="text-xs text-slate-500 mt-1" numberOfLines={1}>
          {expense.merchant || expense.description}
        </Text>
        <View className="mt-2">
          <StatusBadge status={expense.status} size="sm" />
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={onPress}
      className="bg-white rounded-2xl p-4 mb-3 flex-row items-center border border-slate-100 active:bg-slate-50"
      style={cardShadow}
    >
      <SourceIcon source={expense.source} />
      <View className="flex-1 ml-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-base font-bold text-slate-900">
            {formatCurrency(expense.amount)}
          </Text>
          <StatusBadge status={expense.status} size="sm" />
        </View>
        <Text className="text-sm text-slate-600 mt-0.5" numberOfLines={1}>
          {expense.description}
        </Text>
        <View className="flex-row items-center mt-1">
          <Text className="text-xs text-slate-400">{formatDate(expense.date)}</Text>
          <Text className="text-xs text-slate-300 mx-1.5">•</Text>
          <Text className="text-xs text-slate-400">{expense.category}</Text>
        </View>
      </View>
    </Pressable>
  );
}
