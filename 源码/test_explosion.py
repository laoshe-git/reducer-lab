from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(channel='chrome',args=['--use-angle=metal'])
 for scheme in (1,2):
  p=b.new_page(viewport={'width':1220,'height':800})
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:print(m.text[:200]) if m.type=='error' else None)
  p.set_default_timeout(10000)
  p.goto(sys.argv[1] if len(sys.argv)>1 else (root/'docs/index.html').as_uri())
  p.wait_for_selector('#form')
  p.evaluate('n=>{if(n===2)LAB.setScheme(n);LAB.act.fill();LAB.act.make();LAB.go("asm")}',scheme)
  assert not p.is_visible('#redOpen')
  for stage in (1,2,3):
   p.evaluate('n=>{LAB.S.done=LAB.Y.steps.filter(s=>s.st<=n).map(s=>s.id);LAB.go("asm")}',stage)
   assert p.is_visible('#redOpen')==(stage>=2)
   if stage==2:
    p.click('#redOpen');p.wait_for_selector('#redCanvas canvas');p.keyboard.press('Escape')
  p.evaluate('LAB.act.fastall()')
  for tab in ('test','asm','parts'):
   p.click('[data-tab="'+tab+'"]')
   count=p.evaluate('LAB.S.done.length')
   p.click('#redOpen');p.wait_for_selector('#redDialog[open] canvas')
   p.wait_for_timeout(350)
   if tab=='asm':p.screenshot(path=f'/tmp/reducer-explode-{scheme}.png')
   p.locator('#redAmount').press('Home')
   p.click('[data-angle=top]');p.locator('#redAmount').press('End')
   p.click('#redExit')
   assert count==p.evaluate('LAB.S.done.length')
  p.click('[data-tab="asm"]')
  p.set_viewport_size({'width':390,'height':844})
  p.click('#redOpen')
  assert p.locator('#redExit').bounding_box()['x']<390
  p.keyboard.press('Escape')
  assert not errors,errors
  print('通过',scheme,flush=True)
  p.close()
