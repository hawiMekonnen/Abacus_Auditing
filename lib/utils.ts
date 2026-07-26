import { StyleSheet } from "react-native";
import { ExpenseStatus } from "@/types";

export const cardShadow = StyleSheet.create({
  card: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
}).card;

export function getStatusConfig(status: ExpenseStatus) {
  switch (status) {
    case "pending":
      return {
        label: "Pending",
        bg: "bg-warning-50",
        text: "text-warning-600",
        dot: "bg-warning-500",
      };
    case "approved":
      return {
        label: "Approved",
        bg: "bg-success-50",
        text: "text-success-600",
        dot: "bg-success-500",
      };
    case "flagged":
      return {
        label: "Action Required",
        bg: "bg-danger-50",
        text: "text-danger-600",
        dot: "bg-danger-500",
      };
  }
}

export function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}
