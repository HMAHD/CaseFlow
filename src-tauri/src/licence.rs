use ring::{digest,signature};
use tauri::Manager;
use std::sync::OnceLock;

const PUBLIC: &[u8] = &[4,8,101,141,15,210,81,231,26,211,253,206,179,60,37,119,213,70,102,221,216,145,110,146,98,70,49,252,245,153,88,13,36,66,65,2,229,90,53,136,50,9,193,224,165,195,72,245,75,20,132,157,93,190,109,65,9,91,194,129,174,194,26,95,39];

#[cfg(target_os="windows")]
fn machine() -> Result<String,String> {
    use std::os::windows::process::CommandExt;
    let system=std::env::var_os("SystemRoot").ok_or("Windows system directory unavailable")?;
    let out=std::process::Command::new(std::path::PathBuf::from(system).join("System32/reg.exe"))
        .args(["query",r"HKLM\SOFTWARE\Microsoft\Cryptography","/v","MachineGuid","/reg:64"])
        .creation_flags(0x08000000).output().map_err(|e|e.to_string())?;
    String::from_utf8_lossy(&out.stdout).lines().find(|s|s.contains("MachineGuid"))
        .and_then(|s|s.split_whitespace().last()).map(str::to_owned).ok_or("Windows device ID unavailable".into())
}
#[cfg(target_os="macos")]
fn machine() -> Result<String,String> {
    let out=std::process::Command::new("/usr/sbin/ioreg").args(["-rd1","-c","IOPlatformExpertDevice"])
        .output().map_err(|e|e.to_string())?;
    String::from_utf8_lossy(&out.stdout).lines().find(|s|s.contains("IOPlatformUUID"))
        .and_then(|s|s.split_once('=')).map(|(_,v)|v.trim().trim_matches('"').to_owned())
        .ok_or("Mac device ID unavailable".into())
}
#[cfg(not(any(target_os="windows",target_os="macos")))]
fn machine() -> Result<String,String> {
    std::fs::read_to_string("/etc/machine-id").map_err(|e|e.to_string())
}
fn device(app:&tauri::AppHandle)->Result<String,String>{
    static ID: OnceLock<Result<String,String>> = OnceLock::new();
    ID.get_or_init(||{
        let id=machine()?;
        if id.trim().len()<24 {return Err("No stable device ID".into())}
        let home=app.path().home_dir().map_err(|e|e.to_string())?;
        let input=format!("CaseFlow-v2|{}|{}",id.trim(),home.display());
        let hash=digest::digest(&digest::SHA256,input.as_bytes());
        Ok(hash.as_ref()[..16].iter().map(|b|format!("{b:02x}")).collect())
    }).clone()
}
fn verify(raw:&str,id:&str)->Result<String,String>{
    let bad="Invalid device licence. Request a signed licence for this device.";
    if raw.len()>4096{return Err(bad.into())}
    let v:serde_json::Value=serde_json::from_str(raw).map_err(|_|bad)?;
    let name=v["name"].as_str().ok_or(bad)?;
    let sig=v["signature"].as_str().ok_or(bad)?;
    if v["device"].as_str()!=Some(id)||name.trim().is_empty()||name.chars().any(char::is_control)||sig.len()!=128||!sig.is_ascii(){
        return Err(bad.into())
    }
    let bytes=(0..128).step_by(2).map(|i|u8::from_str_radix(&sig[i..i+2],16)).collect::<Result<Vec<_>,_>>().map_err(|_|bad)?;
    let message=format!("CaseFlow Personal v2\n{id}\n{name}");
    signature::UnparsedPublicKey::new(&signature::ECDSA_P256_SHA256_FIXED,PUBLIC)
        .verify(message.as_bytes(),&bytes).map_err(|_|bad)?;
    Ok(name.to_owned())
}
#[tauri::command]
pub fn licence_status(app:tauri::AppHandle)->Result<(String,Option<String>),String>{
    let id=device(&app)?;
    let db=super::database(&app)?;
    let raw:Option<String>=db.query_row("SELECT (SELECT token FROM activation WHERE id=1)",[],|r|r.get(0)).map_err(|e|e.to_string())?;
    let owner=raw.and_then(|v|verify(&v,&id).ok());
    Ok((id,owner))
}
pub fn require(app:&tauri::AppHandle)->Result<(),String>{
    licence_status(app.clone())?.1.map(|_|()).ok_or_else(||"Activate this device to edit or export reports.".to_string())
}
#[tauri::command]
pub fn activate(app:tauri::AppHandle,raw:String)->Result<String,String>{
    let name=verify(&raw,&device(&app)?)?;
    super::database(&app)?.execute("INSERT OR REPLACE INTO activation(id,token) VALUES(1,?1)",[raw]).map_err(|e|e.to_string())?;
    Ok(name)
}
#[test]
fn only_valid_on_registered_device(){
    let token=r#"{"name": "Test Operator", "device": "00000000000000000000000000000000", "signature": "20fb8579b9b3ee4ffd3d79ccc41db1c63af7357f4a5e4da00d1c95c164137e6628a10852fcf5890a121b4c3e6e01423885c6777176223bf5804bd23dec0ae1a7"}"#;
    assert!(verify(token,"00000000000000000000000000000000").is_ok());
    assert!(verify(token,"11111111111111111111111111111111").is_err());
    assert!(verify(&token.replace("Test Operator","Edited"),"00000000000000000000000000000000").is_err());
    assert!(verify("{}","").is_err());
}
