//! Now-playing state and transport controls, straight from the Spotify app.
//! Windows: the system media session API (what powers the media card in the
//! volume flyout). macOS: Spotify's AppleScript interface.
//! Neither needs a Spotify login, and both work with any Spotify account.

use serde::Serialize;
use std::sync::mpsc;

#[derive(Clone, Debug, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NowPlaying {
    /// False when Spotify isn't running or has no active session.
    pub available: bool,
    pub title: String,
    pub artist: String,
    pub album: String,
    pub playing: bool,
    /// Album cover as a data: URL.
    pub art: Option<String>,
    /// Two colors picked from the cover, as #rrggbb.
    pub colors: Option<[String; 2]>,
}

/// Playback position, sent separately (and often) so the large now-playing
/// payload with the cover image only goes out when something changes.
#[derive(Clone, Debug, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Timeline {
    pub position_ms: u64,
    pub duration_ms: u64,
    pub playing: bool,
}

pub enum Cmd {
    TogglePlay,
    Next,
    Previous,
    /// Jump to a position in the current song (Windows media controls).
    Seek(u64),
    /// Re-send the current state (used when the UI loads).
    Refresh,
    /// Spotify was just started: press play as soon as its session appears.
    PlayWhenReady,
}

/// Handle to the media worker thread, kept in Tauri state.
pub struct Media(mpsc::Sender<Cmd>);

impl Media {
    pub fn send(&self, cmd: Cmd) {
        let _ = self.0.send(cmd);
    }
}

#[cfg(windows)]
pub fn start(app: tauri::AppHandle) -> Media {
    let (tx, rx) = mpsc::channel();
    std::thread::Builder::new()
        .name("media".into())
        .spawn(move || win::run(app, rx))
        .expect("failed to start media thread");
    Media(tx)
}

#[cfg(target_os = "macos")]
pub fn start(app: tauri::AppHandle) -> Media {
    let (tx, rx) = mpsc::channel();
    std::thread::Builder::new()
        .name("media".into())
        .spawn(move || mac::run(app, rx))
        .expect("failed to start media thread");
    Media(tx)
}

#[cfg(not(any(windows, target_os = "macos")))]
pub fn start(_app: tauri::AppHandle) -> Media {
    let (tx, _rx) = mpsc::channel();
    Media(tx)
}

#[cfg(windows)]
mod win {
    use super::{Cmd, NowPlaying, Timeline};
    use base64::Engine;
    use std::{
        sync::mpsc::{Receiver, RecvTimeoutError},
        time::{Duration, Instant},
    };
    use tauri::{AppHandle, Emitter};
    use windows::{
        core::Result,
        Media::Control::{
            GlobalSystemMediaTransportControlsSession as Session,
            GlobalSystemMediaTransportControlsSessionManager as Manager,
            GlobalSystemMediaTransportControlsSessionPlaybackStatus as Status,
        },
        Storage::Streams::{DataReader, IRandomAccessStreamReference},
        Win32::System::WinRT::{RoInitialize, RO_INIT_MULTITHREADED},
    };

    /// How often the session is checked for changes.
    const POLL: Duration = Duration::from_millis(600);
    /// Spotify often publishes the new title before the new cover, so keep
    /// re-reading the cover for a few polls after a track change.
    const ART_RETRY_POLLS: u8 = 5;
    /// How long to wait for a freshly started Spotify before giving up.
    const WAKE_TIMEOUT: Duration = Duration::from_secs(25);

    struct Worker {
        manager: Option<Manager>,
        track_key: String,
        art: Option<String>,
        art_len: usize,
        colors: Option<[String; 2]>,
        art_polls_left: u8,
    }

    pub fn run(app: AppHandle, rx: Receiver<Cmd>) {
        unsafe {
            let _ = RoInitialize(RO_INIT_MULTITHREADED);
        }
        let mut w = Worker {
            manager: None,
            track_key: String::new(),
            art: None,
            art_len: 0,
            colors: None,
            art_polls_left: 0,
        };
        let mut last = NowPlaying::default();
        // Set while waiting for a just-launched Spotify to be ready to play.
        let mut play_by: Option<Instant> = None;

        loop {
            let mut force = false;
            match rx.recv_timeout(POLL) {
                Ok(Cmd::Refresh) => force = true,
                Ok(Cmd::PlayWhenReady) => {
                    play_by = Some(Instant::now() + WAKE_TIMEOUT);
                    let _ = app.emit("spotify-waking", true);
                }
                Ok(cmd) => {
                    if let Some(s) = w.spotify_session() {
                        let _ = control(&s, cmd);
                        // Give Spotify a moment to update its session.
                        std::thread::sleep(Duration::from_millis(120));
                    }
                }
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => break,
            }

            if let Some(deadline) = play_by {
                // Spotify registers its session a little after it starts, and
                // can refuse "play" for a moment after that; keep trying.
                let played = w.spotify_session().is_some_and(|s| {
                    let playing = s
                        .GetPlaybackInfo()
                        .and_then(|i| i.PlaybackStatus())
                        .is_ok_and(|st| st == Status::Playing);
                    playing || s.TryPlayAsync().and_then(|op| op.join()).unwrap_or(false)
                });
                if played || Instant::now() > deadline {
                    play_by = None;
                    let _ = app.emit("spotify-waking", false);
                    if !played {
                        let _ = app.emit("toast", "Spotify took too long to start. Try again.");
                    }
                }
            }

            let state = w.read().unwrap_or_default();
            if force || state != last {
                let _ = app.emit("now-playing", &state);
                last = state;
            }
            if let Some(t) = w.spotify_session().and_then(|s| timeline(&s).ok()) {
                let _ = app.emit("timeline", &t);
            }
        }
    }

    fn control(s: &Session, cmd: Cmd) -> Result<()> {
        match cmd {
            Cmd::TogglePlay => s.TryTogglePlayPauseAsync()?.join()?,
            Cmd::Next => s.TrySkipNextAsync()?.join()?,
            Cmd::Previous => s.TrySkipPreviousAsync()?.join()?,
            Cmd::Seek(ms) => s.TryChangePlaybackPositionAsync(ms as i64 * 10_000)?.join()?,
            Cmd::Refresh | Cmd::PlayWhenReady => true,
        };
        Ok(())
    }

    /// Current time in Windows' 100-ns ticks since 1601 (the DateTime epoch).
    fn now_ticks() -> i64 {
        let unix = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default();
        (unix.as_nanos() / 100) as i64 + 116_444_736_000_000_000
    }

    fn timeline(s: &Session) -> Result<Timeline> {
        let t = s.GetTimelineProperties()?;
        let playing = s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;
        let end = t.EndTime()?.Duration.max(0);
        let mut pos = t.Position()?.Duration;
        // Apps update the position only now and then; extrapolate while playing.
        if playing {
            let elapsed = now_ticks() - t.LastUpdatedTime()?.UniversalTime;
            if elapsed > 0 {
                pos += elapsed;
            }
        }
        let pos = pos.clamp(0, end.max(0));
        Ok(Timeline {
            position_ms: (pos / 10_000) as u64,
            duration_ms: (end / 10_000) as u64,
            playing,
        })
    }

    impl Worker {
        fn spotify_session(&mut self) -> Option<Session> {
            if self.manager.is_none() {
                self.manager = Manager::RequestAsync().ok()?.join().ok();
            }
            let sessions = self.manager.as_ref()?.GetSessions().ok()?;
            sessions.into_iter().find(|s| {
                s.SourceAppUserModelId()
                    .map(|id| id.to_string().to_lowercase().contains("spotify"))
                    .unwrap_or(false)
            })
        }

        fn read(&mut self) -> Result<NowPlaying> {
            let Some(s) = self.spotify_session() else {
                return Ok(NowPlaying::default());
            };
            let props = s.TryGetMediaPropertiesAsync()?.join()?;
            let title = props.Title()?.to_string();
            let artist = props.Artist()?.to_string();
            let album = props.AlbumTitle()?.to_string();
            let playing = s.GetPlaybackInfo()?.PlaybackStatus()? == Status::Playing;

            let key = format!("{title}\u{1}{artist}\u{1}{album}");
            if key != self.track_key {
                self.track_key = key;
                self.art_polls_left = ART_RETRY_POLLS;
            }
            if self.art_polls_left > 0 {
                self.art_polls_left -= 1;
                if let Ok(bytes) = props.Thumbnail().and_then(|t| read_bytes(&t)) {
                    if !bytes.is_empty() && bytes.len() != self.art_len {
                        self.art_len = bytes.len();
                        self.colors = crate::colors::extract(&bytes);
                        self.art = Some(format!(
                            "data:{};base64,{}",
                            sniff_mime(&bytes),
                            base64::engine::general_purpose::STANDARD.encode(&bytes)
                        ));
                    }
                }
            }

            Ok(NowPlaying {
                available: !title.is_empty(),
                title,
                artist,
                album,
                playing,
                art: self.art.clone(),
                colors: self.colors.clone(),
            })
        }
    }

    fn read_bytes(r: &IRandomAccessStreamReference) -> Result<Vec<u8>> {
        let stream = r.OpenReadAsync()?.join()?;
        let size = stream.Size()? as u32;
        let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0)?)?;
        reader.LoadAsync(size)?.join()?;
        let mut buf = vec![0u8; size as usize];
        reader.ReadBytes(&mut buf)?;
        Ok(buf)
    }

    fn sniff_mime(b: &[u8]) -> &'static str {
        if b.starts_with(&[0x89, b'P', b'N', b'G']) { "image/png" } else { "image/jpeg" }
    }
}

/// macOS: asks the Spotify app over AppleScript (`osascript`). The first time,
/// macOS asks whether Tunelet may control Spotify.
#[cfg(target_os = "macos")]
mod mac {
    use super::{Cmd, NowPlaying, Timeline};
    use base64::Engine;
    use std::{
        process::Command,
        sync::mpsc::{Receiver, RecvTimeoutError},
        time::{Duration, Instant},
    };
    use tauri::{AppHandle, Emitter};

    const POLL: Duration = Duration::from_millis(800);
    /// How long to wait for a freshly started Spotify before giving up.
    const WAKE_TIMEOUT: Duration = Duration::from_secs(25);

    /// Fields come back separated by tabs. Only run while Spotify is running
    /// (`tell` would launch it). Mind the names: `st` is a reserved word.
    const READ: &str = r#"tell application "Spotify"
  if player state is stopped then return "stopped"
  set playState to "paused"
  if player state is playing then set playState to "playing"
  set theTrack to current track
  return playState & tab & (name of theTrack) & tab & (artist of theTrack) & tab & (album of theTrack) & tab & ((duration of theTrack) as string) & tab & ((player position) as string) & tab & (artwork url of theTrack)
end tell"#;

    /// macOS's "not allowed to send Apple events" error.
    const DENIED: &str = "-1743";

    /// Runs scripts, remembering whether macOS lets us control Spotify.
    struct Script {
        app: AppHandle,
        blocked: bool,
        last_error: String,
    }

    impl Script {
        fn run(&mut self, script: &str) -> Option<String> {
            if !crate::launcher::is_running() {
                return None;
            }
            let out = match Command::new("/usr/bin/osascript").args(["-e", script]).output() {
                Ok(out) => out,
                Err(e) => {
                    self.report(e.to_string());
                    return None;
                }
            };
            if out.status.success() {
                self.report(String::new());
                return Some(String::from_utf8_lossy(&out.stdout).trim_end_matches(['\r', '\n']).to_string());
            }
            self.report(String::from_utf8_lossy(&out.stderr).trim().to_string());
            None
        }

        /// Logs an error once, and tells the UI when permission is lost or granted.
        fn report(&mut self, error: String) {
            let blocked = error.contains(DENIED);
            if blocked != self.blocked {
                self.blocked = blocked;
                self.emit_blocked();
            }
            if error != self.last_error {
                if !error.is_empty() {
                    crate::macos::log(&format!("spotify: {error}"));
                }
                self.last_error = error;
            }
        }

        fn emit_blocked(&self) {
            let _ = self.app.emit("spotify-blocked", self.blocked);
        }

        fn tell(&mut self, command: &str) {
            if self.blocked {
                // Pressing a button is the moment to show where the switch is.
                let _ = Command::new("/usr/bin/open")
                    .arg("x-apple.systempreferences:com.apple.preference.security?Privacy_Automation")
                    .status();
            }
            self.run(&format!(r#"tell application "Spotify" to {command}"#));
        }
    }

    /// AppleScript numbers use the system's decimal separator ("12,5" in many locales).
    fn num(s: &str) -> f64 {
        s.trim().replace(',', ".").parse().unwrap_or(0.0)
    }

    struct Snap {
        playing: bool,
        title: String,
        artist: String,
        album: String,
        duration_ms: u64,
        position_ms: u64,
        art_url: String,
    }

    fn read(script: &mut Script) -> Option<Snap> {
        let out = script.run(READ)?;
        let f: Vec<&str> = out.split('\t').collect();
        if f.len() < 7 {
            return None; // "stopped"
        }
        Some(Snap {
            playing: f[0] == "playing",
            title: f[1].to_string(),
            artist: f[2].to_string(),
            album: f[3].to_string(),
            duration_ms: num(f[4]) as u64,
            position_ms: (num(f[5]) * 1000.0) as u64,
            art_url: f[6].to_string(),
        })
    }

    /// Cover image as a data: URL, plus its colors.
    fn fetch_art(url: &str) -> Option<(String, Option<[String; 2]>)> {
        if url.is_empty() {
            return None;
        }
        let bytes = tauri::async_runtime::block_on(async {
            let c = reqwest::Client::builder()
                .connect_timeout(crate::settings::CONNECT_TIMEOUT)
                .timeout(Duration::from_secs(15))
                .build()
                .ok()?;
            c.get(url).send().await.ok()?.bytes().await.ok()
        })?;
        let mime = if bytes.starts_with(&[0x89, b'P', b'N', b'G']) { "image/png" } else { "image/jpeg" };
        let data = format!("data:{mime};base64,{}", base64::engine::general_purpose::STANDARD.encode(&bytes));
        Some((data, crate::colors::extract(&bytes)))
    }

    pub fn run(app: AppHandle, rx: Receiver<Cmd>) {
        let mut script = Script { app: app.clone(), blocked: false, last_error: String::new() };
        let mut last = NowPlaying::default();
        let mut art_url = String::new();
        let mut art: Option<(String, Option<[String; 2]>)> = None;
        let mut play_by: Option<Instant> = None;

        loop {
            let mut force = false;
            match rx.recv_timeout(POLL) {
                Ok(Cmd::Refresh) => {
                    force = true;
                    script.emit_blocked();
                }
                Ok(Cmd::PlayWhenReady) => {
                    play_by = Some(Instant::now() + WAKE_TIMEOUT);
                    let _ = app.emit("spotify-waking", true);
                }
                Ok(Cmd::TogglePlay) => script.tell("playpause"),
                Ok(Cmd::Next) => script.tell("next track"),
                Ok(Cmd::Previous) => script.tell("previous track"),
                Ok(Cmd::Seek(ms)) => script.tell(&format!("set player position to {}", ms as f64 / 1000.0)),
                Err(RecvTimeoutError::Timeout) => {}
                Err(RecvTimeoutError::Disconnected) => break,
            }

            let snap = read(&mut script);

            if let Some(deadline) = play_by {
                // Spotify was just started: press play once it's ready.
                let playing = snap.as_ref().is_some_and(|s| s.playing);
                if !playing && !script.blocked {
                    script.tell("play");
                }
                if playing || script.blocked || Instant::now() > deadline {
                    play_by = None;
                    let _ = app.emit("spotify-waking", false);
                    if !playing && !script.blocked {
                        let _ = app.emit("toast", "Spotify took too long to start. Try again.");
                    }
                }
            }

            let state = match &snap {
                Some(s) => {
                    if s.art_url != art_url {
                        art_url = s.art_url.clone();
                        art = fetch_art(&art_url);
                    }
                    NowPlaying {
                        available: true,
                        title: s.title.clone(),
                        artist: s.artist.clone(),
                        album: s.album.clone(),
                        playing: s.playing,
                        art: art.as_ref().map(|a| a.0.clone()),
                        colors: art.as_ref().and_then(|a| a.1.clone()),
                    }
                }
                None => NowPlaying::default(),
            };
            if force || state != last {
                let _ = app.emit("now-playing", &state);
                last = state;
            }
            if let Some(s) = &snap {
                let _ = app.emit(
                    "timeline",
                    &Timeline { position_ms: s.position_ms.min(s.duration_ms), duration_ms: s.duration_ms, playing: s.playing },
                );
            }
        }
    }
}
