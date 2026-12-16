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
    click("Add action")
    p.get_by_role("button",name="Remove action").click()
    assert p.locator(".actionRow").count()==0
    p.reload()
    click("Friday review")
    assert p.locator(".actionRow").count()==0
    for topic in ["Queue", "Training"]:
        click("Add action")
        for i,value in enumerate([topic,"=1+1 & <review>","Alex","2026-12-24"]):
            p.locator(".actionRow").last.locator("input").nth(i).fill(value)
    p.get_by_role("button",name="Remove action").first.click()
    assert p.locator(".actionRow input").first.input_value()=="Training"
    click("Undo")
    assert p.locator(".actionRow input").first.input_value()=="Queue"
    click("Add action")
    p.get_by_role("button",name="Remove action").last.click()
    assert p.locator(".actionRow").count()==2
    click("Mark done")
    p.locator("textarea").fill("Discuss next steps")
    with p.expect_download() as pending:
        click("Export Excel")
    draft=load_workbook(BytesIO(pending.value.path().read_bytes()))
    assert draft["Actions"].max_row==3
    assert draft["Summary"]["B4"].value=="Draft"
    assert draft["Actions"]["E2"].value=="Done"
    click("View report")
    p.get_by_text("Report preview",exact=True).wait_for()
    assert not p.locator(".actionRow").count()
    assert "Discuss next steps" in p.inner_text("main")
    click("Back to draft")
    assert p.locator("textarea").input_value()=="Discuss next steps"
    click("Archive")
    p.get_by_text("Save a snapshot in Friday review",exact=False).wait_for()
    p.reload()
    click("Friday review")
    assert p.locator(".actionRow").count()==2
    click("Save snapshot")
    p.get_by_text("Saved report",exact=True).wait_for()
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
