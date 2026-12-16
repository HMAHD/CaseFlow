from playwright.sync_api import sync_playwright
from pathlib import Path
import openpyxl
w=openpyxl.Workbook()
s=w.active
s.title='Test'
s.append(['Case ID','Support Request Description','Status','Priority','Effort Hrs'])
for row in [['XX','Check order','In progress','Medium',2],['XX','Duplicate','Completed','High',3],['ZZ','Review','Unmapped','Low',1]]: s.append(row)
second=w.create_sheet('Beta')
second.append([c.value for c in s[1]])
second.append(['YY','Another case','Pending','Low',1])
second.append(['XX','Cross sheet duplicate','Completed','High',0])
second['F1']='Comments'
second['F2']=''
w.create_sheet('Summary')
w.save('dist/test.xlsx')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=__import__('os').getenv('CHROMIUM_PATH'))
 p=b.new_page();p.set_default_timeout(3000)
 p.on('pageerror',lambda e:print(e))
 p.goto(Path('dist/index.html').resolve().as_uri())
 def click(t):p.get_by_text(t,exact=True).first.click()
 click('Customers')
 p.locator("input[name=name]").fill("Test Co")
 p.locator('input[name=allocated]').fill('50')
 click('Save profile')
 p.get_by_text('Recorded effort',exact=False).first.wait_for()
 click('Change requests');click('＋ New case')
 fields=p.locator('dialog textarea, dialog input')
 fields.nth(0).fill('Add billing export');fields.nth(1).fill('Test Co')
 p.locator('details input').first.fill('4.5')
 click('Save case');click('Estimated 4.5 h')
 p.get_by_text('Activity history').click()
 assert 'Created' in p.inner_text('dialog')
 click('Cancel')
 click('Excel import')
 f=p.locator('input[type=file]')
 f.set_input_files('dist/test.xlsx')
 click('Review 2')
 p.get_by_text('Fix',exact=True).first.click()
 assert p.get_by_text('Add to ready').is_disabled()
 p.locator('dialog input').first.fill('XX2')
 click('Add to ready')
 click('All cases');click('Excel import')
 click('Import 4 ready')
 p.get_by_text('Imported 4 cases.',exact=False).wait_for()
 p.get_by_text('Fix',exact=True).first.click()
 p.locator('dialog select').first.select_option('Waiting')
 click('Add to ready')
 click('Import 1 ready')
 click('All cases')
 assert p.get_by_text('ZZ',exact=True).count()==1
 assert p.get_by_text('XX',exact=True).count()==2
 p.get_by_text('XX',exact=True).first.click()
 p.locator('dialog textarea, dialog input').first.fill('Only one changed')
 click('Save case')
 assert p.get_by_text('Only one changed',exact=False).count()==1
 assert p.get_by_text('Cross sheet duplicate',exact=False).count()==1
