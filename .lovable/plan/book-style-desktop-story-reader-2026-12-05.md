# Book-style desktop story reader

## What changes

- Keep the phone reader below 768px unchanged, including its existing landscape artwork, spacing, text, and controls.
- Add one optional shared portrait picture to each illustrated story page. Administrators can upload or remove it beside the existing page-picture control; every language uses the same portrait.
- On tablets and desktops, show the picture on the left and story text on the right in a full-height, book-style layout. The text area scrolls independently, with navigation at its bottom.
- Use the portrait picture on larger screens and fall back to the existing page picture when no portrait exists. Keep the existing landscape picture on phones.
- Add a 200ms page fade, next-page image preloading, keyboard arrow navigation, and retain direction-aware swipe navigation.
- Leave the library, map, shop, story manuscripts, translations, and existing records unchanged.

## Technical work

- Extend the existing page JSON with a shared `image_portrait_path`, expose a signed `image_portrait_url`, and include portrait-only pages in content validation.
- Update the public edition projection and private-media reference check so published portrait artwork displays without widening access to unused files.
- Reuse the existing reader and narration controls; place a desktop/tablet navigation instance inside the text column while preserving the current phone instance.
- Add focused regression tests for shared portrait fallback, publication, keyboard direction, and media projection.

## Verification

- Run the relevant tests and inspect the preview at 375px, 768px, 1024px, and 1440px.
- Check Arabic, French, and English direction; portrait fallback; independent text scrolling; next/previous buttons; keyboard and swipe navigation; and uninterrupted narration.
- Confirm the phone rendering remains visually unchanged.
