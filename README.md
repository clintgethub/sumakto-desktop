# Sumakto POS — Windows desktop app

A small Windows app that opens the live Sumakto POS (https://cssk-me.com):

- **Till** — full screen on the main screen.
- **Customer display** — full screen on the second screen, automatically (no pop-ups, no "Allow", no dragging). It appears or disappears when the second screen is plugged in or out.
- Starts with Windows, only one copy runs at a time, and updates itself.

All POS features (selling, menu, reports, kitchen, inventory, accounting link) come from the live site. Publishing Sumakto on Replit updates every installed app on its next load — no reinstall.

## Keys

| Keys | Action |
|---|---|
| Ctrl + Shift + F | Leave / return to full screen on the till |
| Ctrl + Shift + Q | Close Sumakto POS (asks first) |

## Test installer

Every push builds a test installer: GitHub → **Actions** → latest "Build Windows app" run → **Artifacts** → `Sumakto-POS-Setup` (zip with the `.exe`).

## Releases and auto-update

1. Raise `version` in `package.json` (for example `0.1.1`).
2. Create a tag `v0.1.1` and push it.
3. GitHub builds the installer and publishes a **Release**. Installed apps download it in the background and install it on the next restart.

## Code signing (optional)

Without a certificate Windows shows "Unknown publisher" on install. When a certificate is bought, add repository secrets `WIN_CSC_LINK` (the `.pfx` as base64) and `WIN_CSC_KEY_PASSWORD`; release builds are then signed automatically.

## Testing against another site

Set the environment variable `SUMAKTO_URL` (for example the Replit development preview URL) before starting the app.
