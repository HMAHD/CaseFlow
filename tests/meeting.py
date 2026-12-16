"""Rehearse two Fridays with synthetic data and open the exported workbook."""
import os
from pathlib import Path
from io import BytesIO
from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = browser.new_page(timezone_id="UTC")
    p.set_default_timeout(5000)
    p.clock.set_fixed_time("2026-12-18T09:00:00Z")
    p.goto(Path("dist/index.html").resolve().as_uri())
    def click(label):
        p.get_by_text(label,exact=True).first.click()
    click("Friday review")
    for topic in ["Queue", "Training"]:
        click("Add action")
        for i,value in enumerate([topic,"=1+1 & <review>","Alex","2026-12-24"]):
            p.locator(".actionRow").last.locator("input").nth(i).fill(value)
    click("Mark done")
    p.reload()
    click("Friday review")
    assert p.locator(".actionRow").count()==2
    click("Save snapshot")
    click("Present dashboard")
    p.locator(".presentation img").wait_for()
    click("Close presentation")
    for label in ["Export Excel","Dashboard PNG"]:
        with p.expect_download() as result:
            click(label)
        data = result.value.path().read_bytes()
        if label=="Export Excel":
            book=load_workbook(BytesIO(data))
            assert book.sheetnames==["Summary","Actions","Cases"]
            assert book["Actions"]["B2"].value=="=1+1 & <review>"
            assert book["Actions"]["B2"].data_type=="s"
            assert book["Actions"]["E2"].value=="Done"
        else:
            assert data.startswith(b"\x89PNG")
    p.clock.set_fixed_time("2026-12-25T09:00:00Z")
    p.reload()
    click("Friday review")
    assert p.locator(".actionRow").count()==1
    assert p.locator(".actionRow input").first.input_value()=="Training"
    assert "0 open vs last Friday" in p.inner_text("main")
    browser.close()
