import { useLocalSearchParams } from "expo-router";
import { KeyboardAvoidingView, Platform } from "react-native";

import { ClientResults } from "@/components/ClientResults";

/** One client's Resultaten as HIBE opens it: the screen the client sees, with HIBE's extras. */
export default function TeamResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ClientResults team={{ clientId: id }} />
    </KeyboardAvoidingView>
  );
}
