import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { Modal, Pressable, useWindowDimensions, View } from "react-native";
import { GestureDetector, GestureHandlerRootView, usePanGesture, usePinchGesture, useSimultaneousGestures } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { CROP_MAX_ZOOM, cropLimit, cropRect } from "@/lib/avatar-crop";
import type { WorkPhoto } from "@/lib/avatar-image";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

export type CropRect = ReturnType<typeof cropRect>;

/** Full-screen round crop: drag to move, pinch or the buttons to zoom. */
export function AvatarCropper({ photo, busy, problem, onCancel, onUse }: { photo: WorkPhoto; busy: boolean; problem: string | null; onCancel: () => void; onUse: (rect: CropRect) => void }) {
  const colors = useThemeColors();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const frame = Math.max(200, Math.min(screen.width, 440, screen.height - 320) - 40);
  const { width, height } = photo;
  const short = Math.min(width, height);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const fromScale = useSharedValue(1);

  const pan = usePanGesture({
    onActivate: () => {
      fromX.value = x.value;
      fromY.value = y.value;
    },
    onUpdate: (e) => {
      const lx = cropLimit(width, short, frame, scale.value);
      const ly = cropLimit(height, short, frame, scale.value);
      x.value = Math.min(lx, Math.max(-lx, fromX.value + e.translationX));
      y.value = Math.min(ly, Math.max(-ly, fromY.value + e.translationY));
    },
  });
  const pinch = usePinchGesture({
    onActivate: () => {
      fromScale.value = scale.value;
    },
    onUpdate: (e) => {
      const next = Math.min(CROP_MAX_ZOOM, Math.max(1, fromScale.value * e.scale));
      const lx = cropLimit(width, short, frame, next);
      const ly = cropLimit(height, short, frame, next);
      scale.value = next;
      x.value = Math.min(lx, Math.max(-lx, x.value));
      y.value = Math.min(ly, Math.max(-ly, y.value));
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);
  const moved = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));

  const zoom = (by: number) => {
    const next = Math.min(CROP_MAX_ZOOM, Math.max(1, scale.value + by));
    const lx = cropLimit(width, short, frame, next);
    const ly = cropLimit(height, short, frame, next);
    // Set at once, not animated: a second tap and "Gebruik foto" then always read the zoom that is on screen.
    scale.value = next;
    x.value = Math.min(lx, Math.max(-lx, x.value));
    y.value = Math.min(ly, Math.max(-ly, y.value));
  };
  const round = "min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-muted active:opacity-60";

  return (
    <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={onCancel}>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <View className="flex-1 bg-background px-margin" style={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }}>
          <Text variant="title">Foto bijsnijden</Text>
          <Text className="pt-stack text-muted-foreground">Verschuif de foto en zoom in tot je goed in de cirkel staat.</Text>
          <View className="flex-1 items-center justify-center gap-group">
            <GestureDetector gesture={gesture}>
              <View
                accessible
                accessibilityLabel="Foto verschuiven en zoomen"
                className="items-center justify-center overflow-hidden rounded-card bg-muted"
                style={{ width: frame, height: frame }}
              >
                {/* Touches go to the frame, never to the picture itself: a browser would start dragging the image away. */}
                <Animated.View style={[moved, { pointerEvents: "none" }]}>
                  <Image source={{ uri: photo.uri }} contentFit="cover" style={{ width: (width / short) * frame, height: (height / short) * frame }} />
                </Animated.View>
                {/* Everything outside the circle is dimmed: one wide ring whose hole is the crop. */}
                <View
                  className="border-background/75"
                  style={{ pointerEvents: "none", position: "absolute", top: -frame, left: -frame, width: frame * 3, height: frame * 3, borderWidth: frame, borderRadius: frame * 1.5 }}
                />
              </View>
            </GestureDetector>
            <View className="flex-row items-center gap-item">
              <Pressable accessibilityRole="button" accessibilityLabel="Uitzoomen" onPress={() => zoom(-0.5)} className={round}>
                <SymbolView {...symbolProps("minus.circle")} size={22} tintColor={colors.foreground} />
              </Pressable>
              <Text variant="caption">Zoom</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Inzoomen" onPress={() => zoom(0.5)} className={round}>
                <SymbolView {...symbolProps("plus.circle")} size={22} tintColor={colors.foreground} />
              </Pressable>
            </View>
          </View>
          {problem ? <Text className="pb-item text-destructive">{problem}</Text> : null}
          <View className="flex-row gap-item">
            <Button variant="tinted" className="flex-1" disabled={busy} onPress={onCancel}>
              Annuleer
            </Button>
            <Button className="flex-1" disabled={busy} onPress={() => onUse(cropRect(width, height, frame, scale.value, x.value, y.value))}>
              {busy ? "Bezig met opslaan…" : "Gebruik foto"}
            </Button>
          </View>
        </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
