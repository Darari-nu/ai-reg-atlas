# 公開ページ（darari-nu.com/kaizen/）用に写す：python3 build/to_hp.py <ai-kaizen-hub の手元の写し>
# build.py を動かしたあとに使う。index.html の先頭だけ公開用に直し、いま使う絵だけを public/kaizen/ に置く
import os,re,shutil,sys
B=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));O=os.path.join(sys.argv[1],'public','kaizen')
U='https://darari-nu.com/kaizen/'
t=open(B+'/index.html',encoding='utf-8').read()
t,n=re.subn(r'<meta name="claude:search"[^>]*>\n','',t);assert n==1  # 非公開ページだけで使う説明
a='<meta property="og:type" content="website">\n';assert t.count(a)==1
t=t.replace(a,'<link rel="canonical" href="'+U+'">\n<link rel="icon" href="/favicon.svg" type="image/svg+xml">\n'+a+'<meta property="og:url" content="'+U+'">\n<meta property="og:image" content="https://darari-nu.com/images/og-default.jpg">\n<meta name="twitter:card" content="summary_large_image">\n')
os.makedirs(O+'/img',exist_ok=True)
open(O+'/index.html','w',encoding='utf-8').write(t)
im=sorted(set(re.findall(r'"src": "(img/[^"]+)"',t)));assert im
for f in im:shutil.copyfile(B+'/'+f,O+'/'+f)
print(len(t),im)
