//! Luu cai dat va du lieu: moi khoa mot tep JSON trong thu muc du lieu cua app.
use serde_json::{Map, Value};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager};

const KEYS: [&str; 8] = ["settings", "events", "places", "place", "forecasts", "sent", "photo", "started"];

fn file(app: &AppHandle, key: &str) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join(format!("{key}.json")))
}

pub fn read(app: &AppHandle, key: &str) -> Option<Value> {
    serde_json::from_slice(&fs::read(file(app, key).ok()?).ok()?).ok()
}

/// Ghi ra tep tam roi doi ten, mat dien giua chung cung khong hong du lieu cu.
pub fn write(app: &AppHandle, key: &str, value: &Value) -> Result<(), String> {
    let path = file(app, key)?;
    let temp = path.with_extension("tmp");
    fs::write(&temp, serde_json::to_vec(value).map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    fs::rename(&temp, &path).map_err(|e| e.to_string())
}

pub fn load(app: &AppHandle) -> Value {
    Value::Object(KEYS.iter().filter_map(|k| Some((k.to_string(), read(app, k)?))).collect::<Map<_, _>>())
}

pub fn save(app: &AppHandle, key: &str, value: &Value) -> Result<(), String> {
    if !KEYS.contains(&key) {
        return Err(format!("Khoa la: {key}"));
    }
    write(app, key, value)
}
