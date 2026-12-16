// The selected local file is the only write target. OneDrive owns cloud delivery.
use std::{fs, io::{Read, Write}, path::Path};
use tauri::Manager;

#[tauri::command]
pub fn workbook_info() -> Result<(String,bool),String> {
    let path=super::SOURCE.lock().map_err(|e|e.to_string())?.clone().ok_or("Select a workbook first")?;
    Ok((path.to_string_lossy().into_owned(),cfg!(windows)))
}

#[tauri::command]
pub fn update_local_workbook(app:tauri::AppHandle,request:tauri::ipc::Request<'_>)->Result<String,String>{
    super::licence::require(&app)?;
    if !cfg!(windows){return Err("Folder updates require Windows".into())}
    let bytes=match request.body(){
        tauri::ipc::InvokeBody::Raw(bytes)=>bytes.as_slice(),
        _=>return Err("Missing workbook".into())
    };
    let (name,rest)=part(bytes)?;
    let (original,output)=part(rest)?;
    let guard=super::SOURCE.lock().map_err(|e|e.to_string())?;
    let path=guard.as_deref().ok_or("Compare again")?;
    if path.to_string_lossy().as_bytes()!=name {return Err("Selection changed. Compare again.".into())}
    let dir=app.path().app_local_data_dir().map_err(|e|e.to_string())?.join("Workbook backups");
    replace(path,&dir,original,output).map_err(|e|e.to_string())
}

fn part(bytes:&[u8])->Result<(&[u8],&[u8]),String>{
    let size=u32::from_le_bytes(bytes.get(..4).ok_or("Incomplete packet")?.try_into().unwrap()) as usize;
    if size>bytes.len()-4{return Err("Incomplete packet".into())}
    Ok(bytes[4..].split_at(size))
}

fn replace(path:&Path,dir:&Path,original:&[u8],output:&[u8])->std::io::Result<String>{
    use std::io::{Error,ErrorKind};
    let fail=|message:&str| Error::new(ErrorKind::Other,message.to_owned());
    let name=path.file_name().and_then(|s|s.to_str()).ok_or_else(||fail("Invalid file name"))?;
    if !name.to_ascii_lowercase().ends_with(".xlsx")||name.starts_with("~$")||
        !original.starts_with(b"PK\x03\x04")||!output.starts_with(b"PK\x03\x04")||
        !fs::symlink_metadata(path)?.is_file()||fs::metadata(path)?.permissions().readonly(){
        return Err(fail("Select a writable local XLSX file"))
    }
    let parent=path.parent().ok_or_else(||fail("Missing directory"))?;
    let check_lock=||->std::io::Result<()>{
        if parent.join(format!("~${name}")).try_exists()? {return Err(fail("Close Excel and compare again"))}
        Ok(())
    };
    check_lock()?;
    let mut options=fs::OpenOptions::new();
    options.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        options.share_mode(4); // FILE_SHARE_DELETE allows replacement but excludes writers.
    }
    let mut handle=options.open(path)?;
    let mut current=Vec::new();
    handle.read_to_end(&mut current)?;
    if current!=original{return Err(fail("Workbook changed since comparison. Reopen the latest file."))}
    fs::create_dir_all(dir)?;
    let mut backup=tempfile::Builder::new().prefix("Original-").suffix(".xlsx").tempfile_in(dir)?;
    backup.write_all(original)?;
    backup.as_file().sync_all()?;
    if fs::read(backup.path())?!=original{return Err(fail("Recovery copy verification failed"))}
    let (_,saved)=backup.keep().map_err(|e|e.error)?;
    let mut staged=tempfile::Builder::new().prefix("~caseflow-").suffix(".tmp").tempfile_in(parent)?;
    staged.write_all(output)?;
    staged.as_file().sync_all()?;
    if fs::read(staged.path())?!=output{return Err(fail("Staged workbook verification failed"))}
    // Windows can deny replacement while our own destination handle is open,
    // even with FILE_SHARE_DELETE. Close both handles before the rename.
    let staged = staged.into_temp_path();
    drop(handle);
    check_lock()?;
    if fs::read(path)? != original {
        return Err(fail("Workbook changed during staging. Compare again."));
    }
    staged.persist(path).map_err(|e|e.error)?;
    if fs::read(path).ok().as_deref()!=Some(output){
        return Err(fail(&format!("Replacement attempted, verify the file. Backup: {}",saved.display())))
    }
    Ok(saved.to_string_lossy().into_owned())
}

#[test]
fn guards_and_recovery(){
    let root=tempfile::tempdir().unwrap();
    let path=root.path().join("test.xlsx");
    let dir=root.path().join("backups");
    let lock=root.path().join("~$test.xlsx");
    let input=b"PK\x03\x04old";
    let output=b"PK\x03\x04new";
    fs::write(&path,input).unwrap();
    fs::write(&lock,b"lock").unwrap();
    assert!(replace(&path,&dir,input,output).is_err());
    fs::remove_file(lock).unwrap();
    assert!(replace(&path,&dir,output,input).is_err());
    assert_eq!(fs::read(&path).unwrap(),input);
    let backup=replace(&path,&dir,input,output).unwrap();
    assert_eq!(fs::read(backup).unwrap(),input);
    assert_eq!(fs::read(&path).unwrap(),output);
    let second = replace(&path,&dir,output,input).unwrap();
    assert_eq!(fs::read(second).unwrap(),output);
    assert_eq!(fs::read(&path).unwrap(),input);
}

#[tauri::command]
pub fn read_linked_workbook(app:tauri::AppHandle, target:String)->Result<tauri::ipc::Response,String>{
    super::licence::require(&app)?;
    if !cfg!(windows){return Err("Automatic updates require Windows".into())}
    let dir=app.path().app_local_data_dir().map_err(|e|e.to_string())?;
    if fs::read_to_string(dir.join("last-workbook.txt")).ok().as_deref()!=Some(target.as_str()){
        return Err("Workbook selection changed. Compare again.".into())
    }
    let path=Path::new(&target);
    if !target.to_ascii_lowercase().ends_with(".xlsx") || !fs::symlink_metadata(path).map_err(|e|e.to_string())?.is_file(){
        return Err("Expected a local Excel workbook".into())
    }
    let raw=fs::read(path).map_err(|e|e.to_string())?;
    *super::SOURCE.lock().map_err(|e|e.to_string())?=Some(path.to_owned());
    Ok(tauri::ipc::Response::new(raw))
}

#[tauri::command]
pub fn open_linked_location(app: tauri::AppHandle, target: String, folder: bool) -> Result<(), String> {
    super::licence::require(&app)?;
    let dir = app.path().app_local_data_dir().map_err(|e| e.to_string())?;
    let path = Path::new(&target);
    if !cfg!(windows) || !path.is_absolute()
        || !target.to_ascii_lowercase().ends_with(".xlsx")
        || fs::read_to_string(dir.join("last-workbook.txt")).ok().as_deref() != Some(target.as_str())
        || !fs::symlink_metadata(path).map_err(|e| e.to_string())?.is_file()
    {
        return Err("Compare the local workbook again.".into());
    }
    let location = if folder { path.parent().ok_or("Missing folder")? } else { path };
    open::that(location).map_err(|e| e.to_string())
}
