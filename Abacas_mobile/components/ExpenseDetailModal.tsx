import { Modal, View, Text, ScrollView, Pressable, Image } from "react-native";
import { X, AlertCircle } from "lucide-react-native";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SourceIcon } from "@/components/ui/SourceIcon";
import { formatCurrency, formatDate } from "@/store/useAppStore";
import { Expense } from "@/types";

interface ExpenseDetailModalProps {
  expense: Expense | null;
  visible: boolean;
  onClose: () => void;
}

export function ExpenseDetailModal({
  expense,
  visible,
  onClose,
}: ExpenseDetailModalProps) {
  if (!expense) return null;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View className="flex-1 bg-surface">
        <View className="flex-row items-center justify-between px-5 pt-14 pb-4 bg-white border-b border-slate-100">
          <Text className="text-xl font-bold text-slate-900">Expense Detail</Text>
          <Pressable
            onPress={onClose}
            className="h-10 w-10 rounded-full bg-slate-100 items-center justify-center"
          >
            <X size={20} color="#64748B" />
          </Pressable>
        </View>

        <ScrollView className="flex-1 px-5 pt-5">
          {expense.imageUri && (
            <Image
              source={{ uri: expense.imageUri }}
              className="h-64 w-full rounded-2xl mb-5"
              resizeMode="cover"
            />
          )}

          {expense.transcript && (
            <View className="bg-purple-50 rounded-2xl p-4 mb-5 border border-purple-100">
              <Text className="text-xs font-medium text-purple-600 uppercase mb-2">
                Voice Transcript
              </Text>
              <Text className="text-base text-slate-800 italic">
                "{expense.transcript}"
              </Text>
            </View>
          )}

          <View className="bg-white rounded-2xl p-5 mb-5 border border-slate-100">
            <View className="flex-row items-center justify-between mb-4">
              <Text className="text-3xl font-bold text-slate-900">
                {formatCurrency(expense.amount)}
              </Text>
              <StatusBadge status={expense.status} />
            </View>

            <View className="flex-row items-center mb-3">
              <SourceIcon source={expense.source} />
              <View className="ml-3">
                <Text className="text-base font-semibold text-slate-800">
                  {expense.description}
                </Text>
                {expense.merchant && (
                  <Text className="text-sm text-slate-500">{expense.merchant}</Text>
                )}
              </View>
            </View>

            <View className="flex-row pt-3 border-t border-slate-100">
              <View className="flex-1">
                <Text className="text-xs text-slate-400 uppercase">Date</Text>
                <Text className="text-sm font-medium text-slate-700 mt-0.5">
                  {formatDate(expense.date)}
                </Text>
              </View>
              <View className="flex-1">
                <Text className="text-xs text-slate-400 uppercase">Category</Text>
                <Text className="text-sm font-medium text-slate-700 mt-0.5">
                  {expense.category}
                </Text>
              </View>
            </View>
          </View>

          {expense.accountantNotes && (
            <View className="bg-danger-50 rounded-2xl p-4 mb-8 border border-danger-500/20">
              <View className="flex-row items-center mb-2">
                <AlertCircle size={18} color="#DC2626" />
                <Text className="text-sm font-bold text-danger-600 ml-2">
                  Accountant Notes
                </Text>
              </View>
              <Text className="text-sm text-slate-700">{expense.accountantNotes}</Text>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}
