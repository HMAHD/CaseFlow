"""Exercise the 0.5 import and backup workflow using synthetic cases."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from openpyxl import Workbook
from playwright.sync_api import sync_playwright

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = Path(tmp)
    book = Workbook()
    sheet = book.active
    sheet.title = "Sample"
    sheet.append(["Case ID","Short Description","Priority","Status","Owner name","Opened On"])
    sheet.append(["ID1","Check dates","high","On hold","Rita","04/05/2026"])
    sheet.append(["ID2","Old request","Medium","Cancelled","Mila",46042])
    sheet.append(["ID3","Legacy completion","Low","Completed","Kai","31/03/2026"])
    book.save(folder/"sample.xlsx")
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    p = browser.new_page()
    p.set_default_timeout(6000)
    p.on("dialog",lambda d:d.accept())
    p.goto(Path("dist/index.html").resolve().as_uri())
    def click(t):
        p.get_by_text(t,exact=True).first.click()
    click("Excel import")
    p.locator(".importer input[type=file]").set_input_files(folder/"sample.xlsx")
    p.get_by_text("Check column mapping").wait_for()
    p.reload()
    click("Excel import")
    p.get_by_text("Recovered your previous import review.").wait_for()
    click("Check column mapping")
    p.get_by_label("Mapping worksheet").select_option("Sample")
    p.get_by_label("Map Owner").select_option(label="5 · Owner name")
    click("Apply and recheck")
    click("Review 1")
    click("Fix")
    assert p.get_by_text("Add to ready").is_disabled()
    p.locator('dialog input[value="04/05/2026"]').fill("2026-05-04")
    click("Add to ready")
    click("Import 3 ready")
    click("All cases")
    click("ID3")
    click("Save case")
    click("Friday review")
    assert "Old request" not in p.inner_text("body")
    assert "Legacy completion" not in p.inner_text("body")
    click("Save snapshot")
    click("Backup & restore")
    with p.expect_download() as download:
        click("Export backup")
    backup=folder/"backup.json"
    download.value.save_as(backup)
    doc=json.loads(backup.read_text())
    data=json.loads(doc["payload"])
    assert data["rows"][0]["owner"]=="Rita"
    assert data["rows"][0]["opened"]=="2026-05-04"
    assert data["rows"][1]["opened"]=="2026-01-20"
    assert data["rows"][2]["closed"]==""
    assert len(data["reports"])==1
    click("All cases")
    click("ID1")
    p.locator("dialog textarea, dialog input").first.fill("Edited after backup")
    click("Save case")
    click("Backup & restore")
    damaged=folder/"bad.json"
    doc["payload"]+=" "
    damaged.write_text(json.dumps(doc))
    chooser=p.get_by_label("Choose backup")
    chooser.set_input_files(damaged)
    p.get_by_text("Unknown or damaged",exact=False).wait_for()
    assert not p.get_by_text("Replace workspace").count()
    chooser.set_input_files(backup)
    click("Replace workspace")
    p.get_by_text("Workspace restored.").wait_for()
    p.reload()
    click("All cases")
    assert "Check dates" in p.inner_text("body")
    assert "Edited after backup" not in p.inner_text("body")
    assert "Rita" in p.inner_text("body")
    browser.close()
