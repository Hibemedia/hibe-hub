import { Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useMemo, useState } from "react";

import { type ChatSource, ClientChat } from "@/components/ClientChat";
import { getTeamChat, sendTeamChatMessage } from "@/lib/api.gen";

/** One client's conversation, answered as HIBE. */
export default function TeamChatScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [title, setTitle] = useState(name ?? "");
  const source = useMemo<ChatSource>(
    () => ({
      side: "hibe",
      load: async () => {
        const chat = await getTeamChat({ clientId: id });
        setTitle(chat.clientName);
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
      <Stack.Screen options={{ title }} />
      <ClientChat source={source} to={title || "de klant"} headerHeight={useHeaderHeight()} />
    </>
  );
}
