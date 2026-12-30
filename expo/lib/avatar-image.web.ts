import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

import { AVATAR_SIZE } from "./avatar-crop";

export type WorkPhoto = { uri: string; width: number; height: number };
type Rect = { originX: number; originY: number; width: number; height: number };
const WORK_MAX = 1600;

/** A smaller working copy of the chosen photo, turned the right way up, with its size. */
export async function prepareAvatar(uri: string): Promise<WorkPhoto | "unavailable"> {
  const first = await ImageManipulator.manipulate(uri).renderAsync();
  const long = Math.max(first.width, first.height);
  const image = long > WORK_MAX ? await ImageManipulator.manipulate(uri).resize(first.width >= first.height ? { width: WORK_MAX } : { height: WORK_MAX }).renderAsync() : first;
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
  return { uri: saved.uri, width: saved.width, height: saved.height };
}

/** The chosen square, made small: a 256 px PNG as base64, ready to send. */
export async function cropAvatar(photo: WorkPhoto, rect: Rect): Promise<string> {
  const image = await ImageManipulator.manipulate(photo.uri).crop(rect).resize({ width: AVATAR_SIZE, height: AVATAR_SIZE }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.PNG, base64: true });
  if (!saved.base64) throw new Error("no image data");
  return saved.base64.replace(/^data:image\/png;base64,/, "");
}
