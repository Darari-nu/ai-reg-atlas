# weeks.json（週ごとの文と数字）を直して動かすと、トップが変わる。事例は rooms.js の C。本人の話は rooms.js の TRIED・MINE・MADE
import json,os,re
B=os.path.dirname(os.path.abspath(__file__));r=lambda f:open(B+'/'+f,encoding='utf-8').read()
W=json.loads(r('weeks.json'))[:2]  # 新しい2週だけ見せる
for w in W:
    assert re.fullmatch(r'\d{4}-\d\d-\d\d',w.get('start','')),w['key']+'：start（週の最初の日）がない'
    assert not w['label'].startswith('今週の'),w['key']+'：label に「今週の」は書かない（自動で付く）'
    assert os.path.exists(B+'/../'+w['img']['src']),w['img']['src']+' がない'
assert len(W)<2 or W[0]['start']>W[1]['start'],'新しい週をいちばん前に'
t=r('template.html')
for k,v in {'ROOMCSS':r('rooms.css'),'WEEKS':json.dumps(W,ensure_ascii=False),'JS':r('scene.js')+r('rooms.js')}.items():t=t.replace('@@'+k+'@@',v)
assert '@@' not in t
seen=re.sub(r'(?m)^\s*//.*$|/\*.*?\*/','',t,flags=re.S)  # 画面に出ないメモを除いて調べる
for ng in ['案のメモ','中小企業','小さい会社','小規模','町工場']:assert ng not in seen,'公開用にふさわしくない言葉：'+ng
open(os.path.dirname(B)+'/index.html','w',encoding='utf-8').write(t);print(len(t))
