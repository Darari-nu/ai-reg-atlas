#!/usr/bin/env python3
"""公開データ contests.json の検査。1つでも×があれば終了コード1で、公開しない。
使い方: python3 check.py 新しいファイル [--old いまのファイル] [--allow-change ID ...] [--allow-remove ID ...] [--today YYYY-MM-DD]"""
import json,re,sys,argparse,os
from datetime import datetime,date,timedelta,timezone
from urllib.parse import urlsplit
JST=timezone(timedelta(hours=9))
REQ={"id","name","host","country","kind","deadline","prize_short","prize","submit","works","ai_basis","fee","public","paid_plan","japan","rights","url","link_type","link_label","checked"}
OPT={"original_name","opens","time_stated","deadline_note","works_note","fee_note","public_note","plan_note","japan_note","caution"}
ENUM={"works":{"existing","new","unstated"},"fee":{"free","unstated"},"public":{"required","no","unstated"},"paid_plan":{"required","recommended","no","unstated"},"japan":{"yes","unstated"},"link_type":{"official","news"}}
LIMIT={"name":50,"prize_short":24,"link_label":30,"host":40,"country":12}
# まとめサイト・短縮リンク。公式リンクとしては使わない
NOT_OFFICIAL=("aifilmcontests.com","aimusic.events","theailiveshow.com","kajimelo.com","vidfare.com","jackrighteous.com","junyeo217.github.io","wevity.com","bhuntr.com","koubo.jp","run-digital.com","thinkyou.co.kr","all-con.co.kr","linkareer.com","prtimes.jp","prtimes.com","bit.ly","t.co","tinyurl.com","goo.gl","lnkd.in","forms.gle","google.com","notion.site","claude.ai","vidfare.com","aimusic.events","githubusercontent.com","filmfreeway.com","festhome.com")
def load_banned():
    p=os.path.join(os.path.dirname(os.path.abspath(__file__)),"banned-words.txt")
    if not os.path.exists(p): return []  # だれでも見られる場所には、この一覧を置かない
    return [w.strip() for w in open(p,encoding="utf-8") if w.strip() and not w.startswith("#")]
def dt(v):
    d=datetime.fromisoformat(v)
    if d.utcoffset()!=timedelta(hours=9): raise ValueError("日本時間(+09:00)ではない")
    return d
def no_dup(pairs):
    keys=[k for k,_ in pairs]
    if len(keys)!=len(set(keys)): raise ValueError("同じ項目が2回ある: %s"%keys)
    return dict(pairs)
def main():
    a=argparse.ArgumentParser();a.add_argument("new");a.add_argument("--old");a.add_argument("--allow-change",nargs="*",default=[]);a.add_argument("--allow-remove",nargs="*",default=[]);a.add_argument("--today");a=a.parse_args()
    now=datetime.fromisoformat(a.today+"T12:00:00+09:00") if a.today else datetime.now(JST)
    today=now.astimezone(JST).date();bad=[];warn=[]
    try: d=json.load(open(a.new,encoding="utf-8"),object_pairs_hook=no_dup)
    except Exception as e: print("× 読めない:",e);return 1
    old={}
    if a.old: old={c["id"]:c for c in json.load(open(a.old,encoding="utf-8"))["contests"]}
    if set(d)!={"version","updated","contests"} or d.get("version")!=1: bad.append("いちばん外の項目は version(1)・updated・contests だけ")
    L=d.get("contests") or []
    try:
        u=date.fromisoformat(d["updated"])
        if u>today: bad.append("updated が未来")
        if (today-u).days>1: bad.append("updated が今日になっていない（%s）"%u)
    except Exception: bad.append("updated が日付ではない")
    if not L: bad.append("コンテストが0件")
    banned=load_banned();ids=set();urls=set();live=0
    for c in L:
        i=c.get("id","(idなし)") if isinstance(c,dict) else "?"
        b=lambda m,i=i:bad.append(f"{i}: {m}")
        if not isinstance(c,dict): b("形がちがう");continue
        if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*",str(i)): b("id は英小文字・数字・ハイフンだけ")
        if i in ids: b("id が重なっている")
        ids.add(i)
        for k in sorted(REQ-set(c)): b(f"{k} がない")
        for k in sorted(set(c)-REQ-OPT): b(f"決めていない項目 {k}（内部メモは入れない）")
        for k,v in c.items():
            if k in("kind","submit"):
                if not(isinstance(v,list) and v and all(isinstance(x,str) and x.strip() for x in v)): b(f"{k} は文字のリスト")
            elif k=="time_stated":
                if v is not False: b("time_stated は、時刻の記載がないときだけ false で書く")
            elif not isinstance(v,str) or (not v.strip() and k!="country"): b(f"{k} が空か、文字ではない")
        if not isinstance(c.get("kind"),list) or set(map(str,c["kind"]))-{"song","video"}: b("kind は song / video")
        for k,ok in ENUM.items():
            if k in c and c[k] not in ok: b(f"{k} は {'・'.join(sorted(ok))} のどれか")
        for k,n in LIMIT.items():
            if len(str(c.get(k,"")))>n: b(f"{k} が長い（{n}文字まで）")
        text="\n".join("\n".join(map(str,v)) if isinstance(v,list) else str(v) for k,v in c.items() if k not in("url","id"))
        if max(map(len,text.split("\n")),default=0)>220: b("1つの文が長すぎる（220文字まで）")
        if re.search(r"[<>\x00-\x09\x0b-\x1f]",text): b("タグや制御文字が入っている")
        if re.search(r"https?://|www\.",text): b("文の中にリンクがある（リンクは url だけ）")
        if re.search(r"[\w.+-]+@[\w-]+\.\w|\d{2,4}-\d{3,4}-\d{4}",text): b("メールアドレスか電話番号が入っている")
        for w in banned:
            if w.lower() in text.lower(): b(f"公開しない言葉が入っている: {w}")
        try:
            e=dt(c["deadline"]);o=old.get(i)
            if (e-now).days>400: b("締切が1年以上先。年のまちがいでは")
            if e>=now: live+=1
            elif not o: b("新しく足したのに、締切が過ぎている")
            if "opens" in c and dt(c["opens"])>=e: b("募集開始が締切よりあと")
        except KeyError: pass
        except Exception as x: b(f"日時が読めない: {x}")
        try:
            k=date.fromisoformat(c["checked"]);age=(today-k).days
            if age<0: b("確認日が未来")
            elif i not in old and age>7: b("新しく足したのに、確認日が1週間より前")
            elif dt(c["deadline"])>=now and age>35: b("募集中なのに、35日より長く見直していない")
            elif dt(c["deadline"])>=now and age>8: warn.append(f"{i}: 確認日が{age}日前。公式ページを見直す")
        except Exception: b("checked が日付ではない")
        try:
            s=urlsplit(c["url"]);h=(s.hostname or "").lower()
            if s.scheme!="https" or "." not in h or s.username or s.port: b("url が https の正しい形ではない")
            if re.search(r"[\s<>\"'\\]|%|\.\.",c["url"]) or re.search(r"(token|session|auth|utm_)",c["url"],re.I): b("url に余分な文字や追跡用の文字がある")
            if any(h==x or h.endswith("."+x) for x in NOT_OFFICIAL): b(f"公式のリンクではない: {h}")
            if c["url"] in urls: b("同じ url が2つある")
            urls.add(c["url"])
            if c.get("link_type")=="news" and not c.get("caution"): b("記事のリンクのときは caution が必要")
        except Exception: b("url が読めない")
        o=old.get(i)
        if o and i not in a.allow_change:
            for k in("deadline","url","fee","japan","link_type"):
                if o.get(k)!=c.get(k): b(f"{k} が変わった（{o.get(k)} → {c.get(k)}）。公式で確かめたら --allow-change {i}")
    for i,o in old.items():
        if i in ids: continue
        e=dt(o["deadline"])
        if e>=now and i not in a.allow_remove: bad.append(f"{i}: 募集中なのに消えた。理由を確かめたら --allow-remove {i}")
    if old and live==0: bad.append("募集中が0件になった。本当に0件か、人が見る")
    for w in warn: print("△",w)
    for b in bad: print("×",b)
    print(f"{'× 公開しない' if bad else '○ 合格'}: 全部{len(L)}件、受付中と募集前{live}件、×{len(bad)}、△{len(warn)}")
    return 1 if bad else 0
sys.exit(main())
