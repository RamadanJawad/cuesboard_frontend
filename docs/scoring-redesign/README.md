# Scoring visual redesign

The shared board now uses paired identity/score cards and one unified interaction desk. Selected cards use an accent edge and check; draft numbers use the theme accent with the saved score explicitly labeled. Exactly one Minus and one Plus remain centered below both cards.

Standalone centering is explicit on both axes, correcting the global app-page flex-column interaction. At 1920 CSS pixels its 1280px shell begins at x=320, giving equal margins. At 390 and 768 CSS pixels document width matches viewport width. The Organizer uses the same board with a compact management header and secondary workflow sections.

Dark gold and Light maroon tokens remain theme-aware. Modal surfaces, QR surround, footer actions, and focus treatments were refined. No scoring domain methods, services, API contracts, or Laravel files changed.

## Evidence

- shared-before.png: genuine pre-change invalid-link desktop composition.
- organizer-light-desktop.png: real seeded SQLite match, redesigned board.
- organizer-dark-rtl.png: isolated match 3, Dark Arabic layout.
- shared-light-1920.png: real anonymous scoring view at 1920 CSS pixels.
- shared-mobile-pending.png: 390px, selected player, local unsaved draft.
- shared-tablet.png: 768px draft view.
- shared-dark-rtl.png: Dark Arabic standalone.
- share-light.png / share-dark.png: modal without exposed QR or token.

Earlier scoring QA images provide historical board references; this pass did not capture every requested pre-change populated state. Completed/conflict states were not replayed after this redesign. No such browser result is claimed.

## Checks

- Full frontend suite with the existing temporary extensionless-import resolver: 173 passed, zero failed/skipped.
- Focused draft, QR, and shared transport tests: 8 passed.
- Production build passed (381 modules); existing chunk/import warnings remain.
- git diff --check passed.
- Real browser verified selection, local +1 draft, exact two-card / one shared control structure, navigation isolation, Light/Dark, RTL/LTR, desktop/mobile/tablet.
- No new scoring commits were made during visual review; only the isolated fixture was started.
- Isolated access was revoked after review; temporary containers removed. Main MySQL records, including match 847, were not written.
