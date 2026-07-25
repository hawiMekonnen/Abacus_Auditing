import { useState, useRef, useEffect } from "react";
import { View, Text, Pressable, Alert } from "react-native";
import { Audio } from "expo-av";
import * as Haptics from "expo-haptics";
import { Mic, Square, Play, Pause, RotateCcw } from "lucide-react-native";
import { Button } from "@/components/ui/Button";
import { CategoryPill } from "@/components/ui/CategoryPill";
import { VOICE_TRANSCRIPT_SAMPLES } from "@/lib/mockApi";
import { submitVoiceExpense } from "@/lib/clientApi";
import { EXPENSE_CATEGORIES, useAppStore } from "@/store/useAppStore";
import { ExpenseCategory } from "@/types";

type RecordingState = "idle" | "recording" | "paused" | "recorded";

export function VoiceCaptureMode() {
  const prependExpense = useAppStore((s) => s.prependExpense);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [state, setState] = useState<RecordingState>("idle");
  const [duration, setDuration] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [category, setCategory] = useState<ExpenseCategory>("Other");
  const [isPlaying, setIsPlaying] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bars, setBars] = useState<number[]>(Array(12).fill(0.2));
  const recordingRef = useRef<Audio.Recording | null>(null);
  const soundRef = useRef<Audio.Sound | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const barTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      if (barTimerRef.current) clearInterval(barTimerRef.current);
      recordingRef.current?.stopAndUnloadAsync();
      soundRef.current?.unloadAsync();
    };
  }, []);

  const startRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission needed", "Microphone access is required for voice notes.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      recordingRef.current = recording;
      setState("recording");
      setDuration(0);
      setTranscript("");
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      timerRef.current = setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);

      barTimerRef.current = setInterval(() => {
        setBars(Array(12).fill(0).map(() => 0.15 + Math.random() * 0.85));
      }, 150);
    } catch {
      Alert.alert("Error", "Could not start recording.");
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;

    if (timerRef.current) clearInterval(timerRef.current);
    if (barTimerRef.current) clearInterval(barTimerRef.current);

    await recordingRef.current.stopAndUnloadAsync();
    const uri = recordingRef.current.getURI();
    if (uri) setAudioUri(uri);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    const sample =
      VOICE_TRANSCRIPT_SAMPLES[
        Math.floor(Math.random() * VOICE_TRANSCRIPT_SAMPLES.length)
      ];
    setTranscript(sample);
    setState("recorded");
    setBars(Array(12).fill(0.3));
  };

  const togglePlayback = async () => {
    if (isPlaying) {
      await soundRef.current?.pauseAsync();
      setIsPlaying(false);
      return;
    }
    setIsPlaying(true);
    setTimeout(() => setIsPlaying(false), 2000);
  };

  const reRecord = () => {
    setState("idle");
    setDuration(0);
    setTranscript("");
    setAudioUri(null);
    setIsPlaying(false);
  };

  const handleSubmit = async () => {
    if (!transcript || !audioUri) return;

    setSubmitting(true);
    try {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const expense = await submitVoiceExpense(audioUri, transcript);
      prependExpense(expense);
      reRecord();
      Alert.alert("Submitted!", "Your voice expense has been sent for review.");
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <View className="py-4">
      {/* Visualizer */}
      <View className="flex-row items-end justify-center h-20 mb-4 gap-1">
        {bars.map((height, i) => (
          <View
            key={i}
            className="w-2 rounded-full bg-primary-500"
            style={{
              height: state === "recording" ? height * 64 : 8,
              opacity: state === "idle" ? 0.3 : 1,
            }}
          />
        ))}
      </View>

      {state === "idle" && (
        <View className="items-center">
          <Pressable
            onPress={startRecording}
            className="h-20 w-20 rounded-full bg-purple-100 items-center justify-center border-2 border-purple-300 active:bg-purple-200"
          >
            <Mic size={32} color="#8B5CF6" />
          </Pressable>
          <Text className="text-base font-semibold text-slate-800 mt-3">
            Tap to Record
          </Text>
          <Text className="text-sm text-slate-500 mt-1">
            Describe your expense naturally
          </Text>
        </View>
      )}

      {state === "recording" && (
        <View className="items-center">
          <View className="flex-row items-center mb-4">
            <View className="h-3 w-3 rounded-full bg-danger-500 mr-2" />
            <Text className="text-lg font-bold text-slate-900">
              {formatTime(duration)}
            </Text>
          </View>
          <Pressable
            onPress={stopRecording}
            className="h-16 w-16 rounded-full bg-danger-500 items-center justify-center active:bg-danger-600"
          >
            <Square size={24} color="#fff" fill="#fff" />
          </Pressable>
          <Text className="text-sm text-slate-500 mt-3">Tap to stop</Text>
        </View>
      )}

      {state === "recorded" && (
        <View>
          <View className="bg-slate-50 rounded-2xl p-4 mb-4 border border-slate-200">
            <Text className="text-xs font-medium text-slate-400 uppercase mb-2">
              Transcript
            </Text>
            <Text className="text-base text-slate-800 italic">
              "{transcript}"
            </Text>
          </View>

          <View className="flex-row items-center justify-center gap-4 mb-4">
            <Pressable
              onPress={togglePlayback}
              className="h-12 w-12 rounded-full bg-primary-100 items-center justify-center"
            >
              {isPlaying ? (
                <Pause size={20} color="#2563EB" />
              ) : (
                <Play size={20} color="#2563EB" />
              )}
            </Pressable>
            <Pressable
              onPress={reRecord}
              className="h-12 w-12 rounded-full bg-slate-100 items-center justify-center"
            >
              <RotateCcw size={20} color="#64748B" />
            </Pressable>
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

          <Button title="Submit Voice Expense" onPress={handleSubmit} loading={submitting} />
        </View>
      )}
    </View>
  );
}
