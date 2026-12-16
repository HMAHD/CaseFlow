"""Check opt-in appends, style and formula retention, and occupied-row protection."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from openpyxl import Workbook,load_workbook
from openpyxl.styles import Font
import os

with TemporaryDirectory() as tmp,sync_playwright() as pw:
    f=Path(tmp)/'test.xlsx'
    w=Workbook()
    s=w.active
    s.title='Orbit'
    s['F1']='=SUM(F3:F3)'
    s.append(['Case ID','Short Description','Priority','Status','Assigned To','Effort Hrs','Budget'])
    s.append(['X1','Original','High','Pending','Bob',4,'=F3*2'])
    s['B3'].font=Font(bold=True)
    s.auto_filter.ref="A2:G3"
    w.save(f)
    b=pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p=b.new_page()
    p.set_default_timeout(5000)
    p.goto(Path("dist/index.html").resolve().as_uri())
    def click(t):
        p.get_by_text(t,exact=True).first.click()
    for title in ['First','Second']:
        click('＋ New case')
        p.locator('dialog textarea, dialog input').first.fill(title)
        p.locator('dialog textarea, dialog input').nth(1).fill('Orbit')
        p.locator('dialog input[type=number]').first.fill('1.5')
        click('Save case')
    click('Excel copy')
    picker=p.locator('input[type=file]:visible')
    picker.set_input_files(f)
    toggle=p.get_by_label('Append 2 to Orbit')
    toggle.check()
    with p.expect_download() as download:
        click('Save copy · 2')
    out=Path(tmp)/'result.xlsx'
    download.value.save_as(out)
    dest=load_workbook(out).active
    assert {dest['B4'].value,dest['B5'].value}=={'First','Second'}
    assert dest['B5'].font.bold
    assert dest.auto_filter.ref=="A2:G5"
    assert dest['G4'].value=='=F4*2' and dest['G5'].value=='=F5*2'
    assert dest['F1'].value=='=SUM(F3:F5)'
    assert dest['E5'].value is None
    s['A4']='Footer'
    w.save(f)
    picker.set_input_files(f)
    p.get_by_text('Destination row 4 is occupied',exact=False).wait_for()
    assert toggle.is_disabled()
    b.close()
