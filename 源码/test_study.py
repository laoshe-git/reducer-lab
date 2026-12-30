from playwright.sync_api import sync_playwright
from pathlib import Path
root=Path(__file__).resolve().parent.parent
(root/"审计记录").mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(channel='chrome',args=['--use-angle=metal'])
 for s in [1,2]:
  page=b.new_page(viewport={'width':1440,'height':900})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto((root/'机械设计基础课程设计实训平台.html').as_uri())
  page.wait_for_selector('#form')
  page.evaluate('s=>{LAB.setScheme(s);LAB.act.fill();delete LAB.S.raw.Ls;LAB.go("design")}',s)
  page.click('[data-step="5"]')
  page.click('[data-act=assist]')
  assert page.evaluate('LAB.S.assisted.Ls && LAB.S.raw.Ls')
  page.locator('#panel').screenshot(path=root/f'审计记录/方案{s}分组.png')
  page.evaluate('LAB.act.make()')
  page.evaluate('LAB.go("report")')
  assert page.locator('.moment tbody tr').count()==4*s
  assert '（辅助）' in page.locator('article').inner_text()
  page.locator('.moment').screenshot(path=root/f'审计记录/方案{s}弯扭校核.png')
  assert page.locator(".shaftPlot svg").count()==s+1
  page.pdf(path=root/f"审计记录/方案{s}说明书样例.pdf",prefer_css_page_size=True,print_background=True)
  print(s,page.locator('.moment').inner_text()[:300],errors)
  assert not errors
  page.close()
 b.close()
