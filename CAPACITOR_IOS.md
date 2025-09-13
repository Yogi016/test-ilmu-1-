Capacitor iOS Integration Guide

Prereqs
- Node 18+, Xcode 15+, CocoaPods.
- Apple Developer account (for signing + App Store Connect).

Install deps
- npm install

Add iOS platform
- npx cap add ios

Build and sync web
- npm run build
- npx cap sync ios

Open Xcode
- npx cap open ios
- Set signing (Team, Bundle ID matches `com.reable.app`).
- Product → Archive → Distribute.

Recommended iOS settings (value‑add + Files access)
- Info.plist:
  - UIFileSharingEnabled = YES (Expose app’s Documents in Files app)
  - LSSupportsOpeningDocumentsInPlace = YES
- Status Bar: “View controller‑based status bar appearance” = YES (default)

Native value‑adds included
- Share Sheet: “Bagikan Aplikasi” button uses @capacitor/share.
- Haptics feedback: subtle haptic on share action via @capacitor/haptics.
- Files backup: “Simpan Backup ke Files” writes JSON to Documents via @capacitor/filesystem.
- Status Bar theme: syncs with app theme via @capacitor/status-bar.

App Store review notes (submit under App Review → Notes)
- This app provides native features beyond a web wrapper:
  - Native Share Sheet to share the app link.
  - Native Files export for data backup (Documents visible in Files app when UIFileSharingEnabled is set).
  - Native haptic feedback for key actions.
  - Native Status Bar style integration with dark/light mode.
- No background location or sensitive APIs are requested.

Common commands
- Dev with live reload (optional): set `server.url` in capacitor.config.ts to your LAN URL during dev.
- Re‑sync after changes: `npx cap sync ios`
- Clean build: delete ios build folder, then re‑sync and rebuild in Xcode.

