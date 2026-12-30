import { Image, type ImageProps } from "expo-image";
import { SymbolView, type SFSymbol } from "expo-symbols";
import { createElement, useEffect, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { getClientVideoFrame, getTeamVideoFrame } from "@/lib/api.gen";
import { getAccessToken } from "@/lib/api-auth";
import { apiBaseUrl } from "@/lib/lovable-api";
import { type Still, stillFor } from "@/lib/stills";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

type Source = NonNullable<ImageProps["source"]>;

/** A cover on our own API only answers the signed-in owner, so it is asked for with this phone's sign-in. */
export function useCover(uri: string | null | undefined): Source | null {
  const own = uri?.startsWith("/") ? uri : null;
  const [signed, setSigned] = useState<{ uri: string; source: Source } | null>(null);
  useEffect(() => {
    if (!own) return;
    let live = true;
    void (async () => {
      try {
        const token = await getAccessToken();
        if (live && token) setSigned({ uri: own, source: { uri: apiBaseUrl() + own, headers: { Authorization: `Bearer ${token}` }, cacheKey: own } });
      } catch {
        // No connection to the data in this view: the placeholder stays.
      }
    })();
    return () => {
      live = false;
    };
  }, [own]);
  if (!uri) return null;
  if (!own) return /^https:\/\//i.test(uri) ? { uri } : null;
  return signed?.uri === own ? signed.source : null;
}

function useStill(key: string | null, videoId: string | undefined, videoUrl: string | null | undefined, team: boolean): Still | null {
  const [found, setFound] = useState<{ key: string; still: Still | null } | null>(null);
  useEffect(() => {
    if (!key) return;
    let live = true;
    void stillFor(key, async () => (videoId ? (await (team ? getTeamVideoFrame : getClientVideoFrame)({ id: videoId })).url : (videoUrl ?? null))).then((still) => {
      if (live) setFound({ key, still });
    });
    return () => {
      live = false;
    };
  }, [key, videoId, videoUrl, team]);
  return found?.key === key ? found.still : null;
}

/**
 * The small portrait (9:16) picture of a video or post in a list. It shows the stored cover when there is one,
 * otherwise one frame of the video itself, and a quiet block with a camera when there is neither.
 * `version` changes when the video does, so a new upload gets a new still.
 */
export function VideoStill({
  uri,
  videoId,
  version,
  videoUrl,
  width = 45,
  badge,
  team = false,
}: {
  uri?: string | null | undefined;
  videoId?: string | undefined;
  version?: string | undefined;
  videoUrl?: string | null | undefined;
  width?: number;
  badge?: ReactNode;
  /** HIBE reads the frame with its own access; a client with the client's. */
  team?: boolean;
}) {
  const colors = useThemeColors();
  const [broken, setBroken] = useState<string | null>(null);
  const cover = useCover(uri);
  const coverUsable = !!uri && broken !== uri;
  // The video is only opened when there is no cover, or the cover turned out to be gone.
  const key = coverUsable ? null : videoId ? `item:${videoId}:${version ?? ""}` : videoUrl ? `url:${videoUrl}` : null;
  const still = useStill(key, videoId, videoUrl, team);
  const height = Math.round((width * 16) / 9);
  const picture = coverUsable ? cover : still?.kind === "image" ? still.source : null;

  return (
    <View style={{ width, height }}>
      <View className="flex-1 items-center justify-center overflow-hidden rounded-control bg-muted">
        <SymbolView {...symbolProps("video")} size={Math.min(22, width / 2.2)} tintColor={colors.mutedForeground} />
        {picture ? (
          <Image
            source={picture}
            contentFit="cover"
            transition={150}
            recyclingKey={uri ?? key}
            style={StyleSheet.absoluteFill}
            accessibilityIgnoresInvertColors
            onError={() => {
              if (coverUsable && uri) setBroken(uri);
            }}
          />
        ) : null}
        {!picture && still?.kind === "video"
          ? createElement("video", {
              src: `${still.url}#t=0.5`,
              preload: "metadata",
              muted: true,
              playsInline: true,
              style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" },
            })
          : null}
      </View>
      {badge ? <View className="absolute -bottom-[4px] -right-[4px]">{badge}</View> : null}
    </View>
  );
}

/** The small round mark on a still that says where a video stands. */
export function StillBadge({ symbol, strong }: { symbol: SFSymbol; strong?: boolean }) {
  const colors = useThemeColors();
  return (
    <View
      className={`h-[24px] w-[24px] items-center justify-center rounded-full border-2 border-background ${strong ? "bg-accent" : "bg-secondary"}`}
    >
      <SymbolView {...symbolProps(symbol)} size={13} tintColor={strong ? colors.accentForeground : colors.foreground} />
    </View>
  );
}
