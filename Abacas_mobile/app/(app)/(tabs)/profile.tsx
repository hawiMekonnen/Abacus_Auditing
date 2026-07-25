import { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  Switch,
  Pressable,
  Alert,
  Linking,
  Image,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as LocalAuthentication from "expo-local-authentication";
import * as ImagePicker from "expo-image-picker";
import { Camera } from "expo-camera";
import {
  Building2,
  Mail,
  Phone,
  Shield,
  Bell,
  Camera as CameraIcon,
  LogOut,
  User,
  Save,
  Server,
} from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { saveClientProfile, uploadClientProfilePicture } from "@/lib/clientApi";
import { useAppStore } from "@/store/useAppStore";
import { useRouter } from "expo-router";
import { useServerBoot } from "@/components/ServerBootGate";

export default function ProfileScreen() {
  const router = useRouter();
  const client = useAppStore((s) => s.client);
  const setClient = useAppStore((s) => s.setClient);
  const settings = useAppStore((s) => s.settings);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const logout = useAppStore((s) => s.logout);
  const refreshProfile = useAppStore((s) => s.refreshProfile);
  const { resetServerConfig } = useServerBoot();

  const [name, setName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string>("Unknown");
  const [storageStatus, setStorageStatus] = useState<string>("Unknown");
  const [biometricAvailable, setBiometricAvailable] = useState(false);

  useEffect(() => {
    checkPermissions();
    refreshProfile().catch(() => {});
  }, []);

  useEffect(() => {
    if (client) {
      setName(client.name);
      setBusinessName(client.businessName);
      setEmail(client.email);
      setPhone(client.phone || "");
    }
  }, [client]);

  const checkPermissions = async () => {
    const cam = await Camera.getCameraPermissionsAsync();
    setCameraStatus(cam.granted ? "Granted" : "Not granted");

    const lib = await ImagePicker.getMediaLibraryPermissionsAsync();
    setStorageStatus(lib.granted ? "Granted" : "Not granted");

    const compatible = await LocalAuthentication.hasHardwareAsync();
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    setBiometricAvailable(compatible && enrolled);
  };

  const handleBiometricToggle = async (value: boolean) => {
    if (value) {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Enable biometric login",
      });
      if (result.success) {
        updateSettings({ biometricEnabled: true });
      }
    } else {
      updateSettings({ biometricEnabled: false });
    }
  };

  const callAccountant = () => {
    if (client?.accountant.phone) {
      Linking.openURL(`tel:${client.accountant.phone.replace(/\D/g, "")}`);
    }
  };

  const emailAccountant = () => {
    if (client?.accountant.email) {
      Linking.openURL(`mailto:${client.accountant.email}`);
    }
  };

  const handleAvatarPick = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0] || !client) return;

    try {
      const profile = await uploadClientProfilePicture(result.assets[0].uri);
      setClient(profile);
      Alert.alert("Updated", "Your profile photo has been saved.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
    }
  };

  const handleSaveProfile = async () => {
    if (!name.trim() || !businessName.trim() || !email.trim()) {
      Alert.alert("Missing info", "Name, business name, and email are required.");
      return;
    }

    setSaving(true);
    try {
      const updated = await saveClientProfile({
        fullName: name.trim(),
        businessName: businessName.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      setClient(updated);
      Alert.alert("Saved", "Your profile was updated. Your accountant will see the changes.");
    } catch (e) {
      Alert.alert("Save failed", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert(
      "Log Out",
      "This will reset your session. You'll need your invite link to log in again.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Log Out",
          style: "destructive",
          onPress: () => {
            logout();
            router.replace("/invite");
          },
        },
      ]
    );
  };

  const handleResetServer = () => {
    Alert.alert(
      "Reconnect to Server",
      "Sign out and search for the accounting server again?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            logout();
            await resetServerConfig();
            router.replace("/invite");
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-surface" edges={["top"]}>
      <ScrollView className="flex-1" contentContainerClassName="pb-8">
        <View className="px-5 pt-4 pb-2">
          <Text className="text-2xl font-bold text-slate-900">Profile</Text>
          <Text className="text-sm text-slate-500 mt-1">
            Manage your account and preferences
          </Text>
        </View>

        {/* Client Info — editable, synced to accountant */}
        <View className="mx-5 mt-4 bg-white rounded-2xl p-5 border border-slate-100">
          <Text className="text-xs font-semibold text-primary-600 uppercase mb-3">
            Your Profile (from accountant)
          </Text>
          <View className="flex-row items-center mb-4">
            <Pressable onPress={handleAvatarPick}>
              {client?.profilePictureUrl ? (
                <Image
                  source={{ uri: client.profilePictureUrl }}
                  className="h-14 w-14 rounded-full"
                />
              ) : (
                <View className="h-14 w-14 rounded-full bg-primary-100 items-center justify-center">
                  <User size={28} color="#2563EB" />
                </View>
              )}
            </Pressable>
            <View className="ml-4 flex-1">
              <Text className="text-lg font-bold text-slate-900">{name || "—"}</Text>
              <Text className="text-sm text-slate-500">{businessName || "—"}</Text>
              <Pressable onPress={handleAvatarPick}>
                <Text className="text-xs text-primary-600 mt-1 font-medium">
                  Change profile photo
                </Text>
              </Pressable>
            </View>
          </View>

          <EditableRow
            icon={User}
            label="Full Name"
            value={name}
            onChangeText={setName}
            placeholder="Your name"
          />
          <EditableRow
            icon={Building2}
            label="Business"
            value={businessName}
            onChangeText={setBusinessName}
            placeholder="Business name"
          />
          <EditableRow
            icon={Mail}
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="Email address"
            keyboardType="email-address"
          />
          <EditableRow
            icon={Phone}
            label="Phone"
            value={phone}
            onChangeText={setPhone}
            placeholder="Phone number"
            keyboardType="phone-pad"
          />
          <InfoRow icon={Shield} label="Tax ID / EIN" value={client?.taxId || "—"} />

          <View className="mt-4">
            <Button
              title="Save Profile Changes"
              onPress={handleSaveProfile}
              loading={saving}
              icon={<Save size={18} color="#fff" />}
            />
          </View>
        </View>

        {/* Accountant Card */}
        <View className="mx-5 mt-4 bg-primary-50 rounded-2xl p-5 border border-primary-100">
          <Text className="text-xs font-semibold text-primary-600 uppercase mb-2">
            My Accountant
          </Text>
          <Text className="text-lg font-bold text-slate-900">
            {client?.accountant.name}, {client?.accountant.title}
          </Text>
          <Text className="text-sm text-slate-600 mt-1">
            {client?.accountant.email}
          </Text>

          <View className="flex-row mt-4 gap-3">
            <Pressable
              onPress={callAccountant}
              className="flex-1 flex-row items-center justify-center bg-white rounded-xl py-3 border border-primary-200 active:bg-primary-100"
            >
              <Phone size={16} color="#2563EB" />
              <Text className="text-sm font-semibold text-primary-600 ml-2">
                Call
              </Text>
            </Pressable>
            <Pressable
              onPress={emailAccountant}
              className="flex-1 flex-row items-center justify-center bg-white rounded-xl py-3 border border-primary-200 active:bg-primary-100"
            >
              <Mail size={16} color="#2563EB" />
              <Text className="text-sm font-semibold text-primary-600 ml-2">
                Email
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Settings */}
        <View className="mx-5 mt-4 bg-white rounded-2xl p-5 border border-slate-100">
          <Text className="text-base font-bold text-slate-900 mb-4">
            App Settings
          </Text>

          <SettingRow
            icon={Shield}
            label="Face ID / Biometric Login"
            subtitle={
              biometricAvailable
                ? "Unlock app with biometrics"
                : "Not available on this device"
            }
            trailing={
              <Switch
                value={settings.biometricEnabled}
                onValueChange={handleBiometricToggle}
                disabled={!biometricAvailable}
                trackColor={{ false: "#E2E8F0", true: "#93C5FD" }}
                thumbColor={settings.biometricEnabled ? "#2563EB" : "#F8FAFC"}
              />
            }
          />

          <SettingRow
            icon={Bell}
            label="Receipt Approvals"
            subtitle="Notify when expenses are approved"
            trailing={
              <Switch
                value={settings.notifyApprovals}
                onValueChange={(v) => updateSettings({ notifyApprovals: v })}
                trackColor={{ false: "#E2E8F0", true: "#93C5FD" }}
                thumbColor={settings.notifyApprovals ? "#2563EB" : "#F8FAFC"}
              />
            }
          />

          <SettingRow
            icon={Bell}
            label="Accountant Comments"
            subtitle="Notify on new messages"
            trailing={
              <Switch
                value={settings.notifyComments}
                onValueChange={(v) => updateSettings({ notifyComments: v })}
                trackColor={{ false: "#E2E8F0", true: "#93C5FD" }}
                thumbColor={settings.notifyComments ? "#2563EB" : "#F8FAFC"}
              />
            }
          />

          <SettingRow
            icon={CameraIcon}
            label="Camera Permission"
            subtitle={cameraStatus}
          />

          <SettingRow
            icon={CameraIcon}
            label="Photo Library"
            subtitle={storageStatus}
          />
        </View>

        <View className="mx-5 mt-6 gap-3">
          <Button
            title="Reconnect to Server"
            onPress={handleResetServer}
            variant="outline"
            icon={<Server size={18} color="#64748B" />}
          />
          <Button
            title="Log Out / Reset Session"
            onPress={handleLogout}
            variant="outline"
            icon={<LogOut size={18} color="#64748B" />}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function EditableRow({
  icon: Icon,
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "email-address" | "phone-pad";
}) {
  return (
    <View className="py-2.5 border-t border-slate-50">
      <View className="flex-row items-center mb-1.5">
        <Icon size={16} color="#94A3B8" />
        <Text className="text-sm text-slate-400 ml-3">{label}</Text>
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "email-address" ? "none" : "words"}
        className="text-sm font-medium text-slate-800 bg-slate-50 rounded-xl px-3 py-2.5 border border-slate-100 ml-7"
      />
    </View>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Building2;
  label: string;
  value: string;
}) {
  return (
    <View className="flex-row items-center py-2.5 border-t border-slate-50">
      <Icon size={16} color="#94A3B8" />
      <Text className="text-sm text-slate-400 ml-3 w-24">{label}</Text>
      <Text className="text-sm font-medium text-slate-700 flex-1">{value}</Text>
    </View>
  );
}

function SettingRow({
  icon: Icon,
  label,
  subtitle,
  trailing,
}: {
  icon: typeof Shield;
  label: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <View className="flex-row items-center py-3 border-t border-slate-50">
      <View className="h-9 w-9 rounded-xl bg-slate-50 items-center justify-center">
        <Icon size={18} color="#64748B" />
      </View>
      <View className="flex-1 ml-3">
        <Text className="text-sm font-semibold text-slate-800">{label}</Text>
        {subtitle && (
          <Text className="text-xs text-slate-400 mt-0.5">{subtitle}</Text>
        )}
      </View>
      {trailing}
    </View>
  );
}
