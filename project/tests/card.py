"""Assignment → matching member → assignment in a narrow viewport."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p=browser.new_page(viewport={"width":360,"height":740},has_touch=True,is_mobile=True,reduced_motion="reduce")
    p.set_default_timeout(5000)
    errors=[]
    p.on("pageerror",lambda e: errors.append(str(e)))
    p.route("**/*",lambda r:r.fulfill(path=Path("Duty-Demo.html")) if r.request.url=="https://example.invalid/demo" else r.abort())
    p.goto("https://example.invalid/demo")
    for i in [0,1]:
        row=p.locator(".day2 button.item").nth(i)
        row.click()
        d=p.locator("dialog[open]")
        name=d.locator("h2").inner_text()
        d.get_by_text("Открыть карточку бойца",exact=True).click()
        expect(d.locator("article > b").first).to_contain_text(name)
        d.get_by_text("История дежурств",exact=True).click()
        assert d.locator(".detail").evaluate("el=>el.scrollWidth<=el.clientWidth+1")
        if i: p.keyboard.press("Escape")
        else: d.get_by_text("← К назначению").click()
        expect(d.get_by_text("Изменить назначение")).to_be_visible()
        d.get_by_text("Понятно").click()
        expect(d).to_have_count(0)
    assert not errors,errors
    print("Two member cards and both return paths OK")
