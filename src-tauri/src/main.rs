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
        INSERT OR IGNORE INTO workspace VALUES(1,0,NULL);
        CREATE TABLE IF NOT EXISTS recovery(
            revision INTEGER PRIMARY KEY, saved TEXT NOT NULL, payload TEXT NOT NULL);
        CREATE TRIGGER IF NOT EXISTS snapshot_before_update BEFORE UPDATE ON workspace
        WHEN OLD.payload IS NOT NULL BEGIN
            INSERT INTO recovery VALUES(OLD.revision,datetime('now'),OLD.payload);
            DELETE FROM recovery WHERE revision NOT IN
                (SELECT revision FROM recovery ORDER BY revision DESC LIMIT 10);
        END;").map_err(|e| e.to_string())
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
        .invoke_handler(tauri::generate_handler![load_workspace, save_workspace, list_recovery, read_recovery, export_backup, export_workbook])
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

#[tauri::command]
fn list_recovery(app: tauri::AppHandle) -> Result<Vec<(i64,String)>,String> {
    let db = database(&app)?;
    let mut stmt = db.prepare("SELECT revision,saved FROM recovery ORDER BY revision DESC")
        .map_err(|e| e.to_string())?;
    let rows = stmt.query_map([], |r| Ok((r.get(0)?,r.get(1)?))).map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>,_>>().map_err(|e| e.to_string())
}

#[tauri::command]
fn read_recovery(app: tauri::AppHandle, revision: i64) -> Result<String,String> {
    database(&app)?.query_row("SELECT payload FROM recovery WHERE revision=?1",
        [revision], |r| r.get(0)).map_err(|e| e.to_string())
}

#[tauri::command]
async fn export_backup(payload: String) -> Result<bool,String> {
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name("CaseFlow-backup.json").add_filter("JSON", &["json"])
        .save_file().await else { return Ok(false) };
    let path = file.path().with_extension("json");
    use std::io::Write;
    let mut out = std::fs::OpenOptions::new().write(true).create_new(true).open(path)
        .map_err(|e| format!("Choose a new backup filename. {e}"))?;
    out.write_all(payload.as_bytes()).and_then(|_| out.sync_all()).map_err(|e| e.to_string())?;
    Ok(true)
}

#[test]
fn retains_ten_previous_saves_and_can_undo_a_restore() {
    let db = Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    for i in 0..13 { write(&db,i,i.to_string()).unwrap(); }
    assert!(write(&db,0,"stale".into()).is_err());
    let range:(i64,i64,i64) = db.query_row(
        "SELECT COUNT(*),MIN(revision),MAX(revision) FROM recovery",[],
        |r| Ok((r.get(0)?,r.get(1)?,r.get(2)?))).unwrap();
    assert_eq!(range,(10,3,12));
    let old:String=db.query_row("SELECT payload FROM recovery WHERE revision=3",[],|r|r.get(0)).unwrap();
    write(&db,13,old).unwrap();
    let previous:String=db.query_row("SELECT payload FROM recovery WHERE revision=13",[],|r|r.get(0)).unwrap();
    assert_eq!(previous,"12");
}

#[tauri::command]
async fn export_workbook(request: tauri::ipc::Request<'_>) -> Result<bool, String> {
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        _ => return Err("Expected an Excel workbook".into()),
    };
    if !bytes.starts_with(b"PK\x03\x04") {
        return Err("Invalid workbook".into());
    }
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name("CaseFlow-reviewed.xlsx").add_filter("Excel", &["xlsx"])
        .save_file().await else { return Ok(false) };
    let path = file.path().with_extension("xlsx");
    save_new_workbook(&path, &bytes)?;
    Ok(true)
}

fn save_new_workbook(path: &std::path::Path, bytes: &[u8]) -> Result<(),String> {
    use std::io::Write;
    let mut file = std::fs::OpenOptions::new().create_new(true).write(true).open(path)
        .map_err(|e| format!("Choose a new workbook name. {e}"))?;
    file.write_all(bytes).and_then(|_| file.sync_all()).map_err(|e| e.to_string())?;
    drop(file);
    if std::fs::read(path).map_err(|e| e.to_string())? != bytes {
        return Err("Saved file verification failed".into());
    }
    Ok(())
}

#[test]
fn export_never_overwrites_existing_file() {
    let path=std::env::temp_dir().join(format!("caseflow-test-{}.xlsx",std::process::id()));
    save_new_workbook(&path,b"first").unwrap();
    assert!(save_new_workbook(&path,b"replacement").is_err());
    assert_eq!(std::fs::read(&path).unwrap(),b"first");
    std::fs::remove_file(path).unwrap();
}
