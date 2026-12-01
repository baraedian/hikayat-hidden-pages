# First-version validation

## Final-brand update

- Replaced the temporary name with **مغامرات إيدير** in visible copy, page titles, metadata, and documentation.
- Used the exact owner-supplied trio artwork from a CDN asset; its genuine transparency was preserved with no background removal, redraw, cropping, or lettering changes. Header and homepage images retain the 1536 × 1024 ratio and requested alternative text.
- Added a separate 64 × 64 favicon cropped from Idir's face and red fez; removed the old favicon.
- Applied the requested red/forest-green light palette and dark palette through shared tokens, including green reading progress, red primary actions, visible focus, and a saved site-wide theme preference.
- All 13 existing automated tests passed. Measured text/button contrast ratios range from 5.15:1 to 17.07:1 for the specified combinations.
- Desktop and 390 × 844 phone checks confirmed the homepage and sign-in page in both themes, persistent theme choice, loaded favicon, undistorted artwork, no horizontal overflow, and no browser runtime errors.
- A temporary administrator verified four original private drafts, created/edited/saved/reloaded a temporary draft, opened its private reader, saved and restored 100% completion, and deleted the temporary draft. The four original samples remain private.

## Implemented and tested

- 13 automated tests passed: root route, Arabic title search, ages 9–11, mode filtering, sample/empty-text publication restrictions, image alternative text, completed-page progress, weighted chapter position, paragraph anchors, independent browser storage, and malformed-data handling.
- Desktop library and 390 × 844 phone library: Arabic language and RTL direction, empty state, search/filter controls, correct administrator sign-in gate, no horizontal overflow, and no browser runtime errors.
- Real temporary administrator: signed in; saw exactly four private sample drafts; created and edited a private story with two chapters; saved and refreshed; text and cover upload read back correctly.
- Private chapter preview: mixed Arabic/Latin text, contents navigation, RTL previous control, font increase, night theme, quiet reading, phone overflow check. Paragraph 5 restored as paragraph 5 after refresh.
- Private illustrated preview: next page worked; refresh restored page 2; displayed progress 33% for one completed page out of three.
- Dark reader screenshot reviewed: readable light text on a dark background; no horizontal scrolling.
- Direct visitor/non-admin requests: drafts filtered out, anonymous updates changed no rows, non-admin creation rejected, self-assigned admin role rejected, draft image signing rejected.
- Temporary verification accounts, private drafts, and uploaded verification media removed. All four original samples remain private and marked as samples.
- Latest automatic compilation: successful; preview has no runtime errors during verified flows.

## Reviewed security advisory

The remaining role-function advisory is intentional: authenticated callers must execute the read-only `has_role` check for server authorization and RLS. Anonymous execution is revoked; roles cannot be inserted by ordinary clients; the function has a fixed search path. The multiple-SELECT-policy performance advisory is expected for published-read plus administrator-read access on this small library.

## Still requires owner setup or final launch verification

- First administrator invitation/role: waiting for the owner's chosen email and account. No permanent administrator was guessed or created.
- Final manuscripts and approved illustrations: owner supplied. Library is intentionally empty until finished content is published.
- Invitation email delivery and password recovery email round trip: implemented, but not tested with the owner's mailbox.
- Public story publication/unpublication controls are implemented and server-validated; no unfinished sample was published merely for testing. Verify the public library/detail/reader end-to-end after the owner approves final content for publication.
- Publishing and deleting confirmations exist; destructive deletion was not exercised against the owner's four samples.
- Successful media upload and private access were verified; long-session image refresh, an exhaustive accessibility audit, and tablet-specific review remain additional launch checks.
- GitHub authorization, exports/backup restoration, domain ownership/DNS, and public deployment are owner actions and were not performed.

The website remains in preview. Story data is persistent in Cloud; guest reading progress remains local to each browser.
