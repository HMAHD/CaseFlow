"""Test the reviewed XLSX round trip with a synthetic multi-sheet workbook."""
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder=Path(tmp)
    source=folder/'original.xlsx'
    output=folder/'copy.xlsx'
    wb=Workbook()
    ws=wb.active
    ws.title='Alpha'
    ws.append(['Case ID','Short Description','Priority','Status','Assigned To','Effort Hrs','Comments'])
    ws.append(['XY1','Order issue','High','In Progress','Tom',1,'old'])
    ws.append(['XY2','Second issue','Medium','Pending','Ada','=2+2','unchanged'])
    ws['D2'].font=Font(bold=True,color='00AD39')
    wb.create_sheet('Summary')['A1']='=SUM(Alpha!F2:F3)'
    wb.save(source)
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'))
    p=b.new_page()
    p.set_default_timeout(8000)
    p.goto(Path('dist/index.html').resolve().as_uri())
    def click(text):
        p.get_by_text(text,exact=True).first.click()
    click('Excel import')
    p.locator('.importer input[type=file]').set_input_files(source)
    click('Import 2 ready')
    click('All cases')
    click('XY1')
    p.locator('dialog select').nth(1).select_option('Waiting')
    p.locator('dialog input[type=number]').first.fill('2.5')
    p.locator('dialog textarea, dialog input').nth(2).fill('New owner')
    p.locator('dialog textarea, dialog input').first.fill('=SUM(A1) & <text>')
    click('Save case')
    click('XY2')
    p.locator('dialog input[type=number]').first.fill('6')
    click('Save case')
    ws['E2']='External owner'
    ws['C2']='Low'
    wb.save(source)
    original=source.read_bytes()
    click('Excel copy')
    p.locator('input[type=file]:visible').set_input_files(source)
    p.get_by_text('Conflict',exact=True).filter(visible=True).first.wait_for()
    assert p.get_by_label('XY2 Hours').is_disabled()
    assert not p.get_by_label('XY1 Owner').is_checked()
    assert p.get_by_label('XY1 Priority').is_disabled()
    with p.expect_download() as event:
        click('Save copy · 3')
    event.value.save_as(output)
    assert source.read_bytes()==original
    with ZipFile(source) as old, ZipFile(output) as new:
        assert new.testzip() is None
        assert set(old.namelist())==set(new.namelist())
        for key in old.namelist():
            if key!='xl/worksheets/sheet1.xml':
                assert old.read(key)==new.read(key)
    copy=load_workbook(output)
    assert copy['Alpha']['D2'].value=='Waiting'
    assert copy['Alpha']['D2'].font.bold
    assert copy['Alpha']['B2'].value=='=SUM(A1) & <text>'
    assert copy['Alpha']['B2'].data_type=='s'
    assert copy['Alpha']['F2'].value==2.5
    assert copy['Alpha']['F3'].value=='=2+2'
    assert copy['Alpha']['E2'].value=='External owner'
    assert copy['Alpha']['C2'].value=='Low'
    assert copy['Summary']['A1'].value=='=SUM(Alpha!F2:F3)'
    # Older records have no trustworthy baseline. No change may be preselected.
    p.evaluate("""()=>new Promise((resolve,reject)=>{
        const req=indexedDB.open("caseflow-local")
        req.onsuccess=()=>{
            const tx=req.result.transaction("records","readwrite"),store=tx.objectStore("records")
            const get=store.get("workspace")
            get.onsuccess=()=>{
                const data=JSON.parse(get.result)
                for(const t of data.rows)delete t.excelLink
                store.put(JSON.stringify(data),"workspace")
            }
            tx.oncomplete=()=>resolve(true)
            tx.onabort=()=>reject(tx.error)
        }
    })""")
    p.reload()
    click("Excel copy")
    p.locator('input[type=file]:visible').set_input_files(source)
    p.get_by_text("Unverified",exact=True).filter(visible=True).first.wait_for()
    assert p.get_by_text("Save copy · 0").is_disabled()
    assert not p.get_by_label("XY1 Owner").is_checked()
    b.close()
