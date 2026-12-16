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
    click("Friday review")
    page.locator("textarea").fill("Review tomorrow")
    click("Save snapshot")
    assert page.pdf().startswith(b"%PDF")
    click("All cases")
    click("Invoice test")
    inputs.first.fill("Changed")
    click("Save case")
    page.reload()
    click("All cases")
    assert "Changed" in page.inner_text("body")
    click("Archive")
    page.locator("section button").first.click()
    report = page.inner_text("body")
    assert "Invoice test" in report and "Changed" not in report
    assert "Review tomorrow" in report
    browser.close()
