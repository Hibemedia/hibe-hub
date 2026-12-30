- Keep client shoot photos in content-moment-photos.ts so Dashboard and Contentmomenten reuse the same uploaded artwork.
- Normalize legacy moment statuses in content-moment-list.ts instead of rewriting stored records, preserving compatibility across filters and display surfaces.
- Task handoff authorization uses the existing row's assignee/creator or beheerder in RLS USING; WITH CHECK keeps the HIBE-only gate without requiring the new assignee to be the caller.- An edit links to its shoot via edits.moment_id (shoot_date copied from the moment); the Productieboard hides shoots that have a linked edit — derived, never stored on the moment.
- Posted social videos are grouped across channels in posted-videos.ts (same caption within 7 days = one video, views summed) — derived at read time, never stored.
- A script's edit links via edits.script_id (moment_id/shoot_date copied); Scripts creates it and assigns through assign-edit-editor so the editor gets the usual mail.
- The Socials checklist month view spans whole weeks via monthWeeks()/isoWeek() in socials.ts, never the calendar month, so no week is cut in half.
- Weekly ("Afleveren") checklist combines Media and manual items through deliveryWeeks() in socials.ts; completed overflow fills following weeks to weekly_target, retaining sourceWeek for manual edits. Load manual history via weekFrom from the beginning so week/month/dashboard agree across boundaries; never rewrite source rows or post dates.

- Wrapped (/wrapped, src/pages/Wrapped.tsx) is derived at read time in wrapped.ts (tested) from videos + daily_stats, grouped with groupPosted; season = wrappedYear() (December, plus January for the year before); nothing is stored — numbers always match Resultaten.
- Wrapped download renders the same slide bodies off-screen at 360x640 and exports them with html-to-image at 3x (1080x1920 PNGs, single or zip); images are made first and the buttons deliver ready blobs — a download long after the click is blocked by browsers.
- Synced posts keep their hashtags in videos.hashtags (metricool-sync tagsOf; title stays the first caption line without them) — the caption suggestion counts a client's own hashtags from there.
- Wrapped video is built in the browser by wrappedVideo.ts (mediabunny CanvasSource, H.264 mp4, 4 s per slide) from the already exported slide PNGs; logos sit in the slide markup (<Brand>, client logo as data URL) so page, images and video share one design — no server render.

- Edits shoot days (shootDays/shootDayOptions in edits.ts, tested) group by edits.shoot_date, with or without an agenda moment; a day is closed by hand via closed_shoot_days (client_id + shoot_date) and only once every edit of it is delivered — adding an edit to any earlier day reopens it.

- Checklist settings (gear, SocialsSettings.tsx) save the whole social_clients list in one socials-proxy `save_clients` call (order = sort_order; drafts validated by clientDraftsError, tested); a client with posts or weekly edits is never deleted, only hidden via is_active — the Review Hub history must survive.
- hibeNext returns no approval target while in feedback: only a replacement upload processes feedback, using r2-video uploadTarget for the next step, so the unchanged version cannot accidentally skip the editor's work.
- Checklist components pass videos through socialVideos() (socials.ts, tested) before picking or resolving links — trashed videos keep their old status and would show up as phantom Interne controle items.
- Password recovery/invite links are sent to /reset-password before the app starts (inline head script in src/routes/__root.tsx, same rule as passwordLinkTarget), preserving query/hash; passwordRecovery.ts verifies token_hash via Auth and validates legacy SDK sessions with getUser before allowing updateUser — a mail link is not necessarily a session yet.
- Replacing a temporary password (user_metadata.must_change_password) sends current_password: Auth requires it outside a mail link; the login password is held in memory only (passwordRecovery.ts) so nobody retypes it, and the session is refreshed after saving because the token keeps the old flag.
- Links typed by people (edits.drive_link, scripts.link) render through safeUrl() (tested): only http(s) opens, so a stored javascript: link cannot run in another user's session.

- CapCut feedback return controls use feedbackEditorFor (saved CapCut person → latest ready CapCut uploader → montage editor), matching video_feedback_tasks; do not require a separate montage editor for subtitle feedback.

- Aanvragen are sorted at read time by classifyRequests()/filterRequests() in contactRequests.ts (tested): rule-based, nothing stored and no AI call; filters live in the URL.

- Client pushes: the video_items trigger writes a single-use push_tickets row and calls /api/public/hooks/client-video-ready, which claims it and sends via Apple directly (client-video-push.server.ts; text in reviewPush.ts, tested) — no session exists in a trigger, and new edge functions are not allowed here.

- Client chat is one thread per client (client_chat_messages, from_hibe set by RLS per role; read marks per side in client_chat_reads): the phone goes through /api/public/client-chat, HIBE answers via replyToClientChat so the reply and the client's push stay one step.

- Phone screens for clients reuse the website's own rule modules (medals.ts, wrapped.ts, posted-videos.ts, content-moment-list.ts) server-side via api-schemas/client-app.ts, which also holds the Dutch wording — one rule set, so site and app cannot drift; library files reach the phone as short-lived links signed as the caller; stored covers only through /api/public/client-thumb with the phone's sign-in (thumbUrl, tested), never as a signed link. A video without a cover gets one frame read on the phone (expo/lib/stills.ts via getClientVideoFrame) — nothing is generated or stored server-side.

- App settings: per-account push choices live in push_prefs and are applied in pushToClient (wantsPush, tested), so every client push names its kind; phone-only choices (theme, app lock, wifi-only downloads) stay on the device. Moment and post pushes come from triggers via client_push_tickets and /api/public/hooks/client-push, like the video one. Account deletion is a request (account_deletion_requests) that HIBE handles by hand.
- /api/public/client-thumb serves covers and, with b=logo, the client's logo from client-logos (logoUrl, tested): one signed-in image route for every private image the phone shows.
- Video milestones (10k…1M views, VIEW_MILESTONES) are recorded by the videos trigger note_video_milestone when a sync update crosses a line — never computed on read, so each fires once; the push goes through client_push_tickets like the other client pushes, and the phone reads them via /api/public/client-milestones.
