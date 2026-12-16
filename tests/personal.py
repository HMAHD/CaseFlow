"""Exercise locked desktop UI, backup encryption, and transfer with synthetic data."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    url=Path("dist/index.html").resolve().as_uri()
    p=b.new_page()
    p.set_default_timeout(6000)
    p.add_init_script("""window.__TAURI__={core:{invoke:async(cmd,args)=>{
      if(cmd==='licence_status')return ['aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',localStorage.owner||null]
      if(cmd==='load_workspace')return [1,JSON.stringify({reports:[],rows:[]})]
      if(cmd==='activate'){
        if(args.raw!=='fixture')throw Error('Invalid')
        localStorage.owner='Test Operator';return localStorage.owner
      }
      if(cmd==='export_backup'){window.backup=args.payload;return true}
      throw Error(cmd)
    }}}""")
    p.goto(url)
    p.get_by_text("Export backup").click()
    p.get_by_text("Backup saved.").wait_for()
    assert p.locator("aside").count()==0
    for raw in [b'{}',b'fixture']:
        p.locator(".about input[type=file]").set_input_files(dict(name="test.json",mimeType="application/json",buffer=raw))
        if raw==b'{}':
            p.locator(".about [role=alert]").wait_for()
    p.get_by_text("Settings",exact=True).click()
    p.get_by_text("About & licence",exact=True).click()
    p.get_by_text("Licensed to Test Operator").wait_for()
    p.close()
    p=b.new_page()
    p.set_default_timeout(6000)
    p.goto(url)
    click=lambda t:p.get_by_text(t,exact=True).first.click()
    click("Backup & restore")
    password=p.locator('input[type=password]')
    password.fill("synthetic passphrase")
    with p.expect_download() as event:
        click("Export backup")
    path=event.value.path()
    data=json.loads(path.read_text())
    assert data["format"]=="CaseFlow-AES256-GCM-v1" and "payload" not in data
    chooser=p.get_by_label("Choose backup")
    password.fill("wrong passphrase")
    chooser.set_input_files(path)
    p.get_by_text("Incorrect password",exact=False).wait_for()
    assert p.get_by_text("Replace workspace").count()==0
    password.fill("synthetic passphrase")
    chooser.set_input_files(path)
    click("Replace workspace")
    p.get_by_text("Workspace restored.").wait_for()
    b.close()
