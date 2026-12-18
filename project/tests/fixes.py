"""Duty Test 3.0.1 regression checks against an isolated demo."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(viewport={"width": 360, "height": 800},
                            is_mobile=True, reduced_motion="reduce")
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    origin = "https://example.invalid/demo"
    page.route("**/*", lambda r: r.fulfill(path=Path("Duty-Demo.html"))
               if r.request.url == origin else r.abort())
    page.goto(origin)

    def tab(name):
        page.locator("nav").get_by_text(name, exact=True).click()

    def click(text):
        page.get_by_text(text, exact=True).first.click()

    tab("Правила")
    weekly = page.locator("select").filter(has=page.get_by_text("Без лимита", exact=True))
    expect(weekly).to_have_value("0")
    weekly.select_option("3")
    page.once("dialog", lambda d: d.accept())
    click("Отменить последнее изменение")
    expect(weekly).to_have_value("0")
    page.reload()
    tab("Правила")
    expect(weekly).to_have_value("0")

    tab("Сегодня")
    click("Настроить")
    click("Обмен дежурствами")
    page.get_by_label("Моя смена", exact=True).select_option(index=1)
    page.get_by_label("Смена для обмена", exact=True).select_option(index=1)
    click("Предложить обмен")
    pending = page.get_by_text("Ожидает согласия", exact=True)
    expect(pending).to_be_visible()
    tab("Архив")
    click("⚠ Сбросить все данные (с бэкапом)")
    click("Сбросить")
    expect(page.locator(".undo2")).to_be_visible()
    tab("Сегодня")
    click("Настроить")
    click("Обмен дежурствами")
    expect(pending).to_have_count(0)
    page.reload()
    click("Настроить")
    click("Обмен дежурствами")
    expect(pending).to_have_count(0)
    # Start with exactly one shared duty and switch between two demo profiles.
    page.evaluate("""() => {
      const date = '2035-01-02';
      localStorage.setItem('dutyExample2_bat_v12_schedules', JSON.stringify({
        [date]: { date, slots: [], batteryDutyIds: ['test0', 'test1'] }
      }));
    }""")
    page.reload()
    click("Настроить")
    profile = page.get_by_label("Профиль демо")
    for member in ("test0", "test1"):
        profile.select_option(member)
        click("Подтвердить ознакомление")
        expect(page.get_by_text("Ознакомлен", exact=True)).to_be_disabled()
    profile.select_option("test0")
    expect(page.get_by_text("Ознакомлен", exact=True)).to_be_disabled()
    page.reload()
    expect(page.get_by_text("Ознакомлен", exact=True)).to_be_disabled()
    tab("Нагрузки")
    page.locator("summary").filter(has_text="Личный состав").click()
    for member in ("test0", "test1"):
        page.get_by_label("Карточка курсанта").select_option(member)
        details = page.locator("details").filter(
            has=page.get_by_text("Ближайшие назначения", exact=True)
        ).last
        expect(details).to_contain_text("Ознакомлен")
    print("Both shared duty confirmations persist in dashboard and member reports")
    assert not errors, errors
    print("Demo: undo weekly limit and reset swaps survive reload")
    browser.close()
