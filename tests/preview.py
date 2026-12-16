"""Run after npm run build with Python Playwright and Chromium installed."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    page = browser.new_page()
    page.goto(Path("dist/index.html").resolve().as_uri())

    def click(label):
        page.get_by_text(label, exact=True).first.click()

    click("＋ New case")
    inputs = page.locator("dialog textarea, dialog input")
    inputs.nth(0).fill("Invoice test")
    inputs.nth(1).fill("Orbit")
    click("Save case")
    page.locator("dialog.editor").wait_for(state="detached")
    click("Friday review")
    page.locator("textarea").fill("Review tomorrow")
    click("Save snapshot")
    page.get_by_text("Print / Save PDF", exact=True).wait_for()
    assert page.pdf().startswith(b"%PDF")
    click("All cases")
    click("Invoice test")
    inputs.first.fill("Changed")
    click("Save case")
    page.locator("dialog.editor").wait_for(state="detached")
    page.reload()
    click("All cases")
    page.get_by_text("Changed",exact=True).wait_for()
    click("Archive")
    page.locator("section button").first.click()
    page.get_by_text("Print / Save PDF", exact=True).wait_for()
    report = page.inner_text("body")
    assert "Invoice test" in report and "Changed" not in report
    assert "Review tomorrow" in report
    browser.close()
