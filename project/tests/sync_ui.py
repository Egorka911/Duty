from playwright.sync_api import sync_playwright
from pathlib import Path
from datetime import datetime, timezone
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
 p=b.new_page(viewport={'width':360,'height':800},is_mobile=True,reduced_motion='reduce',timezone_id='UTC')
 p.set_default_timeout(5000)
 errors=[];p.on("pageerror",lambda e:errors.append(str(e)))
 p.add_init_script('window.Telegram={WebApp:{ready(){},expand(){},initData:"fixture",initDataUnsafe:{user:{id:5}}}}')
 d=datetime.now(timezone.utc).date().isoformat()
 day=dict(date=d,note='Original',slots=[],batteryDutyIds=[])
 remote=dict(updated_at="v1",state_json=dict(members=[],schedules={d:day}))
 hold=[]; saves=[]; pause=False;fail=False;role='owner'
 def route(r):
  if r.request.url=='https://example.invalid/':return r.fulfill(path=Path('dist/index.html'))
  if '/functions/v1/duty-access' not in r.request.url:return r.abort()
  q=r.request.post_data_json
  a=q['action']
  if a=='list':return r.fulfill(json=[])
  if a=='read':
   if pause:hold.append(r);return
   return r.fulfill(json=[remote])
  if a=='save':
   saves.append(q)
   if fail:return r.abort()
   return r.fulfill(json=dict(updated_at='v3'))
  r.fulfill(json=dict(status=role))
 p.route("**/*",route)
 p.add_init_script("localStorage.setItem('duty21Cached','1')")
 p.goto('https://example.invalid/')
 p.locator('.planLink').first.click()
 p.get_by_label('Добавить · Заметки').click()
 field=p.get_by_label("Текст заметки")
 field.fill('Important text')
 pause=True
 p.evaluate('window.dispatchEvent(new Event("online"))')
 p.wait_for_timeout(450)
 print('read pending',len(hold),'editor count',field.count())
 hold.pop().fulfill(json=[remote]);pause=False
 field.wait_for()
 assert field.input_value()=='Important text'
 p.get_by_label("Закрыть",exact=True).click()
 def tab(name): p.locator('nav').get_by_text(name,exact=True).click()
 tab('Календарь')
 p.locator('#day-card-'+d+' button').first.click()
 note=p.locator('textarea')
 print('old value',note.input_value())
 note.fill('my change')
 remote['updated_at']='v2'
 day['note']='second device'
 p.evaluate('window.dispatchEvent(new Event("online"))')
 p.get_by_text('second device',exact=False).first.wait_for(state='attached')
 p.get_by_role('button',name='Сохранить',exact=True).click()
 p.wait_for_timeout(350)
 assert not saves
 p.get_by_role('button',name='✕',exact=True).click()
 tab('План')
 p.get_by_label('Добавить · Заметки').click()
 field.fill('unsent note')
 p.evaluate("""() => {for(let n=1048576;n>=1;n=Math.floor(n/2)){try{while(true)localStorage.setItem('test'+localStorage.length,'x'.repeat(n))}catch(e){if(e.name!=='QuotaExceededError')throw e}}}""")
 fail=True
 p.get_by_role('button',name='Сохранить',exact=True).click()
 p.wait_for_timeout(350)
 assert p.locator('.storageAlert').is_visible()
 assert len(saves)==1
 p.reload()
 p.locator('.planLink').first.click()
 p.locator('.group-note').wait_for()
 print('after reload',p.locator('.group-note').inner_text())
 p.evaluate("localStorage.clear()")
 tab('Архив')
 p.get_by_text('Сбросить все данные',exact=False).click()
 remote['updated_at']='v4'
 day['note']='added while dialog open'
 fail=False
 pause=True
 p.evaluate('window.dispatchEvent(new Event("online"))')
 p.wait_for_timeout(450)
 hold.pop().fulfill(json=[remote]);pause=False
 p.wait_for_timeout(350)
 p.get_by_role('button',name='Сбросить',exact=True).click()
 p.wait_for_timeout(350)
 assert len(saves)==1
 role='approved'
 p.reload()
 p.locator('.planLink').first.click()
 p.locator('.group-note').wait_for()
 assert not p.locator('.group-note button').count()
 assert not errors,errors
 print('Editor refresh, note conflict, quota, concurrent reset and viewer OK')
 b.close()
