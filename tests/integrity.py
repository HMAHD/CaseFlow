"""Exercise clean startup, empty reload, transitions, drafts and archive stability."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = browser.new_page()
    p.set_default_timeout(4500)
    p.goto(Path("dist/index.html").resolve().as_uri())
    def click(label):
        p.get_by_text(label, exact=True).first.click()
    def state():
        return p.evaluate("""()=>new Promise(resolve=>{
            const req=indexedDB.open('caseflow-local')
            req.onsuccess=()=>{
              const read=req.result.transaction('records').objectStore('records').get('workspace')
              read.onsuccess=()=>resolve(JSON.parse(read.result))
            }
        })""")
    p.get_by_text("All caught up").wait_for()
    assert p.locator(".cards b").all_text_contents()==["0"]*7
    p.reload()
    p.get_by_text("All caught up").wait_for()
    assert p.locator(".cards b").all_text_contents()==["0"]*7
    click("＋ New case")
    fields=p.locator("dialog textarea, dialog input")
    fields.first.fill("Customer issue")
    fields.nth(1).fill("Orbit")
    click("Save case")
    p.locator("dialog.editor").wait_for(state="detached")
    before=state()
    assert len(before["rows"])==1
    click("All cases")
    click("Customer issue")
    click("Save case")
    assert state()==before
    click("Customer issue")
    p.locator("dialog textarea").first.fill("Do not discard")
    p.once("dialog",lambda d:d.dismiss())
    p.keyboard.press("Escape")
    assert p.locator('dialog').is_visible()
    p.once("dialog",lambda d:d.accept())
    click('Cancel')
    for status in ['Completed','In progress','Completed']:
        click("Customer issue")
        p.locator("dialog select").nth(1).select_option(status)
        click("Save case")
        p.locator("dialog").wait_for(state='hidden')
    row=state()["rows"][0]
    assert len(row['transitions'])==len(before['rows'][0].get('transitions',[]))+3 and row['transitions'][-2]['previousClosed']==row['closed']
    click("Friday review")
    p.locator("textarea").fill("Weekly draft")
    p.reload()
    click("Friday review")
    assert p.locator("textarea").input_value()=="Weekly draft"
    click("Save snapshot")
    p.get_by_text("Print / Save PDF").wait_for()
    p.emulate_media(media="print")
    assert p.locator(".executive").is_visible()
    assert not p.get_by_text("Back to archive").is_visible()
    p.emulate_media(media="screen")
    p.locator(".printOption input").check()
    p.emulate_media(media="print")
    assert not p.locator(".executive").is_visible()
    assert p.get_by_role("heading",name="Weekly case list").is_visible()
    p.emulate_media(media="screen")
    click("Back to archive")
    assert "Revision 1" in p.inner_text("main")
    assert 'transitions' not in state()['reports'][0]['rows'][0]
    browser.close()
