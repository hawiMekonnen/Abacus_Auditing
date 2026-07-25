import type { ReactNode } from "react";
import { View, Text, Pressable, ActivityIndicator } from "react-native";
import { cn } from "@/lib/cn";

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "danger";
  disabled?: boolean;
  loading?: boolean;
  className?: string;
  icon?: ReactNode;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  className,
  icon,
}: ButtonProps) {
  const variants = {
    primary: "bg-primary-600 active:bg-primary-700",
    secondary: "bg-slate-100 active:bg-slate-200",
    outline: "bg-white border border-slate-200 active:bg-slate-50",
    danger: "bg-danger-500 active:bg-danger-600",
  };

  const textVariants = {
    primary: "text-white",
    secondary: "text-slate-700",
    outline: "text-slate-700",
    danger: "text-white",
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      className={cn(
        "flex-row items-center justify-center rounded-2xl px-5 py-4",
        variants[variant],
        (disabled || loading) && "opacity-50",
        className
      )}
    >
      {loading ? (
        <ActivityIndicator
          color={variant === "outline" || variant === "secondary" ? "#334155" : "#fff"}
        />
      ) : (
        <>
          {icon}
          <Text
            className={cn(
              "text-base font-semibold",
              textVariants[variant],
              icon ? "ml-2" : ""
            )}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}
