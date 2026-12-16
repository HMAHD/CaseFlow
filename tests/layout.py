"""Exercise the compact workspace using synthetic customers only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = browser.new_page(viewport={"width":1200,"height":750})
    p.set_default_timeout(3000)
    p.goto(Path("dist/index.html").resolve().as_uri())
    p.evaluate("""() => localStorage.setItem('caseflow-preview-v1', JSON.stringify({
      reports:[], rows:Array.from({length:24},(_,i)=>({customer:'Account '+i,
      title:'Test '+i, id:'C'+i, status:'Pending',priority:'Low',note:'',owner:'',
      opened:'2026-01-'+String(i+1).padStart(2,'0')}))}))""")
    p.reload()
    def click(name):
        p.get_by_role("button",name=name,exact=True).click()
    bars=p.locator(".bar")
    bars.first.wait_for()
    assert bars.count()==5 and 'Account 23' in bars.first.inner_text()
    assert len(set(p.locator(".cards button").evaluate_all("els=>els.map(el=>el.offsetTop)")))==1
    height=p.locator('.brief').bounding_box()['height']
    click("Show all 24")
    assert bars.count()==24 and p.locator('.brief').bounding_box()['height']==height
    bars.last.click()
    click('Overview')
    assert 'Account 0' in bars.first.inner_text()
    click("Collapse sidebar")
    p.reload()
    click("Expand sidebar")
    p.set_viewport_size({"width":900,"height":620})
    click("＋ New case")
    title=p.get_by_label("Case title",exact=True)
    title.fill("Very long title\n"*40)
    p.locator('.fields').evaluate('el=>el.scrollTop=el.scrollHeight')
    for name in ("Close case form","Save case"):
        rect=p.get_by_role('button',name=name).bounding_box()
        assert 0 <= rect['y'] < 620-rect['height']
    p.once("dialog",lambda d:d.accept())
    click("Close case form")
    click("Settings")
    click("About & licence")
    assert "Version 1.0.0" in p.inner_text("main")
    p.locator(".about input").set_input_files(dict(name="invalid.json",mimeType="application/json",buffer=b'{}'))
    p.locator(".about [role=alert]").wait_for()
    browser.close()
