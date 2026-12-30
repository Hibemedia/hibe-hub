import { Redirect } from "expo-router";
import { Tabs } from "expo-router/js-tabs";
import { SymbolView } from "expo-symbols";

import { FloatingTabBar } from "@/components/floating-tab-bar";
import { useTeamUnread } from "@/lib/team-unread";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/supabase-auth";
import { teamTabs as tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TeamTabsLayout() {
  const { session, loading } = useSession();
  const { load } = useMe();
  const colors = useThemeColors();
  const unread = useTeamUnread();
  if (!loading && !session) return <Redirect href="/" />;
  if (load.state === "failed" || (load.state === "ready" && load.me.role !== "admin")) return <Redirect href="/" />;
  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarActiveTintColor: colors.foreground }}
      tabBar={(props) => <FloatingTabBar {...props} />}
    >
      {tabs.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarBadge: tab.name === "klantchat" && unread > 0 ? unread : undefined,
            tabBarIcon: ({ color, size }) => <SymbolView name={{ web: tab.md }} tintColor={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  );
}
