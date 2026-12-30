import { requireOptionalNativeModule } from "expo";

import { AVATAR_SIZE } from "./avatar-crop";

export type WorkPhoto = { uri: string; width: number; height: number };
type Rect = { originX: number; originY: number; width: number; height: number };
const WORK_MAX = 1600;

// Native code: an installed app from before it was added has none, and says so instead of closing.
const lib = requireOptionalNativeModule("ExpoImageManipulator") ? (require("expo-image-manipulator") as typeof import("expo-image-manipulator")) : null;

/** A smaller working copy of the chosen photo, turned the right way up, with its size. */
export async function prepareAvatar(uri: string): Promise<WorkPhoto | "unavailable"> {
  if (!lib) return "unavailable";
  const first = await lib.ImageManipulator.manipulate(uri).renderAsync();
  const long = Math.max(first.width, first.height);
  const image = long > WORK_MAX ? await lib.ImageManipulator.manipulate(uri).resize(first.width >= first.height ? { width: WORK_MAX } : { height: WORK_MAX }).renderAsync() : first;
  const saved = await image.saveAsync({ format: lib.SaveFormat.JPEG, compress: 0.9 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** The chosen square, made small: a 256 px PNG as base64, ready to send. */
export async function cropAvatar(photo: WorkPhoto, rect: Rect): Promise<string> {
  if (!lib) throw new Error("unavailable");
  const image = await lib.ImageManipulator.manipulate(photo.uri).crop(rect).resize({ width: AVATAR_SIZE, height: AVATAR_SIZE }).renderAsync();
  const saved = await image.saveAsync({ format: lib.SaveFormat.PNG, base64: true });
  if (!saved.base64) throw new Error("no image data");
  return saved.base64;
}
