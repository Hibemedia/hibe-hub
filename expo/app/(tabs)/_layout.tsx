import { Redirect } from "expo-router";
import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native/tabsOptions";
import { useChatUnread } from "@/lib/chat-unread";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/supabase-auth";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const { session, loading } = useSession();
  const { load } = useMe();
  const platform = usePlatformTabsOptions();
  const unread = useChatUnread();
  // The tabs are the client's; anyone else goes back to the start screen.
  if (!loading && !session) return <Redirect href="/" />;
  if (load.state === "failed" || (load.state === "ready" && load.me.role !== "client")) return <Redirect href="/" />;
  return (
    <NativeTabs {...platform} tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
          {tab.name === "chat" && unread > 0 ? <NativeTabs.Trigger.Badge>{String(unread)}</NativeTabs.Trigger.Badge> : null}
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
