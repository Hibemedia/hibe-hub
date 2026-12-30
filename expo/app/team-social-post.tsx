import { useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, View } from "react-native";

import { ListRow, LoadState, ScreenList, useLoad } from "@/components/ClientScreen";
import { Segmented } from "@/components/Segmented";
import { SocialStatusTag } from "@/components/SocialStatus";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, getTeamSocials, linkTeamSocialPost, listTeamSocialPickable, setTeamSocialPost, unlinkTeamSocialPost, type ListTeamSocialPickableOutput } from "@/lib/api.gen";
import { useSocialTone } from "@/lib/social-status";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

type Pick = { id: string; title: string; caption: string; kind: "video" | "edit" };
const DAYS = ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"];
const MONTHS = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
/** "woensdag 30 december" */
function longDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : `${DAYS[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}
const failText = (error: unknown) => (error instanceof ApiError && error.status < 500 && error.message ? error.message : "Opslaan is niet gelukt. Probeer het opnieuw.");

/** One post of the Socials checklist: its status and title, or the video it follows. */
export default function TeamSocialPostScreen() {
  const { clientId, date } = useLocalSearchParams<{ clientId: string; date: string }>();
  const colors = useThemeColors();
  const tone = useSocialTone();
  const toast = useToast();
  const week = useLoad(() => getTeamSocials({ day: date }), "De post kon niet worden opgehaald.");
  const post = week.data?.posts.find((p) => p.clientId === clientId && p.date === date) ?? null;
  const [status, setStatus] = useState<string | null>(null);
  const [title, setTitle] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [source, setSource] = useState<"video" | "edit">("video");
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  // The search is done by the server too, a moment after typing stops, so a video outside the first hundred is still found.
  const [sent, setSent] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setSent(q.trim()), 350);
    return () => clearTimeout(t);
  }, [q]);
  const pickable = useLoad<ListTeamSocialPickableOutput>(() => listTeamSocialPickable({ clientId, date, ...(all ? { all: true } : {}), ...(sent ? { q: sent } : {}) }), "De video's konden niet worden opgehaald.");
  const reloadPickable = pickable.retry;
  useEffect(() => {
    reloadPickable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all]);
  const searchPickable = pickable.refresh;
  useEffect(() => {
    void searchPickable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent]);

  // What was tapped shows at once; the checklist is told afterwards and a refusal puts it back.
  const shownStatus = status ?? post?.status ?? "none";
  const shownTitle = title ?? post?.title ?? "";
  const dirty = title !== null && title.trim() !== (post?.title ?? "");

  const run = async (work: () => Promise<unknown>, done: string, undo?: () => void) => {
    if (saving) return;
    setSaving(true);
    try {
      await work();
      toast.show({ message: done, symbol: "checkmark" });
      await Promise.all([week.refresh(), pickable.refresh()]);
      setStatus(null);
      setTitle(null);
    } catch (error) {
      undo?.();
      toast.show({ message: failText(error), symbol: "exclamationmark.triangle" });
    } finally {
      setSaving(false);
    }
  };
  const chooseStatus = (key: string, label: string) => {
    if (key === shownStatus) return;
    setStatus(key);
    void run(() => setTeamSocialPost({ clientId, date, status: key as never }), `Status: ${label}`, () => setStatus(null));
  };

  const words = q.trim().toLocaleLowerCase("nl-NL");
  const hit = (t: string, c: string) => !words || t.toLocaleLowerCase("nl-NL").includes(words) || c.toLocaleLowerCase("nl-NL").includes(words);
  const picks: Pick[] = !pickable.data
    ? []
    : source === "video"
      ? pickable.data.videos.filter((v) => hit(v.title, v.client)).map((v) => ({ id: v.id, title: v.title, caption: `${v.client} · ${v.statusLabel}`, kind: "video" }))
      : pickable.data.edits.filter((e) => hit(e.title, e.client)).map((e) => ({ id: e.id, title: e.title, caption: `${e.client} · ${e.statusLabel}`, kind: "edit" }));
  const chip = (on: boolean) => cn("min-h-[44px] shrink items-center justify-center rounded-[12px] border-hairline px-inset active:opacity-70", on ? "border-accent bg-accent/30" : "border-border bg-card");

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScreenList<Pick>
        keyboard
        title={post?.client ?? "Post"}
        keyExtractor={(p) => `${p.kind}:${p.id}`}
        header={
          <View className="gap-inset">
            <View className="gap-stack px-margin">
              <Text className="text-muted-foreground">{longDay(date)}</Text>
              {post ? <SocialStatusTag status={shownStatus} label={week.data?.statuses.find((s) => s.key === shownStatus)?.label ?? post.statusLabel} /> : null}
            </View>
            <LoadState load={week.load} retry={week.retry} label="Post laden" rows={4} />
            {week.data && !post ? (
              <View className="px-margin">
                <Text className="text-muted-foreground">Deze klant staat niet meer in de checklist.</Text>
              </View>
            ) : null}
            {post?.linked ? (
              <View className="mx-margin gap-stack rounded-card bg-card p-inset">
                <View className="flex-row items-center gap-stack">
                  <SymbolView {...symbolProps("link")} size={16} tintColor={colors.foreground} />
                  <Text variant="caption" className="flex-1 font-strong">
                    Volgt de status van de gekoppelde video
                  </Text>
                </View>
                <Text className="font-strong">{post.title ?? "Video staat niet meer in Media"}</Text>
                {post.linkedDetail ? <Text variant="caption">{post.linkedDetail}</Text> : null}
                <Button variant="tinted" disabled={saving} onPress={() => void run(() => unlinkTeamSocialPost({ clientId, date }), "Koppeling weggehaald")}>
                  Koppeling weghalen
                </Button>
              </View>
            ) : post ? (
              <>
                <View className="gap-stack px-margin">
                  <Text variant="caption" className="font-strong">
                    Status
                  </Text>
                  <View accessibilityRole="radiogroup" accessibilityLabel="Status" className={cn("overflow-hidden rounded-card bg-card", saving && "opacity-60")}>
                    {(week.data?.statuses ?? []).map((s, i) => {
                      const on = s.key === shownStatus;
                      return (
                        <Pressable
                          key={s.key}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: on, disabled: saving }}
                          aria-checked={on}
                          accessibilityLabel={s.label}
                          disabled={saving}
                          onPress={() => chooseStatus(s.key, s.label)}
                          className={cn("min-h-[48px] flex-row items-center gap-item px-inset active:bg-secondary", i > 0 && "border-t-hairline border-border")}
                        >
                          <View className="h-[12px] w-[12px] rounded-full" style={{ backgroundColor: s.key === "none" ? colors.border : tone(s.key).text }} />
                          <Text className={cn("flex-1", on && "font-strong")}>{s.label}</Text>
                          {on ? <SymbolView {...symbolProps("checkmark")} size={16} tintColor={colors.foreground} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View className="gap-stack px-margin">
                  <Text variant="caption" className="font-strong">
                    Titel van de post
                  </Text>
                  <Input
                    accessibilityLabel="Titel van de post"
                    placeholder="Bijvoorbeeld: Behind the scenes"
                    placeholderTextColor={colors.mutedForeground}
                    value={shownTitle}
                    onChangeText={setTitle}
                    maxLength={500}
                    className="bg-card font-body"
                  />
                  <Button
                    disabled={!dirty || saving}
                    className={cn((!dirty || saving) && "opacity-40")}
                    onPress={() => void run(() => setTeamSocialPost({ clientId, date, title: (title ?? "").trim() || null }), "Titel opgeslagen")}
                  >
                    Titel opslaan
                  </Button>
                </View>
                <View className="gap-stack px-margin pt-stack">
                  <Text variant="caption" className="font-strong">
                    Video koppelen
                  </Text>
                  <Segmented
                    label="Wat wil je koppelen"
                    value={source}
                    onChange={setSource}
                    options={[
                      { value: "video", label: "Video's" },
                      { value: "edit", label: "Edits" },
                    ]}
                  />
                  <View className="flex-row gap-stack">
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: !all }} aria-pressed={!all} onPress={() => setAll(false)} className={chip(!all)}>
                      <Text className="font-strong text-[14px]" numberOfLines={1}>
                        Alleen {post.client}
                      </Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: all }} aria-pressed={all} onPress={() => setAll(true)} className={chip(all)}>
                      <Text className="font-strong text-[14px]">Alles</Text>
                    </Pressable>
                  </View>
                  <Input accessibilityLabel="Zoek op titel of klant" placeholder="Zoek op titel of klant" placeholderTextColor={colors.mutedForeground} value={q} onChangeText={setQ} className="bg-card font-body" />
                </View>
                <View className="-mt-stack">
                  <LoadState load={pickable.load} retry={pickable.retry} label="Video's laden" rows={3} />
                </View>
                {pickable.data && picks.length === 0 ? (
                  <View className="px-margin">
                    <Text className="text-muted-foreground">{source === "edit" ? "Geen open edit gevonden." : "Geen video gevonden."}</Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        }
        sections={post && !post.linked && pickable.data ? [{ key: "picks", data: picks }] : []}
        renderItem={(p) => (
          <ListRow
            title={p.title}
            caption={p.caption}
            label={`${p.title}, ${p.caption}. Koppelen`}
            onPress={() => void run(() => linkTeamSocialPost({ clientId, date, ...(p.kind === "video" ? { videoId: p.id } : { editId: p.id }) }), p.kind === "video" ? "Video gekoppeld" : "Edit gekoppeld")}
          />
        )}
      />
    </KeyboardAvoidingView>
  );
}
