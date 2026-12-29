import { View } from "react-native";

import { ClientVideos } from "@/components/ClientVideos";
import { useMe } from "@/lib/me";

export default function VideosScreen() {
  const { load } = useMe();
  if (load.state !== "ready") return <View className="flex-1 bg-background" />;
  return <ClientVideos clientName={load.me.clientName} email={load.me.email} />;
}
