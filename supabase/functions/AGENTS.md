# Edge functions

- Task, edit and feedback handovers run through assign-task / assign-edit-editor / assign-feedback-editor: each writes with the caller's own session (RLS unchanged) and then mails that one person through the shared template registry — the UI never writes those rows directly, so the person who has to act always learns about it.
- A mail that cannot go out (unverified sender domain, suppressed recipient, nobody to notify) returns 200 with sent:false and a reason; only a failed write is an error, so a saved assignment never looks broken.
- When a video with an editor moves to status "feedback", the video_items_notify_feedback trigger calls notify-feedback (pg_net, guarded by NOTIFY_FEEDBACK_SECRET), which mails that editor via the feedback-ontvangen template; the idempotency key pins one mail per video per version.
- Personal Hibby = chat_rooms kind 'hibby' with one member; there hibby runs a tool-calling agent (tasks, calendar_events, shoot content_moments) writing with the caller's session so RLS decides what is allowed.
- agenda-ics serves a person's .ics from the token in agenda_feeds (no login on the phone): scope 'me' shows only what concerns them, 'team' only for admins, and a feed stops working once its person is no longer admin — the function has no session, so every scope filter must stay explicit.

- video-ai-check (admin only) lets a video-capable Gateway model watch one version via a short signed link and writes to video_ai_reviews in the background; AI suggestions never go into video_comments, so team and client feedback stay separate and clients cannot read them.
- video-ai-check sends the video inline (the model rejects links) and is capped at 52 MB: 51 MB passed and 61 MB hit the function memory limit — raise the cap only after making a lighter copy of the video first.
- video-caption (admin only) writes caption and hashtag suggestions to video_captions in two steps: a video-capable model describes the video, then a web-search model writes the captions — the video model cannot search and the search model cannot watch. Inline-video helpers shared with video-ai-check live in _shared/videoDataUrl.ts.
