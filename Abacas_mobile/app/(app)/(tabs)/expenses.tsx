import { useState, useMemo } from "react";
import { View, Text, ScrollView, RefreshControl } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ExpenseCard } from "@/components/ExpenseCard";
import { ExpenseDetailModal } from "@/components/ExpenseDetailModal";
import { TabFilter } from "@/components/ui/CategoryPill";
import { useAppStore } from "@/store/useAppStore";
import { Expense, ExpenseStatus } from "@/types";

const TABS = ["All", "Pending Review", "Approved", "Flagged"];

const tabToStatus: Record<string, ExpenseStatus | null> = {
  All: null,
  "Pending Review": "pending",
  Approved: "approved",
  Flagged: "flagged",
};

export default function ExpensesScreen() {
  const expenses = useAppStore((s) => s.expenses);
  const refreshExpenses = useAppStore((s) => s.refreshExpenses);
  const [activeTab, setActiveTab] = useState("All");
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filtered = useMemo(() => {
    const status = tabToStatus[activeTab];
    if (!status) return expenses;
    return expenses.filter((e) => e.status === status);
  }, [expenses, activeTab]);

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <View className="px-5 pt-4 pb-2">
        <Text className="text-2xl font-bold text-slate-900">Expenses</Text>
        <Text className="text-sm text-slate-500 mt-1">
          Track and review your submissions
        </Text>
      </View>

      <ScrollView
        className="flex-1 px-5"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              try {
                await refreshExpenses();
              } finally {
                setRefreshing(false);
              }
            }}
          />
        }
      >
        <TabFilter tabs={TABS} activeTab={activeTab} onTabChange={setActiveTab} />

        {filtered.length > 0 ? (
          filtered.map((expense) => (
            <ExpenseCard
              key={expense.id}
              expense={expense}
              onPress={() => setSelectedExpense(expense)}
            />
          ))
        ) : (
          <View className="bg-white rounded-2xl p-8 items-center border border-slate-100">
            <Text className="text-slate-400 text-center">
              No expenses in this category
            </Text>
          </View>
        )}

        <View className="h-8" />
      </ScrollView>

      <ExpenseDetailModal
        expense={selectedExpense}
        visible={!!selectedExpense}
        onClose={() => setSelectedExpense(null)}
      />
    </SafeAreaView>
  );
}
