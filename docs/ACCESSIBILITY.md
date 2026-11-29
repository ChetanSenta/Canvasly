# Canvasly accessibility checklist

Run `npm run test:a11y` against a seeded local database. Axe checks the dashboard, whiteboard, and Share dialog in both themes.

- **Keyboard only:** Check visible focus, menu arrows, Escape and focus restoration, dialog Tab trapping, and Library tabs.
- **Canvas:** Use Skip to canvas, select and nudge elements, edit a label with Enter, and test undo. Confirm tool shortcuts stay inactive while typing.
- **VoiceOver on macOS:** Press Command+F5. Check control names, selected states, slider values, label edits, and presence announcements.
- **200% zoom and mobile:** Check clipping, scroll access, touch targets, contrast in both themes, and reduced motion.
