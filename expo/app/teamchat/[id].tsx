import { Stack, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useMemo, useState } from "react";

import { type ChatSource, ClientChat } from "@/components/ClientChat";
import { getTeamRoom, sendTeamRoomMessage } from "@/lib/api.gen";
import { uploadRoomFile } from "@/lib/chat-files";

/** One conversation with colleagues. */
export default function TeamRoomScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name?: string }>();
  const [title, setTitle] = useState(name ?? "");
  const source = useMemo<ChatSource>(
    () => ({
      // Colleagues sit on the left with their name, your own messages on the right.
      side: "client",
      load: async () => {
        const room = await getTeamRoom({ roomId: id });
        setTitle(room.name);
        // The route marks the caller's own messages; here the other side is whoever is not you.
        return { messages: room.messages.map((m) => ({ ...m, fromHibe: !m.mine })) };
      },
      send: async (message) => ({ ...(await sendTeamRoomMessage({ roomId: id, ...message })), fromHibe: false }),
      files: true,
      upload: (file) => uploadRoomFile(file, id),
      tab: false,
      empty: { title: "Nog geen berichten", text: "Schrijf het eerste bericht in dit gesprek." },
    }),
    [id],
  );
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ClientChat source={source} to={title || "je collega's"} headerHeight={useHeaderHeight()} />
    </>
  );
}
