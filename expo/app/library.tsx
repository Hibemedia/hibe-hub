import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { View } from "react-native";

import { fmtCount } from "@/components/ClientResults";
import { VideoStill } from "@/components/VideoStill";
import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { useToast } from "@/components/ui/Toast";
import { getClientLibrary, getClientLibraryFileLink, type GetClientLibraryOutput } from "@/lib/api.gen";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Library = GetClientLibraryOutput;
type Item =
  | { kind: "archive"; id: string; row: Library["archive"][number] }
  | { kind: "posted"; id: string; rank: number; row: Library["posted"][number] }
  | { kind: "file"; id: string; row: Library["files"][number] };

export default function LibraryScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const toast = useToast();
  const [opening, setOpening] = useState<string | null>(null);
  const { load, data, retry, refresh, refreshing } = useLoad(getClientLibrary, "Je branding en archief konden niet worden opgehaald.");

  const openFile = async (id: string) => {
    if (opening) return;
    setOpening(id);
    try {
      const { url } = await getClientLibraryFileLink({ id });
      await WebBrowser.openBrowserAsync(url);
    } catch {
      toast.show({ message: "Het bestand kon niet worden geopend." });
    } finally {
      setOpening(null);
    }
  };

  return (
    <ScreenList<Item>
      sections={
        data
          ? [
              {
                key: "files", title: "Bestanden", data: data.files.map((row): Item => ({ kind: "file", id: `f-${row.id}`, row })),
                empty: "Hier vind je straks je logo's, brandbook, foto's en video's die HIBE voor je klaarzet.",
              },
              {
                key: "archive", title: "Videoarchief", data: data.archive.map((row): Item => ({ kind: "archive", id: `a-${row.id}`, row })),
                empty: "Nog geen gearchiveerde video's.",
              },
              {
                key: "posted",
                title: data.postedTotal > data.posted.length ? `Geplaatst op socials, beste ${data.posted.length} van ${data.postedTotal}` : "Geplaatst op socials",
                data: data.posted.map((row, i): Item => ({ kind: "posted", id: `p-${row.id}`, rank: i + 1, row })),
                empty: "Zodra HIBE je kanalen koppelt, verschijnen je geposte video's hier.",
              },
            ]
          : []
      }
      keyExtractor={(i) => i.id}
      refresh={refresh}
      refreshing={refreshing}
      renderItem={(i) => {
        if (i.kind === "file") {
          return (
            <ListRow
              title={i.row.name}
              caption={[i.row.description, [i.row.category, i.row.size].filter(Boolean).join(", ")].filter(Boolean).join("\n")}
              label={`${i.row.name} openen`}
              onPress={() => void openFile(i.row.id)}
              leading={
                <View className="h-[40px] w-[40px] items-center justify-center rounded-control bg-muted">
                  <SymbolView {...symbolProps(i.row.image ? "photo" : "doc")} size={20} tintColor={colors.foreground} />
                </View>
              }
            />
          );
        }
        if (i.kind === "archive") {
          return (
            <ListRow
              title={i.row.title}
              caption={i.row.dateLabel}
              onPress={() => router.push({ pathname: "/video/[id]", params: { id: i.row.id } })}
              leading={<VideoStill videoId={i.row.id} />}
            />
          );
        }
        const url = i.row.posts.find((p) => p.url)?.url ?? null;
        return (
          <ListRow
            title={i.row.title}
            caption={[i.row.posts.map((p) => p.label).join(", "), i.row.dateLabel].filter(Boolean).join("\n")}
            value={fmtCount(i.row.views)}
            label={`${i.rank}. ${i.row.title}, ${fmtCount(i.row.views)} weergaven`}
            onPress={url ? () => void WebBrowser.openBrowserAsync(url) : undefined}
            leading={<VideoStill uri={i.row.thumb} />}
          />
        );
      }}
      header={<LoadState load={load} retry={retry} rows={4} label="Branding en archief laden" />}
    />
  );
}
