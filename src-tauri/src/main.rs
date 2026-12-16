#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
use rusqlite::{params, Connection};
use tauri::Manager;

fn database(app: &tauri::AppHandle) -> Result<Connection, String> {
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let db = Connection::open(dir.join("preview.sqlite")).map_err(|e| e.to_string())?;
    init(&db)?;
    Ok(db)
}

fn init(db: &Connection) -> Result<(), String> {
    db.execute_batch("CREATE TABLE IF NOT EXISTS workspace(
        id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT);
        INSERT OR IGNORE INTO workspace VALUES(1,0,NULL);").map_err(|e| e.to_string())
}

#[tauri::command]
fn load_workspace(app: tauri::AppHandle) -> Result<(i64, Option<String>), String> {
    database(&app)?.query_row("SELECT revision,payload FROM workspace WHERE id=1", [],
        |r| Ok((r.get(0)?, r.get(1)?))).map_err(|e| e.to_string())
}

fn write(db: &Connection, revision: i64, payload: String) -> Result<(), String> {
    let count = db.execute("UPDATE workspace SET revision=revision+1,payload=?1
        WHERE id=1 AND revision=?2", params![payload, revision]).map_err(|e| e.to_string())?;
    if count != 1 {
        return Err("Another window saved changes. Copy your edits and reopen CaseFlow.".into());
    }
    Ok(())
}

#[tauri::command]
fn save_workspace(app: tauri::AppHandle, revision: i64, payload: String) -> Result<(), String> {
    write(&database(&app)?, revision, payload)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![load_workspace, save_workspace])
        .run(tauri::generate_context!())
        .expect("Unable to launch CaseFlow");
}

#[test]
fn stale_window_cannot_replace_saved_data() {
    let db = Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    write(&db, 0, "first".into()).unwrap();
    init(&db).unwrap();
    assert!(write(&db, 0, "stale".into()).is_err());
    let saved: String = db.query_row("SELECT payload FROM workspace", [], |r| r.get(0)).unwrap();
    assert_eq!(saved, "first");
}
