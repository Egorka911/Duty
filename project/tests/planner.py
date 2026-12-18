"""Offline demo checks. Run with CHROMIUM=/path/to/chromium python tests/planner.py."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    page = browser.new_page(viewport={"width": 360, "height": 800}, is_mobile=True,
                            has_touch=True, reduced_motion="reduce")
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    page.route("**/*",lambda r:r.fulfill(path=Path(__file__).resolve().parents[1] / "Duty-Demo.html") if r.request.url=="https://example.invalid/demo" else r.abort())
    page.goto("https://example.invalid/demo")
    page.locator(".planLink").first.click()
    label = page.get_by_label
    text = page.get_by_text
    save = page.get_by_role("button", name="Сохранить", exact=True)
    label("Добавить · Занятия").click()
    label("Тема", exact=True).fill("География")
    label("Кто проводит").fill("Тестовый преподаватель")
    label("Где проходит").fill("Учебный зал")
    label("Начало").fill("07:00")
    label("Конец").fill("06:00")
    save.click()
    expect(page.get_by_role("alert")).to_contain_text("позже")
    label("Конец").fill("08:00")
    save.click()
    expect(page.locator(".group-lesson li").first).to_contain_text("География")
    label("Следующий день").click()
    for title in ["Первая запись", "Вторая запись"]:
        label("Добавить · Заметки").click()
        label("Текст заметки").fill(title)
        save.click()
    label("Добавить · Поручения").click()
    label("Что сделать").fill("Тестовое поручение")
    page.locator("select[name=memberId]").select_option("test7")
    save.click()
    text("Доска задач").click()
    label("Фильтр по курсанту").select_option("test7")
    expect(page.locator(".planGroup li")).to_have_count(1)
    label("Выполнить · Тестовое поручение").click()
    label("Статус").select_option("open")
    expect(page.locator(".planGroup li")).to_have_count(0)
    label("Статус").select_option("done")
    expect(page.locator(".planGroup li")).to_have_count(1)
    page.reload()
    page.locator("nav").get_by_text("План", exact=True).click()
    label("Следующий день").click()
    expect(page.locator(".group-note li")).to_have_count(2)
    expect(page.locator(".finished")).to_contain_text("Тестовое поручение")
    label("Изменить · Первая запись").click()
    label("Текст заметки").fill("Новая запись")
    save.click()
    label("Изменить · Новая запись").click()
    page.once("dialog", lambda dialog: dialog.accept())
    label("Удалить запись").click()
    expect(page.locator(".group-note li")).to_have_count(1)
    page.get_by_title("Тема").click()
    expect(page.locator(".dark .planner")).to_be_visible()
    for width in [320, 360, 390, 768]:
        page.set_viewport_size({"width":width, "height":800})
        assert page.evaluate("""() => [...document.querySelectorAll('.planGroup, .planner, nav, nav button')]
              .every(el => el.scrollWidth <= el.clientWidth + 1)"""), width
    page.set_viewport_size({"width":360, "height":800})
    page.locator("nav").get_by_text("Календарь").click()
    page.add_style_tag(content="html { font-size: 125% !important }")
    page.locator(".calendarGrid [aria-current=date]").click()
    page.locator(".fixed .planLink").click()
    expect(page.locator(".group-lesson")).to_contain_text("География")
    assert not errors, errors
    print("Planner UI: dates, sorting, notes, board, reload, editing, themes and width OK")
    browser.close()
