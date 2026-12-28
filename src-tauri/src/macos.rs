//! macOS window behaviour and a small log file.
//!
//! The widget has to take clicks while you're typing in another app, and take
//! the keyboard (for search) without making Tunelet the active app. A normal
//! window can't do either: macOS swallows clicks on a window that can't become
//! "key", and activating the app pulls focus away for good. A non-activating
//! panel (what Spotlight-style apps use) can do both, so the window Tauri made
//! is turned into one at startup.
//!
//! Everything here touches AppKit, so it always runs on the main thread.

use objc2::{
    define_class, msg_send, sel, ClassType, MainThreadMarker, MainThreadOnly,
    runtime::AnyObject,
};
use objc2_app_kit::{
    NSFloatingWindowLevel, NSPanel, NSResponder, NSScreen, NSWindow, NSWindowCollectionBehavior, NSWindowStyleMask,
};
use objc2_foundation::{NSPoint, NSRect, NSSize};
use std::{
    io::Write,
    sync::{
        atomic::{AtomicBool, Ordering},
        OnceLock,
    },
};
use tauri::{AppHandle, Manager, WebviewWindow};

/// Whether the widget may take the keyboard right now (a menu or card is open).
static INTERACTIVE: AtomicBool = AtomicBool::new(false);

define_class!(
    // SAFETY: NSPanel has no subclassing requirements, and no ivars are added.
    #[unsafe(super(NSPanel))]
    #[thread_kind = MainThreadOnly]
    #[name = "TuneletPanel"]
    struct TuneletPanel;

    impl TuneletPanel {
        #[unsafe(method(canBecomeKeyWindow))]
        fn can_become_key_window(&self) -> bool {
            INTERACTIVE.load(Ordering::Relaxed)
        }

        #[unsafe(method(canBecomeMainWindow))]
        fn can_become_main_window(&self) -> bool {
            false
        }
    }
);

/// Runs `f` with the native window on the main thread (right away if already there).
fn with_window(w: &WebviewWindow, f: impl FnOnce(&NSWindow, MainThreadMarker) + Send + 'static) {
    let win = w.clone();
    let _ = w.run_on_main_thread(move || {
        let Some(mtm) = MainThreadMarker::new() else { return };
        let Ok(ptr) = win.ns_window() else { return };
        // SAFETY: Tauri's window is a live NSWindow, and this is the main thread.
        if let Some(ns) = unsafe { ptr.cast::<NSWindow>().as_ref() } {
            f(ns, mtm);
        }
    });
}

/// Turns the window into a non-activating panel. Call once, from `setup`.
pub fn init(w: &WebviewWindow) {
    with_window(w, |ns, _| {
        let obj: &AnyObject = ns.as_ref();
        let (old, new) = (obj.class(), TuneletPanel::class());
        // The panel class must fit in the memory of the object it takes over.
        if new.instance_size() > old.instance_size() {
            log(&format!("panel: {} is too small to convert", old.name().to_string_lossy()));
            return;
        }
        // SAFETY: NSPanel extends NSWindow without extra storage (checked above).
        unsafe { objc2::ffi::object_setClass(ns as *const NSWindow as *mut AnyObject, new) };

        ns.setStyleMask(ns.styleMask() | NSWindowStyleMask::NonactivatingPanel);
        // AppKit only tells the window server "clicks don't activate" when a
        // panel is created, not when the style changes later, so tell it here.
        if obj.class().responds_to(sel!(_setPreventsActivation:)) {
            let _: () = unsafe { msg_send![ns, _setPreventsActivation: true] };
        }
        // Panels hide when their app isn't active, and Tunelet never is.
        ns.setHidesOnDeactivate(false);
        ns.setLevel(NSFloatingWindowLevel);
        // On every desktop (Space), over full-screen apps, and not in window cycling.
        ns.setCollectionBehavior(
            NSWindowCollectionBehavior::CanJoinAllSpaces
                | NSWindowCollectionBehavior::FullScreenAuxiliary
                | NSWindowCollectionBehavior::Stationary
                | NSWindowCollectionBehavior::IgnoresCycle,
        );
        log("panel: ready");
    });
}

/// `true`: take the keyboard (the app you're in stays active).
/// `false`: never take it, and hand it back if we have it.
pub fn set_interactive(w: &WebviewWindow, interactive: bool) {
    INTERACTIVE.store(interactive, Ordering::Relaxed);
    with_window(w, move |ns, _| {
        if interactive {
            ns.makeKeyAndOrderFront(None);
        } else if ns.isKeyWindow() {
            // Leaving the screen for an instant is what makes macOS return the
            // keyboard to the window you were typing in.
            ns.orderOut(None);
            ns.orderFrontRegardless();
        }
    });
    if interactive {
        // Key presses go to the page, even when nothing in it was clicked yet
        // (search opened with the hotkey).
        let _ = w.with_webview(|view| {
            // SAFETY: the web view is a live NSView, and this runs on the main thread.
            if let Some(view) = unsafe { view.inner().cast::<objc2_app_kit::NSView>().as_ref() } {
                if let Some(window) = view.window() {
                    let responder: &NSResponder = view;
                    window.makeFirstResponder(Some(responder));
                }
            }
        });
    }
}

pub fn show_no_activate(w: &WebviewWindow) {
    with_window(w, |ns, _| ns.orderFrontRegardless());
}

pub fn hide(w: &WebviewWindow) {
    with_window(w, |ns, _| ns.orderOut(None));
}

pub fn is_visible(w: &WebviewWindow) -> bool {
    w.is_visible().unwrap_or(false)
}

/// Move and resize in one step, so content never jumps. In points, measured
/// from the top left of the main screen (macOS itself measures from the bottom).
pub fn set_bounds(w: &WebviewWindow, x: f64, y: f64, width: f64, height: f64) {
    with_window(w, move |ns, mtm| {
        let Some(main) = NSScreen::screens(mtm).firstObject() else { return };
        let bottom = main.frame().size.height - y - height;
        ns.setFrame_display(NSRect::new(NSPoint::new(x, bottom), NSSize::new(width, height)), true);
    });
}

// ---- log ---------------------------------------------------------------------

static LOG: OnceLock<std::path::PathBuf> = OnceLock::new();

/// Starts a fresh log: ~/Library/Logs/com.tunelet.app/tunelet.log
pub fn init_log(app: &AppHandle) {
    let Ok(dir) = app.path().app_log_dir() else { return };
    let _ = std::fs::create_dir_all(&dir);
    let file = dir.join("tunelet.log");
    let _ = std::fs::write(&file, "");
    let _ = LOG.set(file);
    log(&format!("Tunelet {} ({})", app.package_info().version, std::env::consts::ARCH));
}

pub fn log(msg: &str) {
    eprintln!("{msg}");
    let Some(path) = LOG.get() else { return };
    if let Ok(mut f) = std::fs::OpenOptions::new().append(true).open(path) {
        let _ = writeln!(f, "{msg}");
    }
}
