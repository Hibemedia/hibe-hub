// Gesture handler must load before navigation modules (Expo Router requirement).
import { GestureHandlerRootView } from "react-native-gesture-handler";
import "../global.css";
import {
  Urbanist_500Medium,
  Urbanist_700Bold,
  Urbanist_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/urbanist";
import Constants from "expo-constants";
import { Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { colorScheme } from "nativewind";
import { useLayoutEffect } from "react";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { LovableApiGate } from "../components/lovable-api-gate";
import { LovablePreviewErrorReporter } from "../components/lovable-preview-error-reporter";
import {
  isEmbeddedWeb,
  LovablePreviewSafeArea,
} from "../components/lovable-preview-safe-area";
import { LovablePreviewTextSelection } from "../components/lovable-preview-text-selection";
import { LovableSimulatorGuard } from "../components/lovable-simulator-guard";
import { platformStackOptions } from "../components/native/stackOptions";
import { OSBridge } from "../components/os/OSBridge";
import { PushBridge } from "../components/PushBridge";
import { ExpandHost } from "../components/ui/ExpandCard";
import { ReduceMotionSync, useEntranceReady } from "../lib/motion";
import { restoreAppearance } from "../lib/appearance";
import { navigationThemes, palette, useAppColorScheme } from "../lib/theme";
import { ToastHost } from "../components/ui/Toast";

// Only Quick view has a document; the phone's type check has no DOM types.
declare const document: {
  documentElement: {
    classList: { toggle(token: string, force?: boolean): void };
  };
};

const userInterfaceStyle = Constants.expoConfig?.userInterfaceStyle ?? "light";

// A screen opened directly by a reload gets the home screen under it, so back works.
// Resolved from existing routes: an anchor naming a missing route throws on launch.
const homeRoutes =
  __DEV__ && isEmbeddedWeb
    ? require.context(
        "./",
        true,
        /^\.\/(?:(?:\([^/]+\)\/)?index|\([^/]+\)\/_layout)\.[jt]sx?$/,
      )
    : null;

/** Returns the route name of the app's home screen, or undefined when there is no single one. */
function findHomeRoute(routeFiles: string[]): string | undefined {
  const groups = routeFiles
    .filter((file) => /\/index\.[jt]sx?$/.test(file))
    .map((file) => /^\.\/(\([^/]+\))\//.exec(file)?.[1]);
  if (groups.includes(undefined)) return "index";
  if (groups.length !== 1) return undefined;
  // A group without its own _layout names its home route "(group)/index".
  const group = groups[0];
  // Expo Router splits an array group such as "(home,search)" into routes named per member.
  if (group?.includes(",")) return undefined;
  return routeFiles.some((file) => file.startsWith(`./${group}/_layout.`))
    ? group
    : `${group}/index`;
}

export const unstable_settings = {
  get anchor() {
    return homeRoutes ? findHomeRoute(homeRoutes.keys()) : undefined;
  },
};

export default function RootLayout() {
  const scheme = useAppColorScheme();
  const entranceReady = useEntranceReady();
  const [fontsLoaded, fontError] = useFonts({
    Urbanist_500Medium,
    Urbanist_700Bold,
    Urbanist_800ExtraBold,
  });

  useLayoutEffect(() => {
    // Native applies app.json's userInterfaceStyle itself; on web nothing reads it, so seed NativeWind's store.
    const base =
      userInterfaceStyle === "automatic" ? "system" : userInterfaceStyle;
    if (Platform.OS === "web") colorScheme.set(base);
    // The person's own choice from Instellingen wins over the default.
    void restoreAppearance(base);
  }, []);

  useLayoutEffect(() => {
    // NativeWind's web store follows the OS while unpinned but only toggles <html>'s `dark` class from set().
    if (Platform.OS !== "web") return;
    document.documentElement.classList.toggle("dark", scheme === "dark");
  }, [scheme]);

  // A few milliseconds on Android and web, while storage answers which screens have had their entrance.
  // A failed font load falls back to the system face rather than holding the app on a blank screen.
  if (!entranceReady || (!fontsLoaded && !fontError)) return null;

  return (
    // Native gesture components need this root, and Expo Router does not provide it.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <LovablePreviewErrorReporter>
          <LovablePreviewSafeArea>
            <LovableSimulatorGuard>
              <ThemeProvider value={navigationThemes[scheme]}>
                <LovablePreviewTextSelection />
                <ReduceMotionSync />
                <OSBridge />
                <PushBridge />
                <StatusBar style="auto" />
                <ExpandHost>
                  <LovableApiGate>
                    <Stack
                      screenOptions={{
                        headerShown: false,
                        ...platformStackOptions,
                      }}
                    >
                      <Stack.Screen
                        name="video/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Video's",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="milestone/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="share-card"
                        options={{
                          headerShown: true,
                          title: "Deel als kaart",
                          headerBackTitle: "Resultaten",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="review/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Video's",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="teamchat/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Chat",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-new"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-edits"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-socials"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-social-post"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-clients"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-client/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-results/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-moments"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-scripts"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-script/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-requests"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-account"
                        options={{
                          headerShown: true,
                          title: "Account en instellingen",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-search"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-notifications"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Home",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="notifications"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Home",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="team-push-settings"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Terug",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="klantchat/[id]"
                        options={{
                          headerShown: true,
                          title: "",
                          headerBackTitle: "Chat",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="agenda"
                        options={{
                          headerShown: true,
                          title: "Agenda",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="medals"
                        options={{
                          headerShown: true,
                          title: "Medailles",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="moment/[id]"
                        options={{
                          headerShown: true,
                          title: "Contentmoment",
                          headerBackTitle: "Momenten",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="moment-request"
                        options={{
                          headerShown: true,
                          title: "Moment aanvragen",
                          headerBackTitle: "Momenten",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="idea"
                        options={{
                          headerShown: true,
                          title: "Idee insturen",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="scripts"
                        options={{
                          headerShown: true,
                          title: "Scripts",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="library"
                        options={{
                          headerShown: true,
                          title: "Branding & Archief",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                      <Stack.Screen
                        name="settings"
                        options={{
                          headerShown: true,
                          title: "Account en instellingen",
                          headerBackTitle: "Meer",
                          headerShadowVisible: false,
                          headerStyle:
                            Platform.OS === "web"
                              ? { backgroundColor: palette[scheme].background }
                              : undefined,
                        }}
                      />
                    </Stack>
                  </LovableApiGate>
                </ExpandHost>
                <ToastHost />
              </ThemeProvider>
            </LovableSimulatorGuard>
          </LovablePreviewSafeArea>
        </LovablePreviewErrorReporter>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
