import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";

import { ChoiceField } from "@/components/Choice";
import { ListRow, LoadState, ScreenList, Tag, useLoad } from "@/components/ClientScreen";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { ApiError, getTeamLookups, listTeamEdits, updateTeamEdit, type ListTeamEditsOutput } from "@/lib/api.gen";
import { cn } from "@/lib/utils";

type Edit = ListTeamEditsOutput["edits"][number];

export default function TeamEditsScreen() {
  const router = useRouter();
  const toast = useToast();
  const params = useLocalSearchParams<{ editor?: string; edit?: string }>();
  const [client, setClient] = useState("all");
  const [editor, setEditor] = useState(params.editor === "none" ? "none" : "all");
  const [status, setStatus] = useState("all");
  // From a notification: that edit is unfolded, ready to pick an editor.
  const [open, setOpen] = useState<string | null>(params.edit ?? null);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (params.editor === "none") setEditor("none");
  }, [params.editor]);

  // Delivered edits are fetched only when that status is chosen, as on the website.
  const delivered = status === "delivered";
  const { load, data, setData, retry, refresh, refreshing } = useLoad(() => listTeamEdits(delivered ? { delivered: true } : {}), "De edits konden niet worden opgehaald.");
  useEffect(() => {
    retry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delivered]);
  const lookups = useLoad(() => getTeamLookups(), "");
  const people = lookups.data?.people ?? [];
  const clients = lookups.data?.clients ?? [];

  const rows = useMemo(
    () =>
      // The edit a notification is about goes first, so its choices are in view.
      [...(data?.edits ?? [])].sort((a, b) => Number(b.id === params.edit) - Number(a.id === params.edit)).filter(
        (e) =>
          (client === "all" || e.clientId === client) &&
          (editor === "all" || (editor === "none" ? !e.editorId : e.editorId === editor)) &&
          (status === "all" || e.status === status),
      ),
    [data, client, editor, status, params.edit],
  );

  const change = async (e: Edit, patch: { editorId?: string | null; status?: Edit["status"] }) => {
    if (!data || saving) return;
    setSaving(true);
    try {
      const saved = await updateTeamEdit({ id: e.id, ...(patch.editorId !== undefined ? { editorId: patch.editorId } : {}), ...(patch.status ? { status: patch.status as never } : {}) });
      setData({ ...data, edits: data.edits.map((x) => (x.id === saved.id ? saved : x)) });
      toast.show({ message: patch.editorId !== undefined ? (saved.editor ? `Toegewezen aan ${saved.editor}` : "Editor weggehaald") : `Status: ${saved.statusLabel}`, symbol: "checkmark" });
    } catch (error) {
      toast.show({ message: error instanceof ApiError && error.status < 500 && error.message ? error.message : "Opslaan is niet gelukt. Probeer het opnieuw.", symbol: "exclamationmark.triangle" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScreenList<Edit>
      title="Edits"
      refresh={refresh}
      refreshing={refreshing}
      sections={data ? [{ key: "edits", data: rows }] : []}
      keyExtractor={(e) => e.id}
      header={
        <View className="gap-stack px-margin pt-item">
          <ChoiceField label="Klant" value={client} onChange={setClient} options={[{ value: "all", label: "Alle klanten" }, ...clients.map((c) => ({ value: c.id, label: c.name }))]} />
          <ChoiceField
            label="Editor"
            value={editor}
            onChange={setEditor}
            options={[{ value: "all", label: "Iedereen" }, { value: "none", label: "Zonder editor" }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
          />
          <ChoiceField
            label="Status"
            value={status}
            onChange={setStatus}
            options={[{ value: "all", label: "Alles wat openstaat" }, ...(data?.statuses ?? []).map((s) => ({ value: s.key, label: s.label }))]}
          />
          <Button variant="tinted" onPress={() => router.push({ pathname: "/team-new", params: { kind: "edit" } })}>
            Nieuwe edit
          </Button>
          <View className="-mx-margin">
            <LoadState load={load} retry={retry} label="Edits laden" rows={5} />
          </View>
          {data ? (
            <Text className="text-muted-foreground">{rows.length === 0 ? "Geen edits met deze filters." : `${rows.length} ${rows.length === 1 ? "edit" : "edits"}`}</Text>
          ) : null}
        </View>
      }
      renderItem={(e) => (
        <View>
          <ListRow
            title={e.title}
            caption={[e.client, e.editor ?? "Geen editor", e.deadline].filter(Boolean).join(" · ")}
            label={`${e.title}, ${e.client}, ${e.editor ?? "geen editor"}, ${e.statusLabel}`}
            onPress={() => setOpen(open === e.id ? null : e.id)}
            trailing={<Tag tone={e.editor ? "muted" : "accent"}>{e.statusLabel}</Tag>}
          />
          {open === e.id ? (
            <View className={cn("gap-stack px-margin pb-item", saving && "opacity-60")}>
              <ChoiceField
                label="Editor"
                value={e.editorId ?? "none"}
                disabled={saving}
                onChange={(v) => void change(e, { editorId: v === "none" ? null : v })}
                options={[{ value: "none", label: "Geen editor" }, ...people.map((p) => ({ value: p.id, label: p.name }))]}
              />
              <ChoiceField
                label="Status"
                value={e.status}
                disabled={saving}
                onChange={(v) => void change(e, { status: v })}
                options={(data?.statuses ?? []).map((s) => ({ value: s.key, label: s.label }))}
              />
            </View>
          ) : null}
        </View>
      )}
    />
  );
}
