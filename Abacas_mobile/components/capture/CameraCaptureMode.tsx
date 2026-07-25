import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Image,
  Pressable,
  ScrollView,
  Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Camera, ImageIcon, X } from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { CategoryPill } from "@/components/ui/CategoryPill";
import { EXPENSE_CATEGORIES, useAppStore } from "@/store/useAppStore";
import { submitPhotoExpense } from "@/lib/clientApi";
import { ExpenseCategory } from "@/types";

export function CameraCaptureMode() {
  const prependExpense = useAppStore((s) => s.prependExpense);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [category, setCategory] = useState<ExpenseCategory>("Supplies");
  const [merchant, setMerchant] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Permission needed", "Camera access is required to capture receipts.");
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
    });

    if (!result.canceled && result.assets[0]) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      setImageUri(result.assets[0].uri);
      setAmount("54.00");
      setMerchant("Staples");
    }
  };

  const pickFromLibrary = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
    });

    if (!result.canceled && result.assets[0]) {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setImageUri(result.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0) {
      Alert.alert("Invalid amount", "Please enter a valid expense amount.");
      return;
    }

    setSubmitting(true);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const expense = await submitPhotoExpense(
        imageUri!,
        parseFloat(amount),
        category,
        merchant ? `Purchase at ${merchant}` : "Receipt capture"
      );
      prependExpense(expense);
      setImageUri(null);
      setAmount("");
      setMerchant("");
      Alert.alert("Submitted!", "Your receipt has been sent for review.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setImageUri(null);
    setAmount("");
    setMerchant("");
  };

  if (!imageUri) {
    return (
      <View className="items-center py-6">
        <Pressable
          onPress={takePhoto}
          className="h-28 w-28 rounded-full bg-primary-50 items-center justify-center border-2 border-dashed border-primary-300 active:bg-primary-100"
        >
          <Camera size={40} color="#2563EB" />
        </Pressable>
        <Text className="text-base font-semibold text-slate-800 mt-4">
          Snap a Receipt
        </Text>
        <Text className="text-sm text-slate-500 mt-1 text-center px-8">
          Take a photo or upload from your gallery
        </Text>
        <Pressable onPress={pickFromLibrary} className="flex-row items-center mt-4">
          <ImageIcon size={16} color="#64748B" />
          <Text className="text-sm text-slate-500 ml-1.5">Choose from library</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <ScrollView showsVerticalScrollIndicator={false}>
      <View className="relative mb-4">
        <Image
          source={{ uri: imageUri }}
          className="h-48 w-full rounded-2xl"
          resizeMode="cover"
        />
        <Pressable
          onPress={reset}
          className="absolute top-2 right-2 h-8 w-8 rounded-full bg-black/50 items-center justify-center"
        >
          <X size={16} color="#fff" />
        </Pressable>
      </View>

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
        <Text className="text-sm font-medium text-slate-600 mb-1.5">Date</Text>
        <TextInput
          value={date}
          onChangeText={setDate}
          placeholder="YYYY-MM-DD"
          className="bg-slate-50 rounded-xl px-4 py-3 text-base text-slate-900 border border-slate-200"
        />
      </View>

      <View className="mb-3">
        <Text className="text-sm font-medium text-slate-600 mb-1.5">Merchant</Text>
        <TextInput
          value={merchant}
          onChangeText={setMerchant}
          placeholder="Store or vendor name"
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

      <Button title="Submit Receipt" onPress={handleSubmit} loading={submitting} />
    </ScrollView>
  );
}
