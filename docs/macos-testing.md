# Testing Tunelet on a Mac

> **Status: beta, ready for testers.** The Mac version isn't ready for everyday use yet. The Mac build in v0.7.2 was replaced on 1 January 2027. If you downloaded it before then, download it again: the old one was broken, and the new one has the same name.

Thanks for testing! Expect some things not to work yet. Please note what happens at each step (a screenshot or a short screen recording helps a lot).

You need: a Mac with macOS 11 or newer and the **Spotify desktop app** installed. Spotify Premium is only needed for part 4.

## 1. Install

1. Download **[Tunelet for Mac](https://github.com/ShadowMonarch9099/tunelet/releases/download/v0.7.2/Tunelet_0.7.2_universal.dmg)** (one file for every Mac). Open it and drag **Tunelet** into **Applications**.
2. Open Tunelet from Applications. macOS will block it the first time, because the app isn't signed with a paid Apple developer account:
   - **macOS 15 (Sequoia) or newer:** click **Done**, then open **System Settings → Privacy & Security**, scroll down, and click **Open Anyway** next to Tunelet. Confirm with your password.
   - **Older macOS:** right-click Tunelet in Applications → **Open** → **Open**.
   - If it says the app **"is damaged"**, open **Terminal** and run: `xattr -cr /Applications/Tunelet.app`, then open it again.
3. A round bubble should appear in the middle of the screen. There should be **no Dock icon**, but there should be a Tunelet icon in the **menu bar** (top right).

**Had an older Tunelet?** Quit it (menu bar icon → Quit Tunelet), replace it in Applications, then run `tccutil reset AppleEvents com.tunelet.app` in Terminal so macOS asks about Spotify again.

## 2. Basics (no Spotify login needed)

Play a song in the Spotify app, then check each of these. Write down ✅ or ❌ with a note:

| # | Try this | Expected |
|---|---|---|
| 1 | Look at the bubble | macOS asks "Tunelet wants to control Spotify". Click **OK**. The bubble then shows the album art, spinning while it plays, with a progress ring |
| 2 | Right-click the bubble (two-finger click, and also Control-click) | Play / pause. The menu doesn't open |
| 3 | Rest the pointer on the bubble while another app is active | A play or pause symbol shows, then a tooltip with the song name |
| 4 | Click the bubble | A ring of buttons springs out around it. Each shows its name when you point at it |
| 5 | Close the menu: click the bubble, press Esc, or click another app | Each one folds the menu back into the bubble |
| 6 | Use ⏮ ▶ ⏭ in the ring | Previous / play-pause / next. The colours change to match each song |
| 7 | Type in Notes, right-click the bubble, and keep typing. Then open the menu, press Esc, and keep typing | Your words keep going into Notes, without clicking back into it |
| 8 | Drag the bubble around (closed, with the ring open, and by a card's title) | It follows the mouse smoothly and stays where you drop it |
| 9 | Open the menu with the bubble in each corner of the screen | Every button is on screen, and none overlap |
| 10 | Switch to another desktop (Space), a full-screen app, and a second screen if you have one | The bubble is still there and on top, at the right size |
| 11 | Open the ring → **Now playing**, and drag the progress bar | A card opens beside the bubble, and the song jumps to that spot |
| 12 | Open the ring → 🎤 **Lyrics**, then click a line | Lyrics follow the song, and it jumps to the line you clicked |
| 13 | Press **⌃⌥S** (Control + Option + S) twice | Hides, then shows the bubble |
| 14 | Press **⌃⌥P**, **⌃⌥→**, **⌃⌥←**. Then hold **⌃⌥→** | Play/pause, next, previous. Holding keeps skipping until you let go |
| 15 | Click the menu bar icon, then right-click it | A click hides or shows the bubble. A right-click opens a menu: Show / Hide, Search, Settings, Quit Tunelet |
| 16 | Hide the bubble, then open Tunelet from Applications again | The bubble comes back. This may not work on a Mac yet |
| 17 | Quit Spotify, then right-click the bubble | Spotify starts in the background (no window) and starts playing. This can take up to 25 seconds |
| 18 | Quit Tunelet and open it again | The bubble is where you left it |

## 3. Settings

Open the ring → ⚙:

| # | Try this | Expected |
|---|---|---|
| 19 | Click a shortcut and press new keys | The new keys work straight away |
| 20 | Give two actions the same keys, then click **Reset to defaults** | "Already used for another action." appears. Reset brings back all six |
| 21 | Move the **Opacity** slider | The bubble and cards fade together |
| 22 | Turn on **Open at login** and restart the Mac | Tunelet starts by itself |
| 23 | Also turn on **Start hidden** and restart | Tunelet starts without the bubble. **⌃⌥S** shows it |

## 4. Spotify features (needs Spotify Premium)

Follow the "Connect Spotify" steps in Tunelet's search card (create a Client ID at developer.spotify.com, as described there). Then:

| # | Try this | Expected |
|---|---|---|
| 24 | Press **⌃⌥F** and type a song, without clicking first. Press Return | Your typing goes into the search box, and the song plays |
| 25 | In search, use ↑ ↓, then Shift + Return | The song is added to the queue |
| 26 | Open **Playlists**, open one, and click a song | It plays, and carries on through the playlist |
| 27 | Click ❤, then press **⌃⌥L** | The song joins or leaves Liked Songs in Spotify |
| 28 | In Now playing: shuffle, and the volume slider | Spotify follows both |
| 29 | Under **Play on**, pick your phone | The music moves to the phone |
| 30 | Quit Tunelet and open it again | Spotify is still connected |

## 5. Send back

- Your macOS version (Apple menu → About This Mac) and whether it's an Apple Silicon (M1 or newer) or Intel Mac.
- The log file: in Finder, **Go → Go to Folder**, paste `~/Library/Logs/com.tunelet.app/` and send `tunelet.log`. If that folder doesn't exist, you have the old build: download it again.
- The ✅ / ❌ list with notes, and screenshots of anything that looks wrong.
