"""Member-only shifts, month boundaries and mobile layout in Duty-Demo."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    p = browser.new_page(viewport={"width": 360, "height": 800}, is_mobile=True,
                         has_touch=True, timezone_id='UTC', reduced_motion="reduce")
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    origin = "https://example.invalid/demo"
    p.route("**/*", lambda r: r.fulfill(path=Path("Duty-Demo.html"))
            if r.request.url == origin else r.abort())
    p.clock.install(time="2028-01-31T12:00:00Z")
    p.goto(origin)
    p.locator(".overview").wait_for()
    p.evaluate("""() => {
      const days = JSON.parse(localStorage.dutyExample2_bat_v12_schedules);
      const shift = (title, id, memberId, extra={}) => ({title,id,memberId,...extra});
      days['2028-01-04'] = {slots:[], batteryDutyIds:['test0','test1']};
      days['2028-01-13'] = {slots:[
        shift('Ночная смена','A','test0',{start:'20:00',end:'08:00'}),
        shift('Уборка класса','B','test0',{isPenalty:true}),
        shift('Чужая смена','C','test1')
      ],batteryDutyIds:['test0']};
      days['2028-01-15'] = {slots:[shift('Чужая смена','D','test1')]};
      days['2028-01-18'] = {slots:[shift('Уборка класса','E','test0',{isPenalty:true})]};
      days['2027-12-30'] = {slots:[shift('Прошлый год','F','test0')]};
      days['2028-02-29'] = {slots:[shift('Последний день','G','test0')]};
      localStorage.dutyExample2_bat_v12_schedules = JSON.stringify(days);
    }""")
    p.reload()
    p.locator(".day2 button.item").first.click()
    p.get_by_text("Открыть карточку бойца", exact=True).click()
    cal = p.locator(".memberCal")
    day = lambda iso: cal.locator('[data-date="'+iso+'"]')
    selected = cal.locator("[aria-pressed=true]")
    prev = cal.get_by_label("Предыдущий месяц")
    nxt = cal.get_by_label("Следующий месяц")
    expect(selected).to_have_attribute("data-date", "2028-01-31")
    expect(day("2028-01-04").locator("[data-kind=battery]")).to_have_count(1)
    expect(day("2028-01-15")).to_have_attribute("data-duty", "false")
    expect(day("2028-01-13").locator("i")).to_have_count(3)
    day("2028-01-13").click()
    details = cal.locator(".memberDay")
    expect(details).to_contain_text("20:00–08:00")
    expect(details).to_contain_text("Уборка класса · Штраф")
    expect(details).to_contain_text("Наряд по батарее")
    expect(details).to_be_in_viewport(ratio=0.99)
    expect(details).not_to_contain_text("Чужая смена")
    count = cal.locator("[data-duty=true]").count()
    assert count == 6
    expect(cal.locator(".memberSummary")).to_contain_text("Дней в наряде · "+str(count))
    day("2028-01-15").click()
    expect(details).to_contain_text("Нет назначений")
    prev.click()
    expect(details).to_contain_text("Прошлый год")
    cal.get_by_text("Сегодня", exact=True).click()
    expect(selected).to_have_attribute("aria-current", "date")
    nxt.click()
    expect(cal.locator("[data-date]")).to_have_count(29)
    day("2028-02-29").click()
    expect(details).to_contain_text("Последний день")
    nxt.click()
    expect(cal.locator(".memberSummary")).to_contain_text("Дней в наряде · 0")
    p.keyboard.press("Escape")
    p.get_by_text("Понятно", exact=True).click()
    p.locator("nav").get_by_text("Нагрузки", exact=True).click()
    p.locator("summary").filter(has_text="Личный состав").click()
    roster = p.get_by_label("Карточка курсанта")
    roster.select_option("test0")
    prev.click()
    roster.select_option("test1")
    expect(selected).to_have_attribute("data-date", "2028-01-31")
    day("2028-01-13").click()
    expect(details).to_contain_text("Чужая смена")
    expect(details).not_to_contain_text("Штраф")
    p.add_style_tag(content="html {font-size:125%}")
    for width in [320, 360, 412]:
        p.set_viewport_size({"width":width, "height":740})
        assert cal.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
    assert not errors, errors
    print("Member shifts, battery, penalty, night, leap day, year and roster switch OK")
