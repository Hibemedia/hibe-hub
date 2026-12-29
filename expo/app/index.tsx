import { Image } from "expo-image";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ClientVideos } from "@/components/ClientVideos";
import { PrivacyLink } from "@/components/PrivacyLink";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { ApiError, getMe, type GetMeOutput } from "@/lib/api.gen";
import { BackendUnavailableError } from "@/lib/lovable-api";
import { signIn, signOut, useSession } from "@/lib/supabase-auth";
import { useThemeColors } from "@/lib/theme";

function Wordmark() {
  const colors = useThemeColors();
  return (
    <View>
      <Image
        source={require("../assets/wordmark.png")}
        tintColor={colors.foreground}
        contentFit="contain"
        accessibilityLabel="HIBE"
        style={{ width: "56%", aspectRatio: 900 / 505 }}
      />
      <View className="mt-item self-start rounded-control bg-accent px-inset py-stack">
        <Text className="font-display text-xl text-accent-foreground">Hub</Text>
      </View>
    </View>
  );
}

function SignIn() {
  const colors = useThemeColors();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const submit = async () => {
    if (busy) return;
    if (!email.trim() || !password) {
      setProblem("Vul je e-mailadres en wachtwoord in.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await signIn(email.trim(), password);
    } catch {
      setProblem("Inloggen is niet gelukt. Controleer je e-mailadres en wachtwoord.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-item">
      <Text className="font-display text-[28px] leading-[34px]">Inloggen</Text>
      <Input
        accessibilityLabel="E-mailadres"
        placeholder="E-mailadres"
        placeholderTextColor={colors.mutedForeground}
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="username"
        autoComplete="email"
        className="bg-card font-body"
      />
      <Input
        accessibilityLabel="Wachtwoord"
        placeholder="Wachtwoord"
        placeholderTextColor={colors.mutedForeground}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        autoComplete="current-password"
        onSubmitEditing={submit}
        returnKeyType="go"
        className="bg-card font-body"
      />
      {problem ? <Text className="text-destructive">{problem}</Text> : null}
      <Button onPress={submit} disabled={busy} className="mt-stack min-h-[52px]">
        {busy ? "Bezig met inloggen…" : "Inloggen"}
      </Button>
      <Text variant="caption">
        Je gebruikt hetzelfde account als op hibespace.com. Wachtwoord vergeten? Vraag daar een nieuwe aan.
      </Text>
      <PrivacyLink />
    </View>
  );
}

type Load = { state: "loading" } | { state: "ready"; me: GetMeOutput } | { state: "failed"; message: string };

function useMe() {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  const fetchMe = useCallback(async () => {
    setLoad({ state: "loading" });
    try {
      setLoad({ state: "ready", me: await getMe() });
    } catch (error) {
      const message =
        error instanceof BackendUnavailableError
          ? "In deze weergave is er geen verbinding met de gegevens."
          : error instanceof ApiError && error.status === 401
            ? "Je sessie is verlopen. Log opnieuw in."
            : "Je gegevens konden niet worden opgehaald.";
      setLoad({ state: "failed", message });
    }
  }, []);

  useEffect(() => {
    void fetchMe();
  }, [fetchMe]);

  return { load, fetchMe };
}

function Account({ load, fetchMe }: ReturnType<typeof useMe>) {
  return (
    <View className="gap-group">
      {load.state === "loading" ? (
        <View className="gap-item" accessibilityLabel="Gegevens laden">
          <View className="h-[34px] w-2/3 rounded-control bg-muted" />
          <View className="h-[22px] w-1/2 rounded-control bg-muted" />
        </View>
      ) : load.state === "failed" ? (
        <View className="gap-item">
          <Text>{load.message}</Text>
          <Button variant="tinted" onPress={fetchMe}>
            Opnieuw proberen
          </Button>
        </View>
      ) : (
        <View className="gap-stack">
          <Text className="font-display text-[28px] leading-[34px]">Hoi {load.me.firstName}</Text>
          <Text className="text-muted-foreground">
            {load.me.role === "admin"
              ? "Je bent ingelogd als HIBE-team. Deze app is er voor klanten; als team werk je op hibespace.com."
              : "Je account heeft nog geen toegang. Neem contact op met HIBE."}
          </Text>
          <Text className="text-muted-foreground">{load.me.email}</Text>
        </View>
      )}
      <Button variant="tinted" onPress={() => void signOut()}>
        Uitloggen
      </Button>
      <PrivacyLink />
    </View>
  );
}

function SignedIn() {
  const me = useMe();
  if (me.load.state === "ready" && me.load.me.role === "client") {
    return <ClientVideos clientName={me.load.me.clientName} email={me.load.me.email} />;
  }
  return (
    <Frame>
      <Account {...me} />
    </Frame>
  );
}

function Frame({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "space-between",
          paddingHorizontal: 20,
          paddingTop: insets.top + 48,
          paddingBottom: insets.bottom + 32,
          gap: 48,
        }}
      >
        <Wordmark />
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export default function HomeScreen() {
  const { session, loading } = useSession();
  if (session) return <SignedIn />;
  return <Frame>{loading ? <View /> : <SignIn />}</Frame>;
}
