"""Exercise actual keyboard commands and the editor's native validation."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = b.new_page()
    p.set_default_timeout(5000)
    p.goto(Path("dist/index.html").resolve().as_uri())
    p.get_by_text("All caught up").wait_for()
    p.keyboard.press("Control+/")
    p.locator("dialog.keyHelp").wait_for()
    p.keyboard.press("Escape")
    p.locator("dialog.keyHelp").wait_for(state="detached")
    p.keyboard.press("Control+Enter")
    editor = p.locator("dialog.editor")
    editor.wait_for()
    fields = editor.locator("textarea, input")
    fields.first.fill("Printer queue")
    fields.nth(1).fill("Orbit")
    p.keyboard.press("Control+Enter")
    assert fields.first.input_value()=="Printer queue"
    p.keyboard.press("Control+s")
    editor.wait_for(state="detached")
    p.keyboard.press("Control+k")
    p.wait_for_function("document.activeElement.placeholder === 'Search cases…'")
    p.keyboard.type("Printer queue")
    p.get_by_text("Excel update pending",exact=True).first.wait_for()
    assert "1 pending" in p.locator(".linkState").inner_text()
    p.get_by_text("Printer queue",exact=True).first.click()
    p.keyboard.press("Escape")
    editor.wait_for(state="detached")
    p.keyboard.press("Meta+/")
    p.locator("dialog.keyHelp").wait_for()
    p.get_by_text("Close shortcuts",exact=True).click()
    b.close()
