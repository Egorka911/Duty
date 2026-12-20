"""Private OCR, profile, themes and widget. All browser traffic is intercepted."""
import os,gzip
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p = browser.new_page(viewport={"width":360,"height":800}, reduced_motion="reduce")
    p.set_default_timeout(15000)
    errors, requests = [], []
    def route(r):
        if r.request.url == "https://example.invalid/demo":
            return r.fulfill(path=Path("android/assets/demo.html" if os.getenv("APK_ASSETS") else "Duty-Demo.html"))
        if os.getenv("APK_ASSETS") and r.request.url=="https://example.invalid/ocr-4.js":
            return r.fulfill(body=gzip.decompress(Path("android/assets/ocr-4.js.gz").read_bytes()),content_type="text/javascript")
        requests.append(r.request.url)
        r.abort()
    p.on("pageerror", lambda e:errors.append(str(e)))
    p.route("**/*",route)
    p.add_init_script('window.DutyNative={widget:value=>window.week=value}')
    p.goto("https://example.invalid/demo")
    p.locator(".overview").wait_for()
    assert len(p.evaluate("window.week").splitlines()) == 8
    for width in [320,360,412,1120]:
        p.set_viewport_size(dict(width=width,height=820))
        assert p.locator(".mast h1").bounding_box()["x"] >= p.locator(".mast .dutyMark").bounding_box()["x"]+p.locator(".mast .dutyMark").bounding_box()["width"]
        assert p.evaluate("document.documentElement.scrollWidth") == width
    def click(text):
        p.get_by_text(text,exact=True).first.click()
    click("Настроить")
    for theme in ["Midnight","Tactical","AMOLED","Arctic","Tactical"]:
        click(theme)
        expect(p.locator("[data-theme]")).to_have_attribute("data-theme",theme)
    click("Настроить")
    p.locator(".cabinet summary").first.click()
    expect(p.locator(".cabinet pre")).to_contain_text("08:30")
    # Render a synthetic Russian timetable entirely inside the browser.
    def photo(selector):
        p.locator(selector).evaluate("""async el=>{
          let c=document.createElement('canvas');c.width=1120;c.height=170;
          let x=c.getContext('2d');x.fillStyle='white';x.fillRect(0,0,1120,170);
          x.fillStyle='black';x.font='34px Arial';
          x.fillText('12:30-13:40 География Иванов И. И. Ауд. 305',40,65);
          x.fillText('14:20-15:50 История Петров В. В. Ауд. 209',40,125);
          let dt=new DataTransfer;
          dt.items.add(new File([await new Promise(r=>c.toBlob(r))],'sample.png',{type:'image/png'}));
          el.files=dt.files;el.dispatchEvent(new Event('change',{bubbles:true}))
        }""")
    photo(".cabinet input")
    p.locator(".cabinet img").wait_for()
    p.reload()
    p.locator(".cabinet img").wait_for()
    expect(p.locator("[data-theme]")).to_have_attribute("data-theme","Tactical")
    p.locator("nav").get_by_text("План",exact=True).click()
    click("Расписание по фото")
    photo('[accept^="image/*"]')
    expect(p.locator('[name="0teacher"]')).to_have_value("Иванов И. И.",timeout=60000)
    expect(p.locator('[name="1title"]')).to_have_value("История")
    expect(p.locator(".group-lesson")).not_to_contain_text("География")
    p.locator('[name="0place"]').fill("Класс 8")
    click("Подтвердить и добавить · 2")
    expect(p.locator(".group-lesson")).to_contain_text("Класс 8")
    expect(p.locator(".caution")).to_be_visible()
    p.locator(".group-task summary").first.click()
    photo('[name=proof]')
    click("Принять")
    p.locator("img.proof").wait_for()
    p.locator("nav").get_by_text("Правила",exact=True).click()
    click("Отдых, отделения и праздники")
    p.locator('[name=start1]').fill("20:00")
    p.locator('[name=end1]').fill("09:00")
    click("Сохранить правила")
    p.reload()
    p.locator("nav").get_by_text("Правила",exact=True).click()
    click("Отдых, отделения и праздники")
    expect(p.locator('[name=start1]')).to_have_value("20:00")
    assert not errors and not requests,(errors, requests)
    browser.close()
    print("Offline OCR, reviewed import, conflict, avatar, themes, widget and photo report OK")
