//! Widget tren man hinh: moi widget la mot cua so nho trong suot, khong vien, nam duoi cac cua so khac.
use crate::kho;
use serde::{Deserialize, Serialize};
use std::{sync::Mutex, thread, time::Duration};
use tauri::menu::{CheckMenuItem, Menu, MenuItem, PredefinedMenuItem};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window, WindowEvent};

pub struct Kind {
    pub id: &'static str,
    pub name: &'static str,
    size: (f64, f64),
    min: (f64, f64),
}

const fn kind(id: &'static str, name: &'static str, size: (f64, f64), min: (f64, f64)) -> Kind {
    Kind { id, name, size, min }
}

pub const KINDS: [Kind; 6] = [
    kind("thoitiet", "Thời tiết", (370.0, 184.0), (250.0, 120.0)),
    kind("lich", "Lịch âm dương", (370.0, 420.0), (250.0, 250.0)),
    kind("bloc", "Lịch bloc", (370.0, 640.0), (250.0, 320.0)),
    kind("nho", "Lịch bloc nhỏ", (176.0, 280.0), (130.0, 190.0)),
    kind("do", "Tờ lịch đỏ", (176.0, 280.0), (130.0, 190.0)),
    kind("anh", "Lịch ảnh nhỏ", (176.0, 280.0), (130.0, 190.0)),
];

#[derive(Clone, Serialize, Deserialize)]
struct Widget {
    id: u32,
    kind: String,
    /// Vi tri tinh bang diem anh that; None la chua dat, de he thong xep.
    at: Option<(i32, i32)>,
    size: (f64, f64),
    /// Luon noi tren cac cua so khac, thay vi nam duoi.
    #[serde(default)]
    top: bool,
}

impl Widget {
    fn label(&self) -> String {
        format!("w-{}-{}", self.kind, self.id)
    }
}

#[derive(Default)]
struct Inner {
    list: Vec<Widget>,
    dirty: bool,
}

#[derive(Default)]
pub struct Widgets(Mutex<Inner>);

fn with<R>(app: &AppHandle, run: impl FnOnce(&mut Inner) -> R) -> R {
    let state = app.state::<Widgets>();
    let mut inner = state.0.lock().unwrap_or_else(|e| e.into_inner());
    run(&mut inner)
}

/// Luu vi tri, kich thuoc neu co doi.
pub fn flush(app: &AppHandle) {
    let list = with(app, |w| std::mem::take(&mut w.dirty).then(|| w.list.clone()));
    if let Some(value) = list.and_then(|l| serde_json::to_value(l).ok()) {
        let _ = kho::write(app, "widgets", &value);
    }
}

/// Mo lai cac widget da dat, roi giu nhip: luu vi tri, dung lai widget bi mat, bao gio cho cac trang.
pub fn start(app: &AppHandle) {
    let saved = kho::read(app, "widgets").and_then(|v| serde_json::from_value(v).ok()).unwrap_or_default();
    with(app, |w| w.list = saved);
    let app = app.clone();
    thread::spawn(move || {
        for turn in 0u32.. {
            // Explorer khoi dong lai thi Windows dong luon cua so gan vao no, nen dung lai cai nao thieu
            let missing: Vec<_> = with(&app, |w| w.list.clone())
                .into_iter()
                .filter(|w| app.get_webview_window(&w.label()).is_none())
                .collect();
            for widget in missing {
                if let Err(error) = open(&app, &widget) {
                    eprintln!("Khong mo duoc widget {}: {error}", widget.label());
                }
            }
            flush(&app);
            // Trang nen bi trinh duyet ham dong ho nen nhip phut do Rust phat
            if turn % 10 == 0 {
                let _ = app.emit("tick", ());
            }
            thread::sleep(Duration::from_secs(2));
        }
    });
}

/// Vi tri con nam trong mot man hinh nao do khong (co the da rut man hinh phu).
fn visible(app: &AppHandle, (x, y): (i32, i32)) -> bool {
    app.available_monitors().unwrap_or_default().iter().any(|m| {
        let (p, s) = (m.position(), m.size());
        x > p.x - 100 && y > p.y - 50 && x < p.x + s.width as i32 - 60 && y < p.y + s.height as i32 - 60
    })
}

/// Cho trong dau tien, xep tu goc phai tren xuong roi sang trai.
fn place(app: &AppHandle, size: (f64, f64), own: u32) -> Option<(i32, i32)> {
    let monitor = app.primary_monitor().ok()??;
    let (scale, p, s) = (monitor.scale_factor(), *monitor.position(), *monitor.size());
    let px = |v: f64| (v * scale) as i32;
    let taken: Vec<_> = with(app, |w| w.list.clone()).into_iter().filter(|w| w.id != own)
        .filter_map(|w| w.at.map(|at| (at.0, at.1, px(w.size.0), px(w.size.1)))).collect();
    let (w, h, gap) = (px(size.0), px(size.1), px(12.0));
    let (right, bottom) = (p.x + s.width as i32 - gap, p.y + s.height as i32 - px(56.0));
    let mut x = right - w;
    while x >= p.x {
        let mut y = p.y + gap;
        while y + h <= bottom {
            match taken.iter().find(|t| x < t.0 + t.2 && x + w > t.0 && y < t.1 + t.3 && y + h > t.1) {
                None => return Some((x, y)),
                Some(t) => y = t.1 + t.3 + gap,
            }
        }
        x -= px(24.0);
    }
    Some((right - w, p.y + gap))
}

fn open(app: &AppHandle, widget: &Widget) -> tauri::Result<()> {
    let kind = KINDS.iter().find(|k| k.id == widget.kind).unwrap_or(&KINDS[0]);
    let window = WebviewWindowBuilder::new(app, widget.label(), WebviewUrl::App("widget.html".into()))
        .title(kind.name)
        .inner_size(widget.size.0, widget.size.1)
        .min_inner_size(kind.min.0, kind.min.1)
        .decorations(false)
        .transparent(true)
        .shadow(false)
        .skip_taskbar(true)
        .maximizable(false)
        .minimizable(false)
        .visible_on_all_workspaces(true)
        .focused(false)
        .visible(false)
        .build()?;
    if let Some((x, y)) = widget.at.filter(|at| visible(app, *at)).or_else(|| place(app, widget.size, widget.id)) {
        window.set_position(PhysicalPosition::new(x, y))?;
        moved(app, widget.id, (x, y));
    }
    layer(&window, widget.top)?;
    window.show()?;
    layer(&window, widget.top)
}

/// Nam sat man hinh nen, hoac noi tren moi cua so.
fn layer(window: &WebviewWindow, top: bool) -> tauri::Result<()> {
    window.set_always_on_bottom(!top)?;
    window.set_always_on_top(top)?;
    #[cfg(windows)]
    stick_to_desktop(window, !top)?;
    Ok(())
}

/// Nhan cua so nen (Progman) lam chu: bam Win+D thi widget van con tren man hinh.
#[cfg(windows)]
fn stick_to_desktop(window: &WebviewWindow, stick: bool) -> tauri::Result<()> {
    use windows_sys::Win32::UI::WindowsAndMessaging::{FindWindowW, SetWindowLongPtrW, GWLP_HWNDPARENT};
    let hwnd = window.hwnd()?.0 as isize;
    window.run_on_main_thread(move || unsafe {
        let name: Vec<u16> = "Progman\0".encode_utf16().collect();
        let desktop = if stick { FindWindowW(name.as_ptr(), std::ptr::null()) as isize } else { 0 };
        SetWindowLongPtrW(hwnd as _, GWLP_HWNDPARENT, desktop);
    })
}

fn moved(app: &AppHandle, id: u32, at: (i32, i32)) {
    with(app, |w| {
        if let Some(item) = w.list.iter_mut().find(|i| i.id == id) {
            if item.at != Some(at) {
                item.at = Some(at);
                w.dirty = true;
            }
        }
    });
}

fn id_of(label: &str) -> Option<u32> {
    label.strip_prefix("w-")?.rsplit('-').next()?.parse().ok()
}

pub fn on_event(window: &Window, event: &WindowEvent) {
    let Some(id) = id_of(window.label()) else { return };
    let app = window.app_handle();
    match event {
        // Cua so bi thu nho co toa do gia -32000
        WindowEvent::Moved(p) if p.x > -30000 => {
            // Luc vua tao, he thong bao vi tri tam truoc khi dat dung cho
            if window.is_visible().unwrap_or(false) {
                moved(app, id, (p.x, p.y));
            }
        }
        WindowEvent::Resized(size) if size.width > 0 && size.height > 0 => {
            if !window.is_visible().unwrap_or(false) {
                return;
            }
            let size = size.to_logical::<f64>(window.scale_factor().unwrap_or(1.0));
            with(app, |w| {
                if let Some(item) = w.list.iter_mut().find(|i| i.id == id) {
                    item.size = (size.width.round(), size.height.round());
                    w.dirty = true;
                }
            });
        }
        _ => {}
    }
}

fn add(app: &AppHandle, kind: &str) -> Result<(), String> {
    let kind = KINDS.iter().find(|k| k.id == kind).ok_or("Khong co loai widget nay")?;
    let widget = with(app, |w| {
        let id = w.list.iter().map(|i| i.id).max().unwrap_or(0) + 1;
        let widget = Widget { id, kind: kind.id.into(), at: None, size: kind.size, top: false };
        w.list.push(widget.clone());
        w.dirty = true;
        widget
    });
    let result = open(app, &widget).map_err(|e| e.to_string());
    if result.is_err() {
        with(app, |w| w.list.retain(|i| i.id != widget.id));
    }
    flush(app);
    let _ = app.emit("widgets", ());
    result
}

// async de chay ngoai luong chinh: tao cua so ngay trong luong chinh tren Windows se treo
#[tauri::command]
pub async fn widget_add(app: AppHandle, kind: String) -> Result<(), String> {
    add(&app, &kind)
}

/// Cac loai dang dat, de widget thoi tiet biet da co lich ben canh hay chua.
#[tauri::command]
pub fn widget_kinds(app: AppHandle) -> Vec<String> {
    with(&app, |w| w.list.iter().map(|i| i.kind.clone()).collect())
}

#[tauri::command]
pub fn widget_drag(window: WebviewWindow) -> Result<(), String> {
    window.start_dragging().map_err(|e| e.to_string())
}

/// Bam chuot phai len widget.
#[tauri::command]
pub async fn widget_menu(app: AppHandle, window: WebviewWindow) -> Result<(), String> {
    let id = id_of(window.label()).ok_or("Khong phai widget")?;
    let top = with(&app, |w| w.list.iter().any(|i| i.id == id && i.top));
    let build = || -> tauri::Result<()> {
        let menu = Menu::with_items(
            &app,
            &[
                &MenuItem::with_id(&app, "open", "Mở Lịch Nhà Nông", true, None::<&str>)?,
                &CheckMenuItem::with_id(&app, format!("top:{id}"), "Luôn nổi trên cửa sổ khác", true, top, None::<&str>)?,
                &MenuItem::with_id(&app, format!("size:{id}"), "Về kích thước ban đầu", true, None::<&str>)?,
                &PredefinedMenuItem::separator(&app)?,
                &MenuItem::with_id(&app, format!("remove:{id}"), "Gỡ widget này", true, None::<&str>)?,
            ],
        )?;
        window.popup_menu(&menu)
    };
    build().map_err(|e| e.to_string())
}

pub fn on_menu(app: &AppHandle, id: &str) {
    let Some((action, target)) = id.split_once(':') else { return };
    let (action, target, app) = (action.to_string(), target.to_string(), app.clone());
    thread::spawn(move || {
        if action == "add" {
            let _ = add(&app, &target);
            return;
        }
        let Ok(id) = target.parse::<u32>() else { return };
        let Some(widget) = with(&app, |w| w.list.iter().find(|i| i.id == id).cloned()) else { return };
        let window = app.get_webview_window(&widget.label());
        match action.as_str() {
            "remove" => {
                with(&app, |w| {
                    w.list.retain(|i| i.id != id);
                    w.dirty = true;
                });
                if let Some(window) = window {
                    let _ = window.destroy();
                }
                let _ = app.emit("widgets", ());
            }
            "top" => {
                with(&app, |w| {
                    if let Some(item) = w.list.iter_mut().find(|i| i.id == id) {
                        item.top = !item.top;
                        w.dirty = true;
                    }
                });
                if let Some(window) = window {
                    let _ = layer(&window, !widget.top);
                }
            }
            "size" => {
                if let (Some(window), Some(kind)) = (window, KINDS.iter().find(|k| k.id == widget.kind)) {
                    let _ = window.set_size(tauri::LogicalSize::new(kind.size.0, kind.size.1));
                }
            }
            _ => {}
        }
        flush(&app);
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn doc_so_tu_nhan() {
        assert_eq!(id_of("w-lich-12"), Some(12));
        assert_eq!(id_of("main"), None);
        let widget = Widget { id: 7, kind: "bloc".into(), at: None, size: (1.0, 1.0), top: false };
        assert_eq!(id_of(&widget.label()), Some(7));
    }
}
