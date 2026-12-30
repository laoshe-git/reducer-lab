"""浏览器测试，分段，可同时运行：python3 test_ui.py 段名 [截图目录]
fill 逐格填写与零件导出　guide 设计指导　asm 整机装配、试车、说明书　bad 不合理设计　small 窄屏　marks 装配标注是否重叠　段名后加 2 为二级减速器方案　switch 方案切换与旧进度"""
import sys,json,zipfile,struct
from pathlib import Path
from playwright.sync_api import sync_playwright
part=sys.argv[1];two=part.endswith('2');part=part.rstrip('2');SX='s2-' if two else '';root=Path(__file__).resolve().parent;page_url=(root.parent/'机械设计基础课程设计实训平台.html').as_uri()
out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'校样';out.mkdir(exist_ok=True)
errs=[]
def check(name,ok,x=''):
    print(('通过 ' if ok else '失败 ')+name,x);ok or errs.append(name)
def body():
    if part=='fill':
        fill()
    elif part=='asm':
        seed();asm()
    elif part=='bad':bad2() if two else bad()
    elif part=='guide':guide()
    elif part=='switch':switch()
    elif part=='marks':marks()
    else:small()
def guide():
    # 设计指导：打勾、取值范围的出现条件、跳转、开关与保存
    ref=p.evaluate("LAB.K.reference(LAB.S.task)");m=p.locator('#r-motor .adv');k='i1' if two else 'ib'
    check('计算前不给范围',m.inner_text()=='' and p.locator('#guide li.cur').count()==1)
    for x in ['Pw','nw','eta','Pd']:p.locator('#f-'+x).fill(ref[x])
    check('算对后给出范围','额定功率取 4 kW' in m.inner_text(),m.inner_text());p.locator('#f-Pd').fill('9');check('前面算错时不给范围',m.inner_text()=='')
    p.locator('#f-Pd').fill(ref['Pd']);p.locator('#f-motor').select_option(ref['motor']);p.locator('#f-itot').fill(ref['itot']);check('传动比范围','可取' in p.locator(f'#r-{k} .adv').inner_text(),p.locator(f'#r-{k} .adv').inner_text())
    check('计算项不给结果',p.locator('.field.calc .adv').evaluate_all("a=>a.every(e=>!e.textContent)"));p.locator('[data-act=check]').click();check('完成的步骤打勾',p.locator('#guide li.ok').count()>=2);p.evaluate("document.querySelector('#panel').scrollTop=0");shot('50-guide1')
    p.evaluate("()=>{LAB.act.fill()}");p.locator('[data-step="6"]').click();check('全部打勾',p.locator('#guide li:not(.ok)').count()==0);p.locator('.fix summary').click();shot('51-guide6');p.locator('.fix [data-goto="4"]').first.click();check('跳转到第 4 步','轴、轴承与联轴器' in p.locator('#panel h2').inner_text())
    p.locator('[data-act=flow]').click();shot('52-flow');check('设计步骤表',p.locator('#dlg tbody tr').count()>=20);p.locator('#dlg [data-goto="2"]').first.click();check('从设计步骤跳转',not p.evaluate("document.querySelector('#dlg').open") and p.locator('#panel h2').inner_text().startswith('2'))
    p.locator('#advOn').uncheck();check('可关闭取值范围',p.locator('.adv').evaluate_all("a=>a.every(e=>!e.textContent)"));p.locator('#guide>summary').click();p.wait_for_timeout(500);p.reload();p.wait_for_selector('#form');check('开关状态保留',not p.evaluate("document.querySelector('#guide').open") and not p.locator('#advOn').is_checked())
    # 校核不合格时给出返回的步骤
    p.evaluate("""()=>{let r=LAB.S.raw,K=LAB.K;Object.assign(r,%s);let d=K.derive(LAB.S.task,r);for(let x of K.fields)if(x.kind==='calc')r[x.id]=K.f(d[x.key],x.dec);LAB.go('design')}"""%("{brgM:'6205'}" if two else "{brgH:'6206'}"));p.locator('[data-step="6"]').click();b=p.locator('#checks [data-goto="4"]');check('不合格项有返回按钮',b.count()>=1,b.count());b.first.click();check('返回第 4 步',p.locator('#panel h2').inner_text().startswith('4'))
def seed(full=False):
    p.evaluate("()=>{LAB.act.fill();LAB.act.make();}");full and p.evaluate("LAB.act.fastall()")
def shot(n):p.wait_for_timeout(750);p.screenshot(path=str(out/f'{SX}{n}.png'))
def fill():
    shot('01-start')
    ref=p.evaluate("LAB.K.reference(LAB.S.task)");F=p.evaluate("LAB.K.fields.map(x=>({id:x.id,step:x.step,kind:x.kind}))")
    for s in range(1,7):
        for x in [x for x in F if x['step']==s]:
            v=ref[x['id']];e=p.locator('#f-'+x['id'])
            if x['kind']=='pick':e.select_option(v)
            else:e.fill('2000*1.5/1000' if x['id']=='Pw' else ('999' if x['id']=='T1' else v))
        p.locator('[data-act=check]').click()
        if s==1:
            check('错误结果被标出',p.locator('#r-T1.bad').count()==1);check('下一步锁住',p.locator('#nextStep').is_disabled());check('算式求值',p.locator('#f-Pw').input_value()=='3',p.locator('#f-Pw').input_value())
            p.locator('[data-act=check]').click();check('两次后给出代入式','9550' in p.locator('#r-T1 .help').inner_text());shot('02-wrong')
            p.locator('#f-T1').fill(ref['T1']);p.locator('[data-act=check]').click()
        check(f'第 {s} 步通过',p.evaluate(f"LAB.K.stepState({s},LAB.S.task,LAB.S.raw).done"));shot(f'03-step{s}')
        if s<6:p.locator('#nextStep').click()
    p.locator('#makeBtn').click();shot('04-parts');p.locator('[data-act=clash]').click();p.wait_for_timeout(900);check('合格设计无干涉','无干涉' in p.locator('#partinfo').inner_text());shot('05-clash')
    p.locator('.card[data-ps=%s]'%('gear4' if two else 'gear')).click();shot('06-gear');two and (p.locator('.card[data-ps=shaftM]').click(),shot('06-shaftM'),p.locator('.card[data-ps=shaftL]').click(),shot('06-shaftL'));p.locator('.card[data-ps=base]').click();shot('07-base');p.locator('.card[data-ps=pinion]').click();shot('07-pinion')
    p.locator('[data-act=stl]').click();
    with p.expect_download() as d:p.locator('[data-act=dostl]').click()
    z=out/(SX+'stl.zip');d.value.save_as(z);q=zipfile.ZipFile(z);check('ZIP 完整',q.testzip() is None,len(q.namelist()));import re
    for n in q.namelist():
        if n.endswith('.stl'):
            dd=q.read(n);assert struct.unpack('<I',dd[80:84])[0]*50+84==len(dd)
def asm():
    p.evaluate("LAB.go('asm')");shot('08-asm1')
    # 故意装错
    p.locator('[data-item=bearingL]').click();p.locator('#where [data-site=brL]').click();check('次序错误有解释','应先装齿轮' in p.locator('#asmmsg').inner_text())
    p.locator('#where [data-site=brH]').click();check('型号错误有解释','内径' in p.locator('#asmmsg').inner_text());shot('09-wrong')
    if two:
        for it,si,w in [('gear2','seat4','高速级大齿轮'),('key4','kw2','截面'),('slingM','slL','内孔')]:
            p.locator(f'[data-item={it}]').click();p.locator(f'#where [data-site={si}]').click();t=p.locator('#asmmsg').inner_text();check('装错解释 '+it,w in t,t)
    steps=p.evaluate("LAB.Y.steps.map(s=>[s.id,s.site,s.st])");order={2:['setH','setL','cover','dowel']};cur=1
    for i,(id,site,st) in enumerate(steps):
        if st!=cur:
            check(f'装配第 {cur} 段完成',p.locator('[data-stage="%d"].main'%st).count()==1);shot(f'10-stage{cur}');p.locator('[data-stage="%d"].main'%st).click();cur=st;shot(f'10-stage{st}-start')
        if id==('gear2' if two else 'gear'): # 拖放
            p.wait_for_timeout(700) # 上一件装好后标注会滑动重排，等它停稳
            a=p.locator(f'[data-item={id}]').bounding_box();t=p.locator(f'#sites [data-site={site}] b').bounding_box()
            p.mouse.move(a['x']+40,a['y']+40);p.mouse.down();p.mouse.move(a['x']-60,a['y']+30,steps=4);p.mouse.move(t['x']+15,t['y']+15,steps=8);p.mouse.up();check('拖放安装',p.evaluate("LAB.S.done.length>1"));continue
        p.locator(f'[data-item={id}]').click();p.locator(f'#where [data-site={site}]').click()
        if not p.evaluate("id=>LAB.S.done.includes(id)",id):check('安装 '+id,False,p.locator('#asmmsg').inner_text())
    shot('10-stage5');check('全部步骤装完',p.evaluate("LAB.S.done.length===LAB.Y.steps.length"),len(steps))
    p.locator('[data-act=toTest]').click();shot('11-test');p.locator('[data-act=runstop]').click();p.wait_for_timeout(3800);check('试车合格','试车合格' in p.locator('#runmsg').inner_text());shot('12-run')
    for k in p.evaluate('LAB.X.looks.slice(1).map(x=>x[0])'):p.locator(f'[data-look={k}]').click();shot('13-'+k)
    p.locator('[data-look=all]').click();p.locator('#guess').select_option(index=3);p.locator('[data-act=loadtest]').click();p.wait_for_selector('#loadmsg .note',timeout=30000);check('加载试验有结论','最先达到' in p.locator('#loadmsg').inner_text(),p.locator('#loadmsg').inner_text()[:60]);check('有验证结论','设计合格' in p.locator('#loadmsg').inner_text());p.locator('#loadmsg').scroll_into_view_if_needed();shot('14-load')
    p.locator('#tabs [data-tab=report]').click();p.wait_for_timeout(1500);p.locator('#sum').fill('带的根数余量最小。');shot('15-report');p.locator('[data-act=export]')
    p.emulate_media(media='print');p.evaluate("document.querySelector('.sumtext').textContent=LAB.S.sum");p.pdf(path=str(out/(SX+'report.pdf')),prefer_css_page_size=True,print_background=True);p.emulate_media(media='screen')
    with p.expect_download() as d:p.locator('[data-act=export]').click()
    d.value.save_as(out/(SX+'progress.json'));check('进度文件',json.loads((out/(SX+'progress.json')).read_text())['v']==1)
def bad():
    # 不合理的设计：高速轴换轻系列轴承、少一根带、齿轮改窄
    seed(True);p.wait_for_timeout(500);p.reload();p.wait_for_selector('#form');check('刷新后进度保留',p.evaluate('LAB.S.done.length')==32)
    p.evaluate("""()=>{let r=LAB.S.raw,K=LAB.K;Object.assign(r,{brgH:'6206',zb:'2',b2:'40',b1:'45',lG:'32',lP:'28'});let d=K.derive(LAB.S.task,r);for(let x of K.fields)if(x.kind==='calc')r[x.id]=K.f(d[x.key],x.dec);LAB.go('design')}""")
    p.locator('[data-step="6"]').click();p.wait_for_timeout(400);check('改动后提示重做',p.locator('#makeBtn').inner_text()=='重新生成零件');shot('16-bad');p.locator('#makeBtn').click();shot('17-changed');check('列出受影响零件','个零件' in p.locator('#dlg').inner_text(),p.locator('#dlg .chips').inner_text().replace('\n',' '));p.locator('[data-act=close]').click()
    p.evaluate("LAB.act.fastall()");p.locator('[data-act=runstop]').click();p.wait_for_timeout(4200);t=p.locator('#runmsg').inner_text();check('不合格设计在试车中暴露','试车不合格' in t and 'V 带根数' in t,t.replace('\n',' ')[:260]);shot('18-badrun')
    p.locator('[data-act=loadtest]').click();p.wait_for_selector('#loadmsg .note',timeout=30000);print(p.locator('#loadmsg').inner_text());check('结论为不合格','设计不合格' in p.locator('#loadmsg').inner_text());shot('19-badload')
    # 装不起来的设计
    p.evaluate("""()=>{LAB.S.raw.brgL='6208';LAB.go('design')}""");p.locator('[data-step="4"]').click();p.wait_for_timeout(500);check('内径不符被拦下','无法装配' in p.locator('#checks').inner_text());check('不能生成',not p.evaluate("LAB.K.stepState(4,LAB.S.task,LAB.S.raw).done"));shot('20-hard')
def bad2():
    seed()
    # 典型错误一：高速级传动比分得太大，大齿轮碰低速轴
    p.evaluate('''()=>{let r=LAB.S.raw,K=LAB.K;Object.assign(r,{z2:'127',z4:'57',z3:'25'});let d=K.derive(LAB.S.task,r);for(let x of K.fields)if(x.kind==='calc')r[x.id]=K.f(d[x.key],x.dec);LAB.go('design')}''')
    p.locator('[data-step="4"]').click();p.wait_for_timeout(500);t=p.locator('#checks').inner_text();check('大齿轮碰低速轴被拦下','无法装配' in t and '高速级大齿轮与低速轴干涉' in t);check('相碰处画出来并标红','红色' in p.locator('#caption').inner_text());shot('16-hit')
    p.evaluate('''()=>{LAB.act.fill();LAB.go('design')}''');p.wait_for_timeout(500);check('改好后红色消失','红色' not in p.locator('#caption').inner_text())
    # 典型错误二：联轴器只顾高速轴，装不上电动机轴
    p.evaluate('''()=>{LAB.act.fill();Object.assign(LAB.S.raw,{coupH:'LX1'});LAB.go('design')}''');p.locator('[data-step="4"]').click();p.wait_for_timeout(400);check('联轴器配不上电动机轴','与电动机轴径 ⌀28 不符' in p.locator('#checks').inner_text())
    # 能装但不合格：油浅、中间轴轴承小、间距小
    p.evaluate('''()=>{LAB.act.fill();let r=LAB.S.raw,K=LAB.K;Object.assign(r,{brgM:'6205',oil:'14',b4:'44',b3:'50',lG:'36'});let d=K.derive(LAB.S.task,r);for(let x of K.fields)if(x.kind==='calc')r[x.id]=K.f(d[x.key],x.dec);LAB.go('design');LAB.act.make();}''');p.wait_for_timeout(500);t=p.locator('#dlg').inner_text();check('列出受影响零件','个零件' in t,p.locator('#dlg .chips').inner_text().replace('\n',' '));p.locator('[data-act=close]').click()
    p.evaluate('LAB.act.fastall()');p.locator('[data-act=runstop]').click();p.wait_for_timeout(4200);t=p.locator('#runmsg').inner_text();check('不合格设计在试车中暴露','中间轴轴承寿命' in t and '高速级浸油' in t,t.replace('\n',' ')[:420]);shot('18-badrun')
    p.locator('[data-act=loadtest]').click();p.wait_for_selector('#loadmsg .note',timeout=30000);t=p.locator('#loadmsg').inner_text();check('结论为不合格','设计不合格' in t,t[:70]);shot('19-badload')
def switch():
    # 第一版导出的进度没有方案字段，应按方案一打开
    seed(True);n=p.evaluate('LAB.S.done.length');p.evaluate("()=>{let q=JSON.parse(JSON.stringify(LAB.S));delete q.scheme;delete q.other;window.__old=JSON.stringify(q)}");old=p.evaluate('__old');fn=out/'old.json';fn.write_text(old)
    p.evaluate("LAB.go('design')");p.locator('[data-step="1"]').click();p.locator('#sch').select_option('2');p.wait_for_timeout(500);check('切到方案二是空白进度',p.evaluate("LAB.S.scheme===2&&!LAB.S.built&&LAB.S.done.length===0"));check('零件页锁住',p.locator('#tabs [data-tab=parts]').is_disabled());shot('30-scheme2')
    p.evaluate("()=>{LAB.act.fill();LAB.act.make();LAB.act.fastall()}");m=p.evaluate('LAB.S.done.length');p.wait_for_timeout(400);p.reload();p.wait_for_selector('#form');check('刷新后仍在方案二',p.evaluate('LAB.S.scheme===2&&LAB.S.done.length')==m,m)
    p.locator('[data-step="1"]').click();p.locator('#sch').select_option('1');p.wait_for_timeout(500);check('切回方案一进度还在',p.evaluate('LAB.S.done.length')==n,n);p.locator('#tabs [data-tab=test]').click();p.wait_for_timeout(500);check('方案一可以试车','V 带' in p.locator('#panel').inner_text());shot('31-back1')
    p.evaluate("LAB.go('design')");p.locator('#sch').count() or p.locator('[data-step="1"]').click();p.locator('#sch').select_option('2');p.wait_for_timeout(400);p.locator('#file').set_input_files(str(fn));p.wait_for_timeout(700);check('旧进度文件按方案一打开',p.evaluate('LAB.S.scheme===1&&LAB.S.done.length')==n);p.locator('#tabs [data-tab=test]').click();p.wait_for_timeout(400);check('旧进度可以试车',p.locator('#rs').count()==1)
MARK='''()=>{let c=document.querySelector('#view canvas').getBoundingClientRect(),L=LAB.labs,R=L.map(s=>s.el.getBoundingClientRect()),ov=0,outb=0,cr=0,cov=0,len=0
 const o=(p,q,r)=>Math.sign((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])),X=(a,b)=>o(a[0],a[1],b[0])!=o(a[0],a[1],b[1])&&o(b[0],b[1],a[0])!=o(b[0],b[1],a[1])
 for(let i=0;i<L.length;i++){let r=R[i];if(r.left<c.left||r.right>c.right||r.top<c.top||r.bottom>c.bottom)outb++;len=Math.max(len,Math.hypot(L[i].x-L[i].cx,L[i].y-L[i].cy))
  for(let j=0;j<L.length;j++){if(i<j){let q=R[j];if(r.left<q.right&&q.left<r.right&&r.top<q.bottom&&q.top<r.bottom)ov++;if(X([[L[i].x,L[i].y],[L[i].cx,L[i].cy]],[[L[j].x,L[j].y],[L[j].cx,L[j].cy]]))cr++}
   if(i!=j){let x=L[j].x+c.left,y=L[j].y+c.top;if(x>r.left-3&&x<r.right+3&&y>r.top-3&&y<r.bottom+3)cov++}}}
 return [L.length,ov,cr,outb,cov,Math.round(len)]}'''
def marks():
    # 五段装配、五个视角：标注互不重叠、引线不交叉、不出界、不盖住别的点
    seed();p.evaluate("LAB.go('asm')");tot=[0]*4;n=0
    for st in range(1,6):
        for v in ['','iso','top','front','side']:
            if v:p.locator(f'[data-view={v}]').click()
            p.wait_for_timeout(1300);m=p.evaluate(MARK);tot=[a+x for a,x in zip(tot,m[1:5])];n+=m[0]
            v or shot(f'40-marks{st}')
        p.evaluate('LAB.act.fast()');p.wait_for_timeout(200)
        if st<5:p.locator(f'[data-stage="{st+1}"].main').click()
    check('标注不重叠、不交叉、不出界',tot==[0]*4 and n>100,(n,tot))
def small():
    # 窄屏
    seed(True)
    for w,h in [(1100,760),(390,844)]:
        p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(400);check(f'{w} 宽无横向溢出',p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"));shot(f'21-w{w}')
with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--use-angle=metal']);ctx=b.new_context(viewport={'width':1440,'height':900},accept_downloads=True);p=ctx.new_page();p.set_default_timeout(6000)
    p.on('pageerror',lambda e:errs.append('PAGEERROR '+str(e)[:300]));p.on('console',lambda m:m.type=='error' and errs.append('console '+m.text[:200]));p.on('dialog',lambda d:d.accept())
    p.goto(page_url);p.wait_for_selector('#form')
    if two:p.locator('#sch').select_option('2');p.wait_for_timeout(300)
    try:body()
    except Exception as e:
        import traceback;print(''.join(traceback.format_exc().splitlines(True)[-14:])[:1500]);p.screenshot(path=str(out/f'crash-{SX}{part}.png'));errs.append('中断')
    b.close()
print(sys.argv[1],'错误',errs or '无');sys.exit(bool(errs))
