// Ban phat hanh tren Windows khong mo kem cua so dong lenh
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod kho;
mod widget;

use serde_json::{json, Value};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_autostart::ManagerExt;
use tauri_plugin_notification::NotificationExt;

/// Tham so khi duoc he dieu hanh tu mo luc bat may: chi chay nen, khong hien cua so.
const HIDDEN: &str = "--an";

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn state_load(app: AppHandle) -> Value {
    kho::load(&app)
}

#[tauri::command]
fn state_save(app: AppHandle, window: WebviewWindow, key: String, value: Value) -> Result<(), String> {
    kho::save(&app, &key, &value)?;
    app.emit("state", json!({ "key": key, "value": value, "from": window.label() })).map_err(|e| e.to_string())
}

/// Mo cua so chinh dung cho nguoi dung vua bam tren widget.
#[tauri::command]
fn app_open(app: AppHandle, to: Value) -> Result<(), String> {
    show_main(&app);
    app.emit_to("main", "open", to).map_err(|e| e.to_string())
}

#[tauri::command]
fn app_ready(app: AppHandle) {
    if !std::env::args().any(|a| a == HIDDEN) {
        show_main(&app);
    }
}

#[tauri::command]
fn notify(app: AppHandle, title: String, body: String) -> Result<(), String> {
    app.notification().builder().title(title).body(body).show().map_err(|e| e.to_string())
}

#[tauri::command]
fn autostart_get(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

#[tauri::command]
fn autostart_set(app: AppHandle, on: bool) -> Result<(), String> {
    let launch = app.autolaunch();
    if on { launch.enable() } else { launch.disable() }.map_err(|e| e.to_string())
}

fn tray(app: &AppHandle) -> tauri::Result<()> {
    let widgets = Submenu::with_id(app, "widgets", "Thêm widget ra màn hình", true)?;
    for kind in widget::KINDS {
        widgets.append(&MenuItem::with_id(app, format!("add:{}", kind.id), kind.name, true, None::<&str>)?)?;
    }
    let menu = Menu::with_items(
        app,
        &[
            &MenuItem::with_id(app, "open", "Mở Lịch Nhà Nông", true, None::<&str>)?,
            &widgets,
            &MenuItem::with_id(app, "refresh", "Làm mới thời tiết", true, None::<&str>)?,
            &PredefinedMenuItem::separator(app)?,
            &MenuItem::with_id(app, "quit", "Thoát hẳn", true, None::<&str>)?,
        ],
    )?;
    let mut builder = TrayIconBuilder::with_id("tray")
        .tooltip("Lịch Nhà Nông")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = event {
                show_main(tray.app_handle());
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?;
    Ok(())
}

fn main() {
    let app = tauri::Builder::default()
        // Phai dang ky dau tien: mo app lan nua thi chi hien cua so dang co
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show_main(app)))
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, Some(vec![HIDDEN])))
        .plugin(tauri_plugin_notification::init())
        .manage(widget::Widgets::default())
        .invoke_handler(tauri::generate_handler![
            state_load, state_save, app_open, app_ready, notify, autostart_get, autostart_set,
            widget::widget_add, widget::widget_drag, widget::widget_kinds, widget::widget_menu
        ])
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_main(app),
            "refresh" => { let _ = app.emit_to("main", "refresh", ()); }
            "quit" => {
                widget::flush(app);
                app.exit(0);
            }
            id => widget::on_menu(app, id),
        })
        .setup(|app| {
            // Kich thuoc nhu man hinh dien thoai; hien ra sau khi trang ve xong de khong nhay trang
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Lịch Nhà Nông")
                .inner_size(420.0, 860.0)
                .min_inner_size(340.0, 520.0)
                .visible(false)
                .build()?;
            // Man hinh thap (laptop) thi thu cua so lai cho vua
            if let Ok(Some(monitor)) = window.primary_monitor() {
                let high = monitor.size().height as f64 / monitor.scale_factor() - 90.0;
                if high < 860.0 {
                    let _ = window.set_size(tauri::LogicalSize::new(420.0, high.max(520.0)));
                }
            }
            let _ = window.center();
            tray(app.handle())?;
            widget::start(app.handle());
            Ok(())
        })
        .on_window_event(|window, event| {
            if window.label() == "main" {
                // Dong cua so thi app van chay nen cho widget va thong bao
                if let WindowEvent::CloseRequested { api, .. } = event {
                    api.prevent_close();
                    let _ = window.hide();
                    let _ = window.emit("hidden", ());
                }
            } else {
                widget::on_event(window, event);
            }
        })
        .build(tauri::generate_context!())
        .expect("khong khoi dong duoc app");

    app.run(|app, event| match event {
        // Khong con cua so nao van chay nen; chi thoat khi chon "Thoat han"
        RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
        #[cfg(target_os = "macos")]
        RunEvent::Reopen { .. } => show_main(app),
        _ => { let _ = app; }
    });
}
