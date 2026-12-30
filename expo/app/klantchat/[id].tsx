import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useMemo, useState } from "react";
import { Pressable } from "react-native";

import { UserPhoto } from "@/components/UserPhoto";

import { type ChatSource, ClientChat } from "@/components/ClientChat";
import { getTeamChat, sendTeamChatMessage } from "@/lib/api.gen";

/** One client's conversation, answered as HIBE. */
export default function TeamChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [title, setTitle] = useState(name ?? "");
  const [logo, setLogo] = useState<string | null>(null);
  const router = useRouter();
  const source = useMemo<ChatSource>(
    () => ({
      side: "hibe",
      load: async () => {
        const chat = await getTeamChat({ clientId: id });
        setTitle(chat.clientName);
        setLogo(chat.clientLogo ?? null);
        return { messages: chat.messages };
      },
      send: (message) => sendTeamChatMessage({ clientId: id, ...message }),
      files: true,
      clientId: id,
      tab: false,
      empty: { title: "Nog geen berichten", text: "Schrijf het eerste bericht. De klant krijgt er een melding van in de app." },
    }),
    [id],
  );
  return (
    <>
      <Stack.Screen
        options={{
          title,
          // The client's logo at the top opens that client's results.
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Resultaten van ${title || "deze klant"}`}
              onPress={() => router.push({ pathname: "/team-results/[id]", params: { id } })}
              className="h-[44px] w-[44px] items-center justify-center active:opacity-70"
            >
              <UserPhoto uri={logo} name={title || "Klant"} size={32} />
            </Pressable>
          ),
        }}
      />
      <ClientChat source={source} to={title || "de klant"} headerHeight={useHeaderHeight()} />
    </>
  );
}
