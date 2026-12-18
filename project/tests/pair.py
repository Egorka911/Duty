from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader'])
 for native in [True,False]:
  p=b.new_page(viewport={'width':360,'height':785},has_touch=True,is_mobile=True)
  p.set_default_timeout(6200)
  errors=[];calls=[]
  p.on('pageerror',lambda e: errors.append(str(e)[:90]))
  origin='https://appassets.androidplatform.net' if native else 'https://egorka911.github.io'
  def route(r):
   if r.request.url==origin+'/index.html':return r.fulfill(path=Path('android/assets/index.html' if native else 'dist/index.html'))
   if '/functions/v1/duty-' not in r.request.url:return r.abort()
   if r.request.method=='OPTIONS':return r.fulfill(status=204,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*'})
   q=r.request.post_data_json
   a=q['action'];calls.append(a)
   if native and a!='exchange':assert q.get("session")=='d'*64
   data={'status':'owner'}
   if a=='read':data=[dict(updated_at='2026-01-01',state_json=dict(members=[],schedules={}))]
   if a=='list':data=[]
   if a=='exchange':data=dict(session='d'*64,id='123')
   if a=='issue':data=dict(code='f'*20)
   r.fulfill(json=data,headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'*'})
  p.route('**/*',route)
  if native:p.add_init_script('window.DutyNative={token:()=>sessionStorage.token||"",user:()=>"123",save:t=>sessionStorage.token=t,clear:()=>sessionStorage.clear()}')
  else:p.add_init_script('window.Telegram={WebApp:{ready(){},expand(){},initData:"fixture",initDataUnsafe:{user:{id:5}}}}')
  p.goto(origin+'/index.html')
  p.wait_for_timeout(2050)
  if native:
   p.get_by_placeholder("Код из Telegram").fill("f"*20)
   p.get_by_text("Войти",exact=True).tap()
   p.wait_for_timeout(2100)
  p.locator('.balance').wait_for()
  assert not p.locator('.mast .dutyMark').count()
  p.locator('nav').get_by_text('Архив').tap()
  if native:p.get_by_text("Выйти на телефоне").wait_for()
  else:
   p.get_by_text('Подключить Android').tap()
   p.get_by_text('Скопировать код').wait_for()
  print(native,calls,errors,flush=True)
  assert not errors
  p.close()
