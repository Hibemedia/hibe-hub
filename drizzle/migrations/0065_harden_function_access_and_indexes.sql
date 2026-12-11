-- No direct calls for signed-out visitors, and no implicit PUBLIC grants.
REVOKE EXECUTE ON ALL FUNCTIONS IN SCHEMA public FROM PUBLIC, anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon;

-- Trigger functions run from their triggers only; nobody calls them through the API.
REVOKE EXECUTE ON FUNCTION
  public.chat_message_notify(), public.clients_brand_changed(), public.edits_before(), public.edits_notify(),
  public.edits_sync_social_links(), public.handle_new_user(), public.moment_crew_notify(),
  public.notify_feedback_mail(), public.review_item_created(), public.scripts_delete_edits(),
  public.social_resolve_edit_link(), public.users_protect_tenant(), public.video_comment_number(),
  public.video_feedback_tasks_comment(), public.video_feedback_tasks_item(), public.video_status_touch()
FROM authenticated;

-- Server-only helpers.
REVOKE EXECUTE ON FUNCTION public.claim_invite_link(text), public.release_invite_link(text),
  public.archive_posted_videos(), public.video_feedback_tasks(uuid) FROM authenticated;

-- Functions the app and the row-level rules use for signed-in users.
GRANT EXECUTE ON FUNCTION
  public.has_role(uuid, text), public.is_beheerder(uuid), public.is_chat_member(uuid, uuid),
  public.current_client_id(), public.chat_room_claimable(uuid), public.chat_open_dm(uuid), public.chat_unread(),
  public.client_moment_crew(), public.client_ranking(date, date, date, date), public.review_action(uuid, text, text, text),
  public.set_video_feedback_editor(uuid, uuid), public.start_view_as(uuid), public.touch_user_activity(),
  public.video_client_action(uuid, text), public.video_client_max_version(uuid), public.video_client_visible(uuid),
  public.visible_profiles()
TO authenticated;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Missing indexes on linking columns.
CREATE INDEX IF NOT EXISTS chat_notifications_message_id_idx ON public.chat_notifications (message_id);
CREATE INDEX IF NOT EXISTS chat_notifications_room_id_idx ON public.chat_notifications (room_id);
CREATE INDEX IF NOT EXISTS content_moment_comments_moment_id_idx ON public.content_moment_comments (moment_id);
CREATE INDEX IF NOT EXISTS content_moments_client_id_idx ON public.content_moments (client_id);
CREATE INDEX IF NOT EXISTS edits_moment_id_idx ON public.edits (moment_id);
CREATE INDEX IF NOT EXISTS edits_video_item_id_idx ON public.edits (video_item_id);
CREATE INDEX IF NOT EXISTS hibe_notifications_client_id_idx ON public.hibe_notifications (client_id);
CREATE INDEX IF NOT EXISTS hibe_notifications_edit_id_idx ON public.hibe_notifications (edit_id);
CREATE INDEX IF NOT EXISTS hibe_notifications_item_id_idx ON public.hibe_notifications (item_id);
CREATE INDEX IF NOT EXISTS hibe_notifications_moment_id_idx ON public.hibe_notifications (moment_id);
CREATE INDEX IF NOT EXISTS review_events_review_item_id_idx ON public.review_events (review_item_id);
CREATE INDEX IF NOT EXISTS scripts_moment_id_idx ON public.scripts (moment_id);
CREATE INDEX IF NOT EXISTS social_post_video_links_edit_id_idx ON public.social_post_video_links (edit_id);
CREATE INDEX IF NOT EXISTS social_post_video_links_video_item_id_idx ON public.social_post_video_links (video_item_id);
CREATE INDEX IF NOT EXISTS tasks_client_id_idx ON public.tasks (client_id);
CREATE INDEX IF NOT EXISTS users_client_id_idx ON public.users (client_id);
CREATE INDEX IF NOT EXISTS video_ai_reviews_item_id_idx ON public.video_ai_reviews (item_id);
CREATE INDEX IF NOT EXISTS video_comments_item_id_idx ON public.video_comments (item_id);
CREATE INDEX IF NOT EXISTS view_as_log_client_id_idx ON public.view_as_log (client_id);

DROP INDEX IF EXISTS public.user_roles_user_role_uniq;