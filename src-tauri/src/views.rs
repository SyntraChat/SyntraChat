use std::{
    collections::HashMap,
    sync::{Mutex, atomic::AtomicBool},
};
use tauri::{AppHandle, Emitter, EventTarget, LogicalPosition, LogicalSize, Manager, Rect, Window};
use uuid::Uuid;

#[derive(Default)]
pub struct Workspace {
    pub active: Mutex<Option<Uuid>>,
    pub horizontal_tabs: Mutex<bool>,
    pub loads: Mutex<HashMap<Uuid, LoadState>>,
    pub tray_available: AtomicBool,
    pub desktop_error: Mutex<Option<String>>,
    pub restore_attempted: AtomicBool,
}

#[derive(Clone, Debug, serde::Serialize)]
pub struct LoadState {
    pub state: String,
    pub message: Option<String>,
}

impl LoadState {
    fn update(&mut self, state: &str, message: Option<String>) -> bool {
        // The original page may finish after its cross-origin redirect was rejected.
        if self.state == "blocked" && state == "loaded" {
            return false;
        }
        self.state = state.into();
        self.message = message;
        true
    }
}

pub fn load_state(app: &AppHandle, id: Uuid, state: &str, message: Option<String>) {
    if let Ok(mut loads) = app.state::<Workspace>().loads.lock() {
        let current = loads.entry(id).or_insert_with(|| LoadState {
            state: String::new(),
            message: None,
        });
        if !current.update(state, message) {
            return;
        }
    }
    let _ = app.emit_to(
        EventTarget::Webview {
            label: "main".into(),
        },
        "workspace-updated",
        (),
    );
}

pub fn content_size(width: f64, height: f64, horizontal: bool) -> LogicalSize<f64> {
    let (left, top) = if horizontal {
        (0.0, 84.0)
    } else {
        (56.0, 42.0)
    };
    LogicalSize::new((width - left).max(1.0), (height - top).max(1.0))
}

pub fn bounds(window: &Window) -> tauri::Result<Rect> {
    let size = window
        .inner_size()?
        .to_logical::<f64>(window.scale_factor()?);
    let horizontal = *window
        .state::<Workspace>()
        .horizontal_tabs
        .lock()
        .map_err(|_| tauri::Error::Io(std::io::Error::other("Workspace lock failed")))?;
    Ok(Rect {
        position: if horizontal {
            LogicalPosition::new(0.0, 84.0)
        } else {
            LogicalPosition::new(56.0, 42.0)
        }
        .into(),
        size: content_size(size.width, size.height, horizontal).into(),
    })
}

pub fn resize(window: &Window) -> tauri::Result<()> {
    let rect = bounds(window)?;
    for view in window.webviews() {
        if view.label().starts_with("account-") {
            view.set_bounds(rect)?;
        }
    }
    Ok(())
}

pub fn set_visible(app: &AppHandle, visible: bool) -> Result<(), String> {
    let active = *app
        .state::<Workspace>()
        .active
        .lock()
        .map_err(|_| "Workspace lock failed")?;
    let selected = active.map(|id| format!("account-{id}"));
    for (label, view) in app.webviews() {
        if label.starts_with("account-") {
            if visible && selected.as_deref() == Some(label.as_str()) {
                view.show().map_err(|e| e.to_string())?;
            } else {
                view.hide().map_err(|e| e.to_string())?;
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn late_page_finish_keeps_blocked_warning_until_a_new_load_starts() {
        let mut state = LoadState {
            state: "loading".into(),
            message: None,
        };
        assert!(state.update("blocked", Some("Different origin".into())));
        assert!(!state.update("loaded", None));
        assert_eq!(state.state, "blocked");
        assert_eq!(state.message.as_deref(), Some("Different origin"));
        assert!(state.update("loading", None));
        assert!(state.message.is_none());
        assert!(state.update("loaded", None));
        assert_eq!(state.state, "loaded");
    }
    #[test]
    fn content_leaves_rail_and_toolbar_visible_at_every_size() {
        assert_eq!(
            content_size(1180.0, 800.0, false),
            LogicalSize::new(1124.0, 758.0)
        );
        assert_eq!(
            content_size(760.0, 560.0, false),
            LogicalSize::new(704.0, 518.0)
        );
        assert_eq!(
            content_size(1180.0, 800.0, true),
            LogicalSize::new(1180.0, 716.0)
        );
        assert_eq!(content_size(0.0, 0.0, true), LogicalSize::new(1.0, 1.0));
    }
}
