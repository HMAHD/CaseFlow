from playwright.sync_api import sync_playwright
from pathlib import Path
import openpyxl
w=openpyxl.Workbook()
s=w.active
s.title='Test'
s.append(['Case ID','Support Request Description','Status','Priority','Effort Hrs'])
for row in [['XX','Check order','In progress','Medium',2],['XX','Duplicate','Completed','High',3],['ZZ','Review','Unmapped','Low',1]]: s.append(row)
w.save('dist/test.xlsx')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_PATH'))
 p=b.new_page();p.set_default_timeout(3000)
 p.on('pageerror',lambda e:print(e))
 p.goto(Path('dist/index.html').resolve().as_uri())
 def click(t):p.get_by_text(t,exact=True).first.click()
 click('Customers')
 p.locator('input[name=allocated]').fill('50')
 click('Save profile')
 p.get_by_text('Recorded effort',exact=False).first.wait_for()
 click('Change requests');click('＋ New case')
 fields=p.locator('dialog input')
 fields.nth(0).fill('Add billing export');fields.nth(1).fill('Test Co')
 p.locator('details input').first.fill('4.5')
 click('Save case');click('Estimated 4.5 h')
 p.get_by_text('Activity history').click()
 assert 'Created' in p.inner_text('dialog')
 click('Cancel')
 click('Excel import')
 f=p.locator('input[type=file]')
 f.set_input_files('dist/test.xlsx')
 click('Preview sheet')
 click('1 ready · 2 skipped');click('Import valid cases')
 p.get_by_text('Imported 1 cases').wait_for()
