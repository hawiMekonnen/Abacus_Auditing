import { useState } from "react";
import { View, Text, TextInput, Alert } from "react-native";
import * as Haptics from "expo-haptics";
import { Button } from "@/components/ui/Button";
import { CategoryPill } from "@/components/ui/CategoryPill";
import { parseNaturalLanguage } from "@/lib/mockApi";
import { submitTextExpense } from "@/lib/clientApi";
import { EXPENSE_CATEGORIES, useAppStore } from "@/store/useAppStore";
import { ExpenseCategory } from "@/types";

export function ManualEntryMode() {
  const prependExpense = useAppStore((s) => s.prependExpense);
  const [mode, setMode] = useState<"natural" | "structured">("natural");
  const [naturalText, setNaturalText] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Other");
  const [submitting, setSubmitting] = useState(false);

  const handleNaturalSubmit = async () => {
    if (!naturalText.trim()) {
      Alert.alert("Empty entry", "Please describe your expense.");
      return;
    }

    setSubmitting(true);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const expense = await submitTextExpense(naturalText);
      prependExpense(expense);
      setNaturalText("");
      Alert.alert("Submitted!", "Your expense has been logged.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStructuredSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert("Invalid amount", "Please enter a valid amount.");
      return;
    }
    if (!description.trim()) {
      Alert.alert("Missing description", "Please add a description.");
      return;
    }

    setSubmitting(true);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const text = `$${amount} - ${description} (${category})`;
      const expense = await submitTextExpense(text);
      prependExpense(expense);
      setAmount("");
      setDescription("");
      Alert.alert("Submitted!", "Your expense has been logged.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View className="py-2">
      <View className="flex-row bg-slate-100 rounded-xl p-1 mb-4">
        <CategoryPill
          label="Quick Type"
          selected={mode === "natural"}
          onPress={() => setMode("natural")}
        />
        <CategoryPill
          label="Structured"
          selected={mode === "structured"}
          onPress={() => setMode("structured")}
        />
      </View>

      {mode === "natural" ? (
        <View>
          <Text className="text-sm text-slate-500 mb-2">
            e.g. "Spent $45 on gas at Shell yesterday"
          </Text>
          <TextInput
            value={naturalText}
            onChangeText={setNaturalText}
            placeholder="Describe your expense..."
            multiline
            numberOfLines={3}
            className="bg-slate-50 rounded-2xl px-4 py-3 text-base text-slate-900 border border-slate-200 min-h-[100px]"
            textAlignVertical="top"
          />
          <View className="mt-4">
            <Button
              title="Log Expense"
              onPress={handleNaturalSubmit}
              loading={submitting}
            />
          </View>
        </View>
      ) : (
        <View>
          <View className="mb-3">
            <Text className="text-sm font-medium text-slate-600 mb-1.5">Amount</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              placeholder="0.00"
              className="bg-slate-50 rounded-xl px-4 py-3 text-base text-slate-900 border border-slate-200"
            />
          </View>

          <View className="mb-3">
            <Text className="text-sm font-medium text-slate-600 mb-1.5">
              Description
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="What was this expense for?"
              className="bg-slate-50 rounded-xl px-4 py-3 text-base text-slate-900 border border-slate-200"
            />
          </View>

          <View className="mb-4">
            <Text className="text-sm font-medium text-slate-600 mb-2">Category</Text>
            <View className="flex-row flex-wrap">
              {EXPENSE_CATEGORIES.map((cat) => (
                <CategoryPill
                  key={cat}
                  label={cat}
                  selected={category === cat}
                  onPress={() => setCategory(cat)}
                />
              ))}
            </View>
          </View>

          <Button
            title="Log Expense"
            onPress={handleStructuredSubmit}
            loading={submitting}
          />
        </View>
      )}
    </View>
  );
}
