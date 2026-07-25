import { useState, useEffect } from "react";
import { View, Text, Pressable, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as LocalAuthentication from "expo-local-authentication";
import { Fingerprint, Lock } from "lucide-react-native";
import { PinInput } from "@/components/ui/PinInput";
import { useAppStore } from "@/store/useAppStore";

export default function UnlockScreen() {
  const router = useRouter();
  const pin = useAppStore((s) => s.pin);
  const settings = useAppStore((s) => s.settings);
  const setUnlocked = useAppStore((s) => s.setUnlocked);
  const [enteredPin, setEnteredPin] = useState("");

  useEffect(() => {
    if (settings.biometricEnabled) {
      attemptBiometric();
    }
  }, []);

  const attemptBiometric = async () => {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Accounting Client",
    });
    if (result.success) {
      setUnlocked(true);
      router.replace("/");
    }
  };

  const handlePinSubmit = () => {
    if (enteredPin === pin) {
      setUnlocked(true);
      router.replace("/");
    } else {
      Alert.alert("Incorrect PIN", "Please try again.");
      setEnteredPin("");
    }
  };

  useEffect(() => {
    if (enteredPin.length === 4) {
      handlePinSubmit();
    }
  }, [enteredPin]);

  return (
    <SafeAreaView className="flex-1 bg-surface items-center justify-center px-8">
      <View className="h-20 w-20 rounded-full bg-primary-100 items-center justify-center mb-6">
        <Lock size={36} color="#2563EB" />
      </View>

      <Text className="text-2xl font-bold text-slate-900">Welcome Back</Text>
      <Text className="text-sm text-slate-500 mt-2 mb-8">
        Enter your PIN to unlock
      </Text>

      <PinInput value={enteredPin} onChange={setEnteredPin} autoFocus />

      {settings.biometricEnabled && (
        <Pressable
          onPress={attemptBiometric}
          className="flex-row items-center bg-white rounded-2xl px-6 py-4 border border-slate-200"
        >
          <Fingerprint size={24} color="#2563EB" />
          <Text className="text-sm font-semibold text-primary-600 ml-3">
            Use Biometric
          </Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}
