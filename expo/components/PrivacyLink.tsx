import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { getAppLinks } from "@/lib/api.gen";

/** Opens the privacy policy on the website; the address comes from the backend, so it follows the live site. */
export function PrivacyLink() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);

  const open = async () => {
    if (busy) return;
    setBusy(true);
    setProblem(false);
    try {
      const { privacyUrl } = await getAppLinks();
      await WebBrowser.openBrowserAsync(privacyUrl);
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View className="gap-stack">
      <Button variant="ghost" className="min-h-[44px]" disabled={busy} onPress={() => void open()}>
        Privacybeleid
      </Button>
      {problem ? <Text variant="caption">Het privacybeleid kon niet worden geopend. Probeer het later opnieuw.</Text> : null}
    </View>
  );
}
