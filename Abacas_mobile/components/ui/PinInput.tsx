import { View, TextInput } from "react-native";

interface PinInputProps {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}

export function PinInput({ value, onChange, autoFocus }: PinInputProps) {
  return (
    <View className="relative h-14">
      <View className="flex-row justify-center gap-3">
        {[0, 1, 2, 3].map((i) => (
          <View
            key={i}
            className="h-14 w-14 rounded-2xl bg-white border-2 border-slate-200 items-center justify-center"
          >
            {value[i] ? (
              <View className="h-3 w-3 rounded-full bg-primary-600" />
            ) : null}
          </View>
        ))}
      </View>
      <TextInput
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, "").slice(0, 4))}
        keyboardType="number-pad"
        maxLength={4}
        autoFocus={autoFocus}
        className="absolute inset-0 opacity-0"
        caretHidden
      />
    </View>
  );
}
