- Keep client shoot photos in content-moment-photos.ts so Dashboard and Contentmomenten reuse the same uploaded artwork.
- Normalize legacy moment statuses in content-moment-list.ts instead of rewriting stored records, preserving compatibility across filters and display surfaces.
- Task handoff authorization uses the existing row's assignee/creator or beheerder in RLS USING; WITH CHECK keeps the HIBE-only gate without requiring the new assignee to be the caller.- An edit links to its shoot via edits.moment_id (shoot_date copied from the moment); the Productieboard hides shoots that have a linked edit — derived, never stored on the moment.
- Posted social videos are grouped across channels in posted-videos.ts (same caption within 7 days = one video, views summed) — derived at read time, never stored.
- A script's edit links via edits.script_id (moment_id/shoot_date copied); Scripts creates it and assigns through assign-edit-editor so the editor gets the usual mail.
- The Socials checklist month view spans whole weeks via monthWeeks()/isoWeek() in socials.ts, never the calendar month, so no week is cut in half.
- Weekly ("Afleveren") checklist clients get automatic items from video_items via autoWeekItems() in socials.ts (week of client_review_at, done once client-approved, matched by client name) added to the hand-made Review Hub items — derived at read time, never written to the Review Hub.

- Wrapped (/wrapped, src/pages/Wrapped.tsx) is derived at read time in wrapped.ts (tested) from videos + daily_stats, grouped with groupPosted; season = wrappedYear() (December, plus January for the year before); nothing is stored — numbers always match Resultaten.
