#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]
mod folder;
mod licence;
use rusqlite::{params, Connection};
use tauri::Manager;

fn database(app: &tauri::AppHandle) -> Result<Connection, String> {
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let db = Connection::open(dir.join("preview.sqlite")).map_err(|e| e.to_string())?;
    let version:i64=db.query_row("PRAGMA user_version",[],|r|r.get(0)).map_err(|e|e.to_string())?;
    if version>1 {return Err("This database requires a newer version of CaseFlow.".into())}
    if version==0 {
        let existing:bool=db.query_row("SELECT EXISTS(SELECT 1 FROM sqlite_master WHERE type='table' AND name='workspace')",[],|r|r.get(0)).map_err(|e|e.to_string())?;
        if existing {
            let path=app.path().app_local_data_dir().map_err(|e|e.to_string())?;
            let backup=tempfile::Builder::new().prefix("Before-094-").suffix(".sqlite").tempfile_in(path).map_err(|e|e.to_string())?;
            let temp=backup.into_temp_path();
            db.execute("VACUUM INTO ?1",[temp.to_string_lossy().into_owned()]).map_err(|e|format!("Could not back up before upgrade: {e}"))?;
            let check=Connection::open_with_flags(&temp,rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY).map_err(|e|e.to_string())?;
            let result:String=check.query_row("PRAGMA quick_check",[],|r|r.get(0)).map_err(|e|e.to_string())?;
            if result!="ok"{return Err("Upgrade backup failed verification".into())}
            drop(check);
            temp.keep().map_err(|e|e.to_string())?;
        }
        init(&db)?;
    }
    Ok(db)
}

fn init(db: &Connection) -> Result<(), String> {
    db.execute_batch("BEGIN IMMEDIATE;
        CREATE TABLE IF NOT EXISTS activation(id INTEGER PRIMARY KEY CHECK(id=1),token TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS workspace(
        id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT);
        INSERT OR IGNORE INTO workspace VALUES(1,0,NULL);
        CREATE TABLE IF NOT EXISTS recovery(
            revision INTEGER PRIMARY KEY, saved TEXT NOT NULL, payload TEXT NOT NULL);
        CREATE TRIGGER IF NOT EXISTS snapshot_before_update BEFORE UPDATE ON workspace
        WHEN OLD.payload IS NOT NULL BEGIN
            INSERT INTO recovery VALUES(OLD.revision,datetime('now'),OLD.payload);
            DELETE FROM recovery WHERE revision NOT IN
                (SELECT revision FROM recovery ORDER BY revision DESC LIMIT 10);
        END; PRAGMA user_version=1; COMMIT;").map_err(|e| e.to_string())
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
    licence::require(&app)?;
    write(&database(&app)?, revision, payload)
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![folder::open_linked_location, folder::read_linked_workbook, licence::licence_status, licence::activate, save_report, request_quote, load_workspace, save_workspace, list_recovery, read_recovery, export_backup, pick_workbook, export_workbook, folder::workbook_info, folder::update_local_workbook])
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

use std::path::{Path, PathBuf};
use std::sync::Mutex;

static SOURCE: Mutex<Option<PathBuf>> = Mutex::new(None);

#[tauri::command]
async fn pick_workbook(app: tauri::AppHandle) -> Result<tauri::ipc::Response, String> {
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    let pref = dir.join("last-workbook.txt");
    let mut picker = rfd::AsyncFileDialog::new().add_filter("Excel", &["xlsx"]);
    if let Ok(last) = std::fs::read_to_string(&pref) {
        let path = Path::new(&last);
        if let Some(parent) = path.parent() {
            picker = picker.set_directory(parent);
        }
        if let Some(name) = path.file_name() {
            picker = picker.set_file_name(name.to_string_lossy().to_string());
        }
    }
    let Some(file) = picker.pick_file().await else {
        return Ok(tauri::ipc::Response::new(Vec::<u8>::new()));
    };
    let path = file.path();
    let source = std::fs::read(path).map_err(|e| e.to_string())?;
    if !source.starts_with(b"PK") { return Err("Select an XLSX workbook".into()); }
    *SOURCE.lock().map_err(|e| e.to_string())? = Some(path.to_owned());
    let _ = std::fs::write(pref, path.to_string_lossy().as_bytes());
    Ok(tauri::ipc::Response::new(source))
}

#[tauri::command]
async fn export_workbook(app:tauri::AppHandle,request: tauri::ipc::Request<'_>) -> Result<bool, String> {
    licence::require(&app)?;
    let packet = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) if bytes.len() >= 4 => bytes.clone(),
        _ => return Err("Expected workbook data".into()),
    };
    let len = u32::from_le_bytes(packet[..4].try_into().unwrap()) as usize;
    if len > packet.len()-4 { return Err("Incomplete workbook".into()); }
    let (source, output) = packet[4..].split_at(len);
    if !output.starts_with(b"PK") { return Err("Invalid export".into()); }
    let original = SOURCE.lock().map_err(|e|e.to_string())?.clone()
        .ok_or("Compare the workbook first")?;
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name("CaseFlow-reviewed.xlsx").add_filter("Excel", &["xlsx"])
        .save_file().await else { return Ok(false) };
    let path = file.path().with_extension("xlsx");
    save_pair(&original, &path, source, output)?;
    Ok(true)
}

fn save_pair(original: &Path, path: &Path, source: &[u8], output: &[u8]) -> Result<(),String> {
    if std::fs::read(original).map_err(|e|e.to_string())? != source {
        return Err("Workbook changed after comparison. Compare again.".into());
    }
    if path.exists() { return Err("Choose a new filename.".into()); }
    save_new_workbook(&path.with_extension("source.xlsx"), source)?;
    save_new_workbook(path, output)
}

#[test]
fn recovery_copy_precedes_export_and_external_changes_stop_it() {
    let dir=std::env::temp_dir().join(format!("caseflow-pair-{}",std::process::id()));
    std::fs::create_dir(&dir).unwrap();
    let original=dir.join("input.xlsx");
    let output=dir.join("reviewed.xlsx");
    std::fs::write(&original,b"source").unwrap();
    assert!(save_pair(&original,&output,b"stale",b"new").is_err());
    assert!(!output.exists());
    save_pair(&original,&output,b"source",b"new").unwrap();
    assert_eq!(std::fs::read(output.with_extension("source.xlsx")).unwrap(),b"source");
    assert_eq!(std::fs::read(output).unwrap(),b"new");
    std::fs::remove_dir_all(dir).unwrap();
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

#[tauri::command]
fn request_quote() -> Result<(), String> {
    open::that("https://wa.me/94767378901?text=Please%20send%20a%20CaseFlow%20quotation%20for%20my%20organisation.").map_err(|e| e.to_string())
}

#[tauri::command]
async fn save_report(app:tauri::AppHandle,request: tauri::ipc::Request<'_>) -> Result<bool,String> {
    licence::require(&app)?;
    let bytes = match request.body() {
        tauri::ipc::InvokeBody::Raw(bytes) => bytes.clone(),
        _ => return Err("Missing report".into()),
    };
    let ext = if bytes.starts_with(b"PK\x03\x04") { "xlsx" }
        else if bytes.starts_with(b"\x89PNG\r\n\x1a\n") { "png" }
        else { return Err("Invalid report".into()) };
    let Some(file) = rfd::AsyncFileDialog::new()
        .set_file_name(format!("CaseFlow-Friday.{ext}")).add_filter("Report",&[ext])
        .save_file().await else {return Ok(false)};
    save_new_workbook(&file.path().with_extension(ext), &bytes)?;
    Ok(true)
}

#[test]
fn activation_migration_retains_existing_workspace_and_history() {
    let db=Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE workspace(id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT);
        INSERT INTO workspace VALUES(1,9,'existing');").unwrap();
    init(&db).unwrap();
    write(&db,9,"next".into()).unwrap();
    let saved:String=db.query_row("SELECT payload FROM recovery WHERE revision=9",[],|r|r.get(0)).unwrap();
    assert_eq!(saved,"existing");
    let version:i64=db.query_row("PRAGMA user_version",[],|r|r.get(0)).unwrap();
    assert_eq!(version,1);
}
