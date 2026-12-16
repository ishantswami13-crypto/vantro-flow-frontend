## Northmore 0.1.4 Pilot for Windows

### What changed in 0.1.4
- **Signing in no longer opens a "page doesn't exist" screen.** The page the app uses to sign its window in to Northmore was missing from the website; it is back.
- If you have 0.1.3, this version arrives by itself: Northmore installs it when it starts or the next time you close the window.

### What changed in 0.1.3
- **The full Northmore app, always current.** After you sign in, the Northmore window shows the same app as the website, so every improvement appears without reinstalling. You are signed in to it automatically.
- **Updates itself.** From this version on, Northmore checks for a newer signed version when it starts and every few hours. It installs at start-up or the next time you close the window, never in the middle of your work.
- **Tally keeps syncing in the background.** The Tally connector now lives in the tray: right-click the Northmore icon and choose **Tally connector** to see or change it.
- A short server or database hiccup no longer signs you out or stops the app with "Could not verify session".

Install this version once by hand, over 0.1.1 or 0.1.2. Your sign-in and data are kept. After that, updates arrive on their own.

### What changed in 0.1.2
- **Continue with Google, Apple or phone number.** These finish in your browser and then open Northmore signed in. Each one shows "Soon" until Northmore switches it on.
- Your email and password (your Northmore ID) still work as before.

To update, download and install over 0.1.1. Your sign-in and data are kept.

### What changed in 0.1.1
- The new Northmore S logo on the app icon, Start Menu, taskbar and sign-in screen.
- **Forgot password** and **Request access** on the sign-in screen now open the Northmore website in your browser. In 0.1.0 they did nothing.

This is a pilot build of Northmore for Windows. It is for selected businesses working with the Northmore team. It is not a general-availability release.

### Install
1. Download `Starlane-Setup-x64.exe` below, or use the Download button on the Northmore website.
2. Run it. It installs for your Windows user only, and no administrator rights are needed.
3. Open Northmore from the Start Menu and sign in.
4. Connect your business. On the computer that runs TallyPrime, choose TallyPrime. Otherwise, upload a CSV or Excel export.
5. Let Northmore scan your books.

`Starlane-x64.msi` is for IT-managed installs. `SHA256SUMS.txt` and `starlane-release.json` list each file's SHA-256.

### What's in it
- The Bridge, Scan, Watch, Missions, Simulate, Memory and Prepared, all from your own books.
- A Tally connection built in. It finds TallyPrime on this computer (ports 9000 to 9005) and only reads from it. It keeps syncing from the tray when the window is closed.
- Approvals with evidence. Actions wait for a person, and external messages are off.
- Settings › Diagnostics shows the app version, the service connection, sign-in, the Bridge, connectors and last sync. It also has **Copy diagnostics** and **Open logs** for support.

### Supported connectors
- TallyPrime on the same Windows computer, read-only.
- CSV and Excel invoice exports.
- Public data feeds (ECB exchange rates, USGS earthquakes).

Cloud accounting apps (QuickBooks, Zoho Books, Xero) are not available yet.

### Supported actions
- Prepare a reminder, a mission or a follow-up for your approval.
- Shadow runs show what would happen without sending anything.
- Northmore never marks a payment received, never changes an amount and never deletes records.

### Pilot warnings
- **The installer is not code-signed yet**, unless the release says otherwise. Windows SmartScreen may show "Windows protected your PC". To continue, choose **More info › Run anyway**. Check the SHA-256 first if you want to be sure the file is genuine.
- **The app cannot update itself** unless the release includes `latest.json`. To upgrade, download and run the newer installer over the old one. Your sign-in and Tally connection are kept.
- Windows 10 or 11, 64-bit only. There is no macOS or Linux app.
- The app needs internet access to reach the Northmore service. When it is offline, it says so and shows the last loaded data, marked as not live.
