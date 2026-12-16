"""Check worksheet boundaries, mapping reuse, paging and incomplete writes."""
import os
from io import BytesIO
from pathlib import Path

from openpyxl import Workbook
from playwright.sync_api import sync_playwright

book = Workbook()
book.remove(book.active)
for name in ["Alpha","Beta"]:
    sheet = book.create_sheet(name)
    sheet.append(["Case ID","Short Description","Status","Priority","Agent"])
    for i in range(55):
        sheet.append([str(i+1),f"Task {i+1}","Queued","High" if i else "Low","Jane"])
buffer = BytesIO()
book.save(buffer)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = b.new_page()
    p.set_default_timeout(5000)
    p.goto(Path("dist/index.html").resolve().as_uri())
    p.on("dialog",lambda d:d.accept())
    def click(label):
        p.get_by_text(label,exact=True).first.click()
    def pick(label,value):
        p.get_by_label(label,exact=True).select_option(label=value)
    def upload():
        p.locator("input[type=file]:visible").set_input_files({
            "name":"cases.xlsx","mimeType":"application/octet-stream","buffer":buffer.getvalue()})
    click("Excel import")
    upload()
    click("Check column mapping")
    pick("Mapping worksheet","Alpha")
    pick("Map Owner","5 · Agent")
    click("Save sheet profile")
    p.get_by_text("Sheet profile saved.",exact=False).wait_for()
    p.reload()
    click("Excel import")
    click("Check column mapping")
    pick("Mapping worksheet","Alpha")
    click("Load saved sheet profile")
    click("Apply and recheck")
    click("Review 110")
    pick("Filter sheet","Alpha")
    pick("Review reason","Unknown status")
    pick("Original value","Queued")
    pick("Corrected value","Pending")
    click("Correct 55 matching rows")
    click("Ready 55")
    click("Import 55 ready")
    p.get_by_text("Imported 55 cases.",exact=False).wait_for()
    click("Review 55")
    assert set(p.locator(".importer tbody tr td:first-child").all_inner_texts()[i].splitlines()[0] for i in range(3))=={"Beta"}
    click("All cases")
    assert p.locator("main section:visible tbody tr").count()==50
    click("Next")
    assert p.locator("main section:visible tbody tr").count()==5
    p.get_by_title("Sort by ID",exact=True).click()
    p.get_by_title("Sort by ID",exact=True).click()
    assert p.locator("main section:visible tbody tr button").first.inner_text()=="55"
    pick("Case priority","Low")
    click("Save view")
    p.reload()
    click("All cases")
    click("Load saved view")
    assert p.locator("main section:visible tbody tr").count()==1
    assert "Jane" in p.locator("main section:visible tbody").inner_text()
    click("Task 1")
    p.locator("dialog textarea").first.fill("Updated title")
    p.locator("dialog textarea").last.fill("Missing destination")
    click("Save case")
    p.locator("dialog.editor").wait_for(state="detached")
    click("Excel copy")
    upload()
    p.get_by_text("Save copy · 1",exact=True).wait_for()
    with p.expect_download():
        click("Save copy · 1")
    p.get_by_text("Verified 1 edits",exact=False).wait_for()
    p.locator("summary").filter(has_text="Export queue").click()
    assert "1 · Alpha · Pending" in p.inner_text("main")
    b.close()
