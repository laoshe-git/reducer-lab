"""06、08、09、16 回归。所有页面均在临时 Chromium 上下文运行。目录使用浏览器私有目录句柄。"""
from pathlib import Path
import json
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent.parent
files=[root/"机械设计基础课程设计实训平台.html"]
errors=[]
choice=[True]

def open_lab(ctx,path=files[0],folder=False):
    page=ctx.new_page()
    page.set_default_timeout(45000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept() if choice[0] else d.dismiss())
    if folder:
        page.route('http://localhost/lab',lambda r:r.fulfill(path=path,content_type='text/html'))
        page.goto('http://localhost/lab')
    else:page.goto(path.as_uri())
    page.wait_for_selector('#form')
    return page

def saved(p):
    p.wait_for_selector('#saveState[data-kind=ok]')
def payload(q):
    return dict(name='作业.json',mimeType='application/json',buffer=json.dumps(q,ensure_ascii=False).encode())
def download(p,selector):
    with p.expect_download() as d:p.click(selector)
    return json.loads(d.value.path().read_text())
def upload(p,q):
    p.set_input_files('#file',payload(q))
    p.wait_for_selector('#toast.on')
def stores(p):
    return p.evaluate("""async()=>{const dir=await window.showDirectoryPicker(),out={};for await(let [n,h] of dir.entries())out[n]=JSON.parse(await (await h.getFile()).text());return out}""")

def names_and_copies(b):
    c=b.new_context()
    for i,f in enumerate(files):
        p=open_lab(c,f)
        assert p.input_value('#who')==''
        p.fill('#who','同学'+str(i));p.fill('#f-Pw',str(i+1));saved(p);p.close()
    for i,f in enumerate(files):
        p=open_lab(c,f)
        assert p.input_value('#who')=='同学'+str(i) and p.input_value('#f-Pw')==str(i+1)
        p.close()
    print('通过 原版恢复姓名及功率')
    a=open_lab(c)
    choice[0]=False
    a.fill('#who','新姓名');a.click('#f-Pw')
    assert a.input_value('#who')=='同学0'
    choice[0]=True
    a.fill('#who','新姓名');a.click('#f-Pw');saved(a)
    assert a.evaluate('LAB.S.name')=='新姓名'
    print('通过 改名取消与确认')
    d=open_lab(c)
    a.fill('#f-nw','130');saved(a);d.fill('#f-Pw','3.1')
    d.wait_for_function("document.querySelector('#saveState').textContent.includes('冲突副本')")
    d.click('#folder')
    clone=download(d,'#progressCopies [data-copy]')
    assert clone['raw']['Pw']=='3.1'
    d.close();a.reload();a.wait_for_selector('#f-nw')
    assert a.input_value('#f-nw')=='130'
    print('通过 不同标签主档保留与冲突副本可下载')
    a.click('[data-progress=reset]');a.click('#folder')
    assert a.locator('#progressCopies [data-copy]').count()==0
    c.close()

def files_and_models(b):
    c=b.new_context()
    p=open_lab(c)
    p.select_option("#sch","1")
    p.fill('#who','旧版作业');p.fill('#f-nw','2000*1.5/');saved(p)
    p.reload();p.wait_for_selector('#f-nw')
    assert p.input_value('#f-nw')=='2000*1.5/' and p.evaluate("LAB.S.raw.nw===''")
    p.select_option('#sch','2');p.fill('#f-Pw','2+');saved(p)
    q=download(p,'[data-progress=export]')
    assert q['other']['1']['drafts']['nw']=='2000*1.5/' and q['drafts']['Pw']=='2+'
    print('通过 两种方案半截算式单独恢复，不计入数值')
    invalid=[{**q,'done':None},{**q,'raw':{'motor':'不存在的电动机'}},{**q,'other':{'1':{**q['other']['1'],'log':None}}},{**q,'done':['abc']},{**q,'task':{**q['task'],'D':'220'}}]
    invalid.append({**q,'other':{'1':{**q['other']['1'],'backupId':'无效编号'}}})
    for bad in invalid:
        p.evaluate("document.querySelector('#toast').className=''")
        upload(p,{**bad,'name':'不可导入'})
        assert '原进度已保留' in p.inner_text('#toast'),p.inner_text('#toast')
        assert p.input_value('#who')=='旧版作业'
    print('通过 拦截六种损坏进度，主档与备用方案均不替换')
    p.click('[data-progress=reset]');upload(p,q)
    assert p.input_value('#f-Pw')=='2+' and p.evaluate('LAB.S.backupId')!=q['backupId']
    p.select_option('#sch','1');p.wait_for_selector('#f-nw')
    assert p.input_value('#f-nw')=='2000*1.5/'
    p.evaluate('()=>{LAB.act.fill();LAB.act.make();LAB.act.fastall()}')
    saved(p)
    assert p.evaluate('LAB.S.done.length')==32
    old=download(p,'[data-progress=export]')
    bad={**old,'built':{**old['built'],'raw':{**old['built']['raw'],'Pw':''}}}
    p.evaluate("document.querySelector('#toast').className=''")
    upload(p,bad)
    assert '原进度已保留' in p.inner_text('#toast') and p.evaluate('LAB.S.done.length')==32
    for edits in [dict(grp=8),dict(drafts={'Pw':'2000*1.5/'}),dict(log=[]),dict(attempts=[{'t':1,'guess':'不存在的限制项'}])]:
        p.evaluate("document.querySelector('#toast').className=''")
        upload(p,{**old,**edits})
        assert '原进度已保留' in p.inner_text('#toast') and p.evaluate('LAB.S.done.length')==32
    print('通过 组号与工况、算式与数值、日志与步骤、负载选项相互核对')
    for k in ['scheme','other','drafts','attempts','saveId','saveVersion','backupId','taskDrafts']:old.pop(k,None)
    for k in ['version','drafts','grp','tries','demo']:old['built'].pop(k,None)
    p.evaluate("()=>{LAB.go('design');LAB.act.make()}")
    assert p.evaluate('LAB.S.done.length')==32 and p.evaluate('LAB.S.rev')==1
    p.click('#tabs [data-tab=design]')
    p.select_option('#f-coup','LX3') if p.locator('#f-coup').count() else p.click('#cpOptions [data-cp=coup][value=LX3]')
    p.click('#makeBtn')
    p.wait_for_selector('#dlg[open]');p.click('#dlg [data-act=close]');p.click('#folder')
    archived=download(p,'#progressCopies [data-copy]:has-text("重生成前")')
    assert len(archived['done'])==32 and p.evaluate('LAB.S.done.length')==0
    assert archived['raw']==archived['built']['raw']==old['raw'] and archived['task']==archived['built']['task']
    p.click('#dlg [data-act=close]');p.evaluate("document.querySelector('#toast').className=''");upload(p,old)
    assert p.evaluate('LAB.S.done.length')==32 and p.evaluate('LAB.S.scheme')==1
    print('通过 原样重生成保留进度，有变化时可下载旧档，兼容早期装配文件')
    c.close()
    c=b.new_context()
    p=open_lab(c)
    p.evaluate("old=>localStorage.setItem('reducer-lab-v1',JSON.stringify(old))",old)
    p.reload();p.wait_for_selector('#form')
    assert p.evaluate('LAB.S.done.length')==32
    print("通过 旧本机进度恢复")
    c.close()

def folder_cases(b):
    c=b.new_context()
    c.add_init_script("""window.showDirectoryPicker=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('自动备份',{create:true})""")
    a=open_lab(c,folder=True)
    a.fill('#who','同学A');a.fill('#f-Pw','3');saved(a)
    a.click('#folder');a.click('#chooseDir')
    a.wait_for_selector('#folder[data-state=ok]');a.click('#dlg [data-act=close]')
    original=a.evaluate('LAB.S.backupId')+'.json'
    assert stores(a)[original]['raw']['Pw']=='3'
    for i in range(4):
        v=str(130+i);a.fill('#f-nw',v);a.reload();a.wait_for_selector('#form')
        a.wait_for_selector('#folder[data-state=ok]')
        assert a.input_value('#f-nw')==v and stores(a)[original]['raw']['nw']==v
    print('通过 4 次修改即刷新，目录重连后均与本机相同（私有目录句柄）')
    d=open_lab(c,folder=True);d.wait_for_selector('#folder[data-state=ok]')
    a.fill('#f-nw','140');saved(a);a.wait_for_selector('#folder[data-state=ok]')
    d.fill('#f-Pw','3.1');d.wait_for_function("document.querySelector('#saveState').textContent.includes('冲突副本')")
    assert stores(a)[original]['raw']['nw']=='140'
    d.close()
    print('通过 双页冲突不会覆盖目录主文件')
    a.evaluate("""async name=>{const dir=await showDirectoryPicker(),h=await dir.getFileHandle(name),s=JSON.parse(await (await h.getFile()).text());s.saveVersion+=8;s.raw.Pw='30';const w=await h.createWritable();await w.write(JSON.stringify(s));await w.close()}""", original)
    a.reload();a.wait_for_selector('#folder[data-state=bad]')
    assert stores(a)[original]['raw']['Pw']=='30'
    a.click('#folder');a.click('#resumeDir');a.wait_for_selector('#folder[data-state=ok]')
    assert len(stores(a))==2 and stores(a)[original]['raw']['Pw']=='30'
    print('通过 目录较新时保留原文件，可另存新文件')
    other=a.evaluate('LAB.S.backupId')+'.json'
    a.evaluate("""async name=>{const dir=await showDirectoryPicker(),h=await dir.getFileHandle(name),s=JSON.parse(await (await h.getFile()).text());s.raw.Pw='32';const w=await h.createWritable();await w.write(JSON.stringify(s));await w.close()}""", other)
    a.click('#resumeDir');a.wait_for_selector('#folder[data-state=bad]')
    assert stores(a)[other]['raw']['Pw']=='32'
    print('通过 同一版本的不同目录内容得到保留')
    a.click('#dlg [data-act=close]')
    a.fill('#f-nw','145');saved(a);a.reload();a.wait_for_selector('#folder[data-state=bad]')
    assert stores(a)[other]['raw']['Pw']=='32' and a.input_value('#f-nw')=='145'
    a.click('#folder')
    assert a.inner_text('#resumeDir')=='另存新文件'
    print('通过 本机继续修改并刷新后，已冲突的目录文件仍被保护')
    a.click('#stopDir');a.wait_for_timeout(400);a.reload();a.wait_for_selector('#form')
    assert a.inner_text('#folder')=='设置自动保存目录'
    c.close()

if __name__=='__main__':
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        print('Chrome',b.version)
        names_and_copies(b)
        files_and_models(b)
        folder_cases(b)
        b.close()
        assert not errors,errors
        print('存储回归完成，无页面异常')
