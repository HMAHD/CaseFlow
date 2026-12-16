"""Windows command bridge simulation. No real filesystem updates."""
import base64
import os
from io import BytesIO
from pathlib import Path
from openpyxl import Workbook, load_workbook
from playwright.sync_api import sync_playwright

book = Workbook()
sheet = book.active
sheet.title = "Orbit"
sheet.append(["Case ID", "Short Description", "Priority", "Status"])
sheet.append(["EX#1", "First", "Low", "Pending"])
sheet.append(["EX#2"])
stream = BytesIO()
book.save(stream)
source = base64.b64encode(stream.getvalue()).decode()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page()
    page.set_default_timeout(5000)
    page.add_init_script("""
    window.raw = Uint8Array.from(atob('"""+source+"""'), c=>c.charCodeAt(0))
    window.__TAURI__={core:{invoke:async(cmd,args)=>{
        if(cmd==='licence_status')return ['test','Operator']
        if(cmd==='load_workspace')return [0,null]
        if(cmd==='save_workspace'){window.saved=JSON.parse(args.payload);return}
        if(cmd==='open_linked_location'){window.opened=args;return}
        if(cmd==='pick_workbook' && window.cancelPick)return new ArrayBuffer(0)
        if(cmd==='workbook_info')return ['/Team/Orbit.xlsx',true]
        if(cmd==='pick_workbook'||cmd==='read_linked_workbook')return raw.buffer
        if(cmd==='update_local_workbook'){
            const view=new DataView(args),offset=4+view.getUint32(0,true)
            if(new TextDecoder().decode(args.slice(4,offset))!=='/Team/Orbit.xlsx')throw Error('Wrong path')
            const start=offset+4+view.getUint32(offset,true)
            if(raw.toString()!==new Uint8Array(args.slice(offset+4,start)).toString())throw Error('Wrong source')
            if(!window.allow)throw Error('File changed')
            window.raw=new Uint8Array(args.slice(start))
            return 'backup.xlsx'
        }
        throw Error(cmd)
    }}}
    """)
    page.goto(Path('dist/index.html').resolve().as_uri())
    page.on('dialog',lambda d:d.accept())
    def click(t):
        page.get_by_text(t,exact=True).first.click()
    def capture(name):
        if os.getenv("GUIDE_SCREENS")=="1":
            page.screenshot(path=f"practice/{name}.png")
    page.set_viewport_size(dict(width=1320,height=900))
    click("Set up Excel & SharePoint")
    capture("setup")
    click("Next step")
    page.get_by_text("Find the shared folder").wait_for()
    click("Overview")
    click('＋ New case')
    inputs=page.locator('dialog textarea, dialog input')
    inputs.first.fill('New work')
    inputs.nth(1).fill('Orbit')
    click('Save case')
    click('Settings')
    click('OneDrive setup')
    page.get_by_text("Find the shared folder").wait_for()
    click('Excel & SharePoint')
    click("Connect workbook")
    click('Compare workbook')
    page.get_by_label('Append 1 to Orbit').check()
    click('Update selected file in place · Windows')
    click('Update local workbook · 1')
    page.get_by_text('File changed',exact=False).wait_for()
    page.evaluate('window.cancelPick=true')
    click('Verify previous write')
    page.locator("aside button:disabled").first.wait_for(state="hidden")
    assert page.evaluate("localStorage.getItem('writeIntent')") is not None
    page.evaluate('window.cancelPick=false')
    click('Verify previous write')
    page.get_by_text('Source unchanged.',exact=False).wait_for()
    click('Compare workbook')
    page.get_by_label('Append 1 to Orbit').check()
    click('Update selected file in place · Windows')
    page.evaluate('window.allow=true')
    click('Update local workbook · 1')
    page.get_by_text('Local workbook updated.',exact=False).wait_for()
    assert page.evaluate('saved.rows[0].excelLink && saved.receipt.hash.length')==64
    output=bytes(page.evaluate('Array.from(raw)'))
    result=load_workbook(BytesIO(output)).active
    assert result['A3'].value=='EX#2' and result['B4'].value=='New work'
    page.get_by_text('Last local update',exact=False).click()
    page.get_by_label('Check downloaded copy').set_input_files(
        {'name':'again.xlsx','mimeType':'application/octet-stream','buffer':output})
    page.get_by_text('File matches',exact=False).wait_for()
    click('Compare workbook')
    click('Automatic updates · Windows')
    capture("compare")
    click('Enable automatic updates')
    page.get_by_text("Disconnect",exact=True).wait_for()
    click("Settings")
    click("Test connection")
    page.get_by_text("Local file matches",exact=False).wait_for()
    capture("connected")
    click("Open containing folder")
    assert page.evaluate("opened.folder && opened.target==='/Team/Orbit.xlsx'")
    click("Open workbook")
    assert page.evaluate("!opened.folder")
    click("All cases")
    click("New work")
    inputs.first.fill("Changed automatically")
    click("Save case")
    page.locator("dialog.editor").wait_for(state="detached")
    auto=bytes(page.evaluate('Array.from(raw)'))
    assert load_workbook(BytesIO(auto)).active['B4'].value=="Changed automatically"
    click("Dismiss")
    assert len(page.evaluate("saved.previousWrites"))==1
    click("Settings")
    click("Local update history")
    capture("history")
    click("Excel & SharePoint")
    page.evaluate("window.raw[100]^=1")
    click("Test connection")
    page.get_by_text("Updates paused.",exact=False).wait_for()
    assert page.evaluate("localStorage.getItem('autoWorkbook')") is None
    capture("paused")
    page.evaluate("window.raw[100]^=1")
    click("Connect workbook")
    click("Compare workbook")
    click("Automatic updates · Windows")
    click("Enable automatic updates")
    click("Settings")
    click("Disconnect")
    assert page.evaluate("localStorage.getItem('autoWorkbook')") is None
    click("Connect workbook")
    click("Compare workbook")
    click("Automatic updates · Windows")
    click("Enable automatic updates")
    click("All cases")
    page.evaluate("window.raw[100]^=1")
    click("Changed automatically")
    inputs.first.fill("Saved only in CaseFlow")
    click("Save case")
    page.get_by_text("Automatic updates paused",exact=False).wait_for()
    assert page.evaluate("localStorage.getItem('autoWorkbook')") is None
    assert page.evaluate("saved.rows[0].title")=="Saved only in CaseFlow"
    assert page.evaluate("saved.queue[Object.keys(saved.queue)[0]]")=="Pending"
    click("Settings")
    page.set_viewport_size(dict(width=900,height=620))
    for label in ["About & licence","OneDrive setup","Local update history","Excel & SharePoint"]:
        click(label)
        assert page.locator(".settingTabs [aria-current=page]").inner_text()==label
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.evaluate("localStorage.writeIntent='{'")
    click("Excel copy")
    page.get_by_text("Unreadable workbook recovery record").wait_for()
    click("Clear damaged record")
    assert page.evaluate("localStorage.getItem('writeIntent')") is None
    for broken in ['', '{"target":"","source":"","hash":""}']:
        click("Settings")
        page.evaluate("raw=>localStorage.setItem('writeIntent',raw)",broken)
        click("Excel copy")
        page.get_by_text("Unreadable workbook recovery record").wait_for()
        click("Clear damaged record")
    browser.close()
