"""Run after npm run build. All requests are intercepted."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect


def enter_schedule(page):
    form = page.locator(".manualSchedule")
    form.locator("summary").click()
    for i, subject in enumerate(["История России", "Право"]):
        if i:
            form.get_by_text("+ Ещё занятие").click()
        for key, value in dict(start="13:00" if i else "12:00", end="12:45",
                               title=subject, teacher="Иванов", place="305").items():
            form.locator(f'[name="{i}{key}"]').fill(value)
    save = form.get_by_text("Сохранить расписание · 2")
    save.click()
    expect(form.get_by_role("alert")).to_contain_text("Занятие 2")
    expect(form.get_by_role("alert")).to_contain_text("позже")
    expect(page.locator(".group-lesson")).not_to_contain_text("История России")
    form.locator('[name="1start"]').fill("12:00")
    form.locator('[name="1title"]').fill("История России")
    save.click()
    expect(form.get_by_role("alert")).to_contain_text("Уже есть")
    form.locator('[name="1title"]').fill("Право")
    form.locator('[name="1start"]').fill("13:00")
    form.locator('[name="1end"]').fill("13:45")
    form.get_by_text("+ Ещё занятие").click()
    form.get_by_text("Убрать",exact=True).last.click()
    expect(form.locator('[name="1title"]')).to_have_value("Право")
    save.click()
    expect(page.locator(".group-lesson")).to_contain_text("Право")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        p = browser.new_page(viewport={"width":360,"height":800}, reduced_motion="reduce")
        p.set_default_timeout(15000)
        p.route("**/*", lambda r: r.fulfill(path=Path("Duty-Demo.html"))
                if r.request.url=="https://example.invalid/demo" else r.abort())
        p.goto("https://example.invalid/demo")
        p.locator("nav").get_by_text("План",exact=True).click()
        form=p.locator(".manualSchedule")
        form.locator("summary").click()
        first=form.locator('[name="0date"]').input_value()
        form.locator("summary").click()
        p.get_by_label("Следующий день").click()
        form.locator("summary").click()
        expect(form.locator('[name="0date"]')).not_to_have_value(first)
        form.locator("summary").click()
        p.get_by_label("Предыдущий день").click()
        enter_schedule(p)
        p.reload()
        p.locator("nav").get_by_text("План",exact=True).click()
        for subject in ("История России", "Право"):
            expect(p.locator(".group-lesson")).to_contain_text(subject)
        browser.close()
        print("Manual schedule: validation, atomic insert and persistence OK")
