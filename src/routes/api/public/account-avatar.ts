import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { readMyProfile } from "@/lib/account.server";
import { apiDelete, apiError, apiHandlers, apiPost } from "@/lib/api-route";
import { avatarBytes, AvatarUpload, MyProfile, ownAvatarPath } from "@/lib/api-schemas/account";

// The caller's own profile photo. The phone sends it cropped and small; it is stored in the caller's own folder as
// the caller, so storage rules and the users trigger refuse anything aimed at someone else.
export const Route = createFileRoute("/api/public/account-avatar")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "setMyAvatar",
        input: AvatarUpload,
        output: MyProfile,
        handler: async ({ input, supabase, userId }) => {
          const picture = avatarBytes(input.image);
          if (!picture) throw apiError(400, "Kies een JPG- of PNG-foto");
          const before = await supabase.from("users").select("avatar_url").eq("id", userId).maybeSingle();
          if (before.error) throw before.error;
          const path = `${userId}/avatar-${Date.now()}.${picture.ext}`;
          const up = await supabase.storage.from("avatars").upload(path, picture.bytes, { contentType: picture.type });
          if (up.error) throw up.error;
          const saved = await supabase.from("users").update({ avatar_url: `storage:avatars/${path}` }).eq("id", userId).select("id");
          if (saved.error || saved.data.length === 0) {
            await supabase.storage.from("avatars").remove([path]);
            throw saved.error ?? apiError(404, "Account niet gevonden");
          }
          const old = ownAvatarPath(before.data?.avatar_url, userId);
          if (old) await supabase.storage.from("avatars").remove([old]);
          return readMyProfile(supabase, userId);
        },
      }),
      apiDelete({
        name: "removeMyAvatar",
        input: z.object({}),
        output: MyProfile,
        handler: async ({ supabase, userId }) => {
          const before = await supabase.from("users").select("avatar_url").eq("id", userId).maybeSingle();
          if (before.error) throw before.error;
          const saved = await supabase.from("users").update({ avatar_url: null }).eq("id", userId);
          if (saved.error) throw saved.error;
          const old = ownAvatarPath(before.data?.avatar_url, userId);
          if (old) await supabase.storage.from("avatars").remove([old]);
          return readMyProfile(supabase, userId);
        },
      }),
    ),
  },
});
