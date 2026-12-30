import { Image } from "expo-image";
import { Redirect } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { PrivacyLink } from "@/components/PrivacyLink";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useMe } from "@/lib/me";
import { signIn, signOut, useSession } from "@/lib/supabase-auth";
import { useThemeColors } from "@/lib/theme";
import { hasSeenWelcome } from "@/lib/welcome";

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
      setProblem(
        "Inloggen is niet gelukt. Controleer je e-mailadres en wachtwoord.",
      );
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
      <Button
        onPress={submit}
        disabled={busy}
        className="mt-stack min-h-[52px]"
      >
        {busy ? "Bezig met inloggen…" : "Inloggen"}
      </Button>
      <Text variant="caption">
        Je gebruikt hetzelfde account als op hibespace.com. Wachtwoord vergeten?
        Vraag daar een nieuwe aan.
      </Text>
      <PrivacyLink />
    </View>
  );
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
          <Text className="font-display text-[28px] leading-[34px]">
            Hoi{" "}
            {load.me.firstName.charAt(0).toLocaleUpperCase("nl-NL") +
              load.me.firstName.slice(1)}
          </Text>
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
  const client = me.load.state === "ready" && me.load.me.role === "client" ? me.load.me : null;
  const clientId = client?.id ?? null;
  // null while this phone answers whether the account has had the short explanation.
  const [seen, setSeen] = useState<boolean | null>(null);
  useEffect(() => {
    if (!clientId) return;
    let live = true;
    void hasSeenWelcome(clientId).then((answer) => {
      if (live) setSeen(answer);
    });
    return () => {
      live = false;
    };
  }, [clientId]);
  if (client) {
    if (seen === null) return <View className="flex-1 bg-background" />;
    return <Redirect href={seen ? "/home" : "/welcome"} />;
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
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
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
