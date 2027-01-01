const Scene=(()=>{
const $=(s,r=document)=>[...r.querySelectorAll(s)],id=i=>document.getElementById(i);
const pg=id('home'),mo=id('mo'),cv=id('cv'),g=cv.getContext('2d'),fr=id('fr'),im=fr.firstElementChild,calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const COL=['#1d3f82','#8d2140','#12614a','#c98f00'],FONT='"Zen Old Mincho",serif';
let wk=0,WEEK=WEEKS[0],run=0,S=null;const mode=1,letter=true; // false にすると、前の点の月にもどる
const rnd=s=>()=>((s=Math.imul(s^s>>>15,2246822519)+0x9e3779b9|0,(s^s>>>13)>>>0)/4294967296);
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);
/* moon: part = count of the source, one dot each / phase = real shape of the moon on that day (no number to show) */
let N,K,DOT,rk,sq;
function phase(d){const a=((Date.parse(d+'T12:00:00Z')/864e5+2440587.5-2451550.1)/29.530588853%1+1)%1;return a}
function dots(m){
 const ph=m.kind==='phase',a=ph?phase(m.date):0,per=ph?1:Math.max(1,Math.ceil(m.total/15000));N=ph?1800:Math.round(m.total/per);K=ph?0:Math.round(m.on/per);DOT=[];rk=Math.sqrt(15000/N);sq=1-.0052*rk*(N>9999?0:1.15);
 const t=(ph?0:24)*Math.PI/180,k=Math.cos(2*Math.PI*a);
 for(let i=0;i<N;i++){const r=Math.sqrt((i+.5)/N)*sq,q=(i+.5)*Math.PI*(3-Math.sqrt(5)),x=r*Math.cos(q),y=r*Math.sin(q),u=x*Math.cos(t)-y*Math.sin(t),v=x*Math.sin(t)+y*Math.cos(t),c=u/Math.sqrt(Math.max(1-v*v,1e-6));DOT.push([x,y,c]);if(ph&&(a<.5?c>k:c<-k))K++}
 DOT.sort(ph?(p,q)=>(a<.5?q[2]-p[2]:p[2]-q[2]):(p,q)=>q[2]-p[2]);
}
function disc(M,a,b,c,r,D){const o=document.createElement('canvas'),s=Math.ceil(M.r*2.06*D);o.width=o.height=s;const q=o.getContext('2d');q.fillStyle=c;q.beginPath();const h=s/2,R=M.r*D*(N>9999?.99:1);for(let i=a;i<b;i++){const x=h+DOT[i][0]*R,y=h+DOT[i][1]*R,e=Math.max(r*R,.32*D);q.moveTo(x+e,y);q.arc(x,y,e,0,7)}q.fill();return o}
function cells(M,wide,W){
 const p=wide?Math.max(12,innerWidth*.0093):11.2,x0=wide?M.x:13,R=M.r*.99,cs=[...CASES].sort((a,b)=>WEEK.lead.includes(b[0])-WEEK.lead.includes(a[0])),txt=[...cs.map(c=>c[0]+'。'+c[1]).join('').replace(/\s/g,'')],a=[],cols={},ti=24*Math.PI/180,ph=WEEK.moon.kind==='phase',tt=ph?0:ti;
 let k=0;for(let j=Math.floor((M.x+R-x0)/p);j>=Math.ceil((M.x-R-x0)/p);j--){const x=x0+j*p,dx=x-M.x,h=Math.sqrt(Math.max(0,R*R-dx*dx)),n=Math.floor(2*h/p);if(n<1)continue;const st=2*h/n,on=x>-p&&x<W+p;cols[j]=[];
  for(let i=0;i<n;i++){const y=-h+(i+.5)*st,u=dx/M.r,v=y/M.r,U=u*Math.cos(tt)-v*Math.sin(tt),V=u*Math.sin(tt)+v*Math.cos(tt),o={x,y:M.y+y,c:U/Math.sqrt(Math.max(1-V*V,1e-6)),ch:on?txt[k++%txt.length]:'',on};a.push(o);cols[j].push(o)}}
 let K2=0;if(ph){const q=phase(WEEK.moon.date),k0=Math.cos(2*Math.PI*q);a.sort((s,t)=>q<.5?t.c-s.c:s.c-t.c);K2=a.filter(o=>q<.5?o.c>k0:o.c<-k0).length}else{a.sort((s,t)=>t.c-s.c);K2=Math.round(a.length*WEEK.moon.on/WEEK.moon.total)}
 a.forEach((o,i)=>o.dk=i<K2);
 /* 4本の線は、列のいちばん下の文字からのびる */
 const end=COL.map((c,i)=>{const j=wide?Math.round((1.5-i)*-2.6):i,q=cols[j],l=q[q.length-1];q.slice(-3).forEach((o,m)=>{o.col=c;o.al=.45+m*.27});return{x:l.x,y:l.y+p*.62}});
 return{a,k:Math.max(1,K2),p,end}}
/* 縦書きの形にして、1文字ずつ */
function sheet(M,L,dark,D){const o=document.createElement('canvas'),s=Math.ceil(M.r*2.06*D);o.width=o.height=s;const q=o.getContext('2d'),X=s/2/D-M.x,Y=s/2/D-M.y,z=L.p*.96;q.setTransform(D,0,0,D,0,0);q.textAlign='center';q.textBaseline='middle';
 for(const e of L.a){if(!e.on||(dark?!e.dk&&!e.col:0))continue;const x=e.x+X,y=e.y+Y,k=dark&&e.dk||e.col;q.globalAlpha=dark&&e.col?e.al:1;if(e.col&&!dark)continue;q.fillStyle=dark?(e.col||'#1b2a57'):'#aab3ca';q.font=(k?'600 ':'400 ')+z.toFixed(1)+'px '+FONT;
  if(/[、。]/.test(e.ch))q.fillText(e.ch,x+z*.6,y-z*.55);else if(/[ー（）「」『』〜～…：\-()→]/.test(e.ch)){q.save();q.translate(x,y);q.rotate(Math.PI/2);if(e.ch==='ー')q.scale(1,-1);q.fillText(e.ch,0,0);q.restore()}else q.fillText(e.ch,/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(e.ch)?x+z*.1:x,/[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(e.ch)?y-z*.1:y)}
 return o}

function box(e){const a=e.getBoundingClientRect(),b=mo.getBoundingClientRect();return{x:a.left-b.left,y:a.top-b.top,w:a.width,h:a.height}}
function setup(){
 const W=mo.clientWidth,H=mo.clientHeight,D=Math.min(devicePixelRatio||1,letter?3:2),b=box(id('mb')),T=box(id('rn')),wide=innerWidth>=900,two=false;
 cv.width=W*D;cv.height=H*D;
 const M={x:b.x+b.w/2,y:b.y+b.h/2,r:b.w/2},fs=wide?Math.max(12,innerWidth*.0098):Math.min(15,Math.max(10.5,innerWidth*.029)),lh=fs*1.62,cw=fs*1.04;
 const LT=letter?cells(M,wide,W):null,cols=Math.floor(T.w/cw),rows=Math.max(6,Math.floor(T.h/lh)),R=rnd(29+wk*42),src=WEEK.rain.join('　'),C=[];
 let k=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const ch=src[k++%src.length];if(ch==='　')continue;
  const d=Math.pow(Math.max(0,(r-2.2+(R()-.5)*1.5)/(rows-2.2)),1.35),hx=T.x+(c+.5)*cw,hy=T.y+(r+.5)*lh;
  const nx=(R()+R()+R()-1.5),ny=(R()+R()+R()-1.5),pull=d*.5;
  let x=hx+(M.x+(hx-T.x-T.w/2)*.62-hx)*pull+nx*d*fs*5,y=hy+d*d*fs*(two?5:7)+ny*d*fs*3.4;
  const rot=(R()-.5)*d*3.4,gone=R()<d*1.02-.12||Math.hypot(x-M.x,y-M.y)<M.r*1.03||x<4||x>W-4,di=Math.floor(R()*K);
  C.push({ch,hx,hy,x,y,rot,d,gone,sz:fs*(1-.3*d),t:.25+(1-r/rows)*.9+R()*1.6+(gone?0:.2),dx:LT?LT.a[Math.floor(R()*LT.k)].x:M.x+DOT[di][0]*M.r,dy:LT?LT.a[di%LT.k].y:M.y+DOT[di][1]*M.r,sw:(R()-.5)*fs*9})
 }
 /* a trail of loose dots between the last letters and the moon */
 const P=[];for(let i=0;i<(wide?420:230);i++){const u=R(),a=-Math.PI/2+(R()+R()-1)*1.15,o=1.02+Math.pow(R(),2.2)*(two?.55:.34);let x=M.x+Math.cos(a)*M.r*o,y=M.y+Math.sin(a)*M.r*o;x+=(T.x+T.w/2-M.x)*(o-1)*.9;if(y>T.y+T.h*.35&&x>2&&x<T.x+T.w+M.r*.4)P.push([x,y,(.5+u)*(wide?1.05:.85),src[i%src.length],(R()-.5)*5,R()])}
 S=LT?{W,H,D,M,C,P,fs,LT,rest:sheet(M,LT,0,D),ai:sheet(M,LT,1,D)}:{W,H,D,M,C,P,fs,rest:disc(M,0,N,two&&wide?'#fffaf0':'#c3c9d8',(two?.0036:.0024)*rk,D),ai:disc(M,0,K,two?'#16234d':'#1b2a57',.0052*rk,D)};
 /* the thing of the week stands on the rim */
 const o=WEEK.img,a=wide?o.ad:o.am;fr.style.width=(wide?o.d:o.m)+'vw';const fw=box(fr).w||innerWidth*(wide?o.d:o.m)/100,fh=fw*o.h/o.w;fr.style.left=M.x+Math.cos(a)*M.r-fw*o.ax+'px';fr.style.top=M.y+Math.sin(a)*M.r-fh*o.ay+'px';im.style.rotate=o.tilt+'deg';
 lines();
}
const LEN=5.2;
function draw(t){
 const {W,H,D,M,C,P,rest,ai,fs}=S,s=rest.width/D;g.setTransform(D,0,0,D,0,0);g.clearRect(0,0,W,H);
 g.drawImage(rest,M.x-s/2,M.y-s/2,s,s);
 const q=ease((t-.9)/3.4);if(q>=1)g.drawImage(ai,M.x-s/2,M.y-s/2,s,s);else if(q>0){g.save();g.beginPath();const top=M.y+M.r*1.01-q*M.r*2.04;g.rect(M.x-s/2,top,s,s*1.1);g.clip();g.drawImage(ai,M.x-s/2,M.y-s/2,s,s);g.restore()}
 g.fillStyle='#1b2a57';g.textAlign='center';g.textBaseline='middle';
 const pq=ease((t-1.6)/2.4);if(pq>0&&S.LT){for(const p of P)if(p[5]<.42&&p[3]!=='　'){g.globalAlpha=pq*.75;put(p[3],p[0],p[1],p[4],fs*(.42+p[2]*.2))}}else if(pq>0){g.globalAlpha=pq*.8;g.beginPath();for(const p of P){g.moveTo(p[0]+p[2],p[1]);g.arc(p[0],p[1],p[2],0,7)}g.fill()}
 for(const c of C){
  const u=(t-c.t)/(c.gone?1.9:1.7);
  if(c.gone){if(u>=1)continue;
   const e=u<=0?0:u*u,x=c.hx+(c.dx-c.hx)*e+Math.sin(Math.min(1,Math.max(0,u))*Math.PI)*c.sw,y=c.hy+(c.dy-c.hy)*e;
   if(u>.62&&!S.LT){g.globalAlpha=.9;g.beginPath();g.arc(x,y,Math.max(.8,fs*.13*(1.7-u)),0,7);g.fill();continue}
   g.globalAlpha=.88;put(c.ch,x,y,u<=0?0:e*c.sw*.12,fs*(1-.45*Math.max(0,u)));continue}
  const e=ease(u);g.globalAlpha=.9-.28*c.d*e;put(c.ch,c.hx+(c.x-c.hx)*e,c.hy+(c.y-c.hy)*e,c.rot*e,fs+(c.sz-fs)*e)
 }
 g.globalAlpha=1;
}
function put(ch,x,y,r,z){g.font='400 '+z.toFixed(1)+'px '+FONT;if(!r){g.fillText(ch,x,y);return}g.save();g.translate(x,y);g.rotate(r);g.fillText(ch,0,0);g.restore()}
/* threads: moon -> 4 rooms. room order = line order */
function lines(){
 const sv=id('ln'),B=pg.getBoundingClientRect(),W=pg.clientWidth,H=pg.scrollHeight,wide=innerWidth>=900,two=mode===2,at=e=>{const r=e.getBoundingClientRect();return{x:r.left-B.left,y:r.top-B.top,w:r.width,h:r.height}};
 sv.setAttribute('width',W);sv.setAttribute('height',H);sv.setAttribute('viewBox',`0 0 ${W} ${H}`);
 const m=at(id('mb')),M={x:m.x+m.w/2,y:m.y+m.h/2,r:m.w/2},gx=i=>wide?W*(.055+i*.0105):13+i*7,pb=at(mo),end=pb.y+pb.h,ld=at(id('ld')),R=$('.rm a').map(at),F=$('.rm i').map(e=>at(e.parentNode)),f=n=>n.toFixed(1);
 let o='<defs>'+COL.map((c,i)=>`<linearGradient id="lg${i}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${f(end-3)}" y2="${f(end+3)}"><stop stop-color="#fffaf0"/><stop offset="1" stop-color="${c}"/></linearGradient>`).join('')+'</defs>';
 COL.forEach((c,i)=>{
  const a=Math.PI/2+(1.5-i)*.13,e=S&&S.LT&&S.LT.end[i],sx=e?pb.x+e.x:M.x+Math.cos(a)*M.r*1.02,sy=e?pb.y+e.y:M.y+Math.sin(a)*M.r*1.02,x=gx(i),r=R[i];let p=`M${f(sx)} ${f(sy)}`;
  const y1=ld.y+(wide?W*.05:40);
  if(!wide){const dx=x-M.x,q=M.y+Math.sqrt(Math.max(0,M.r*M.r-dx*dx))+3;p=e?`M${f(sx)} ${f(sy)} C${f(sx)} ${f(sy+34)} ${f(x)} ${f(sy+30)} ${f(x)} ${f(sy+70)}`:`M${f(x)} ${f(q)}`}
  else p+=` C${f(sx)} ${f(sy+W*.09)} ${f(x)} ${f(sy-W*.01)} ${f(x)} ${f(y1+W*.05)}`;
  let ox,oy;
  if(wide){ox=r.x+Math.min(r.w*.42,110);oy=r.y+40;const up=r.y-W*.075;p+=` L${f(x)} ${f(up-60-i*18)} C${f(x)} ${f(oy-30-i*18)} ${f(ox)} ${f(up-(i?20:0))} ${f(ox)} ${f(oy)}`}
  else{ox=r.x+8;oy=r.y+r.h/2;p+=` L${f(x)} ${f(oy-46)} C${f(x)} ${f(oy-8)} ${f(x+4)} ${f(oy)} ${f(ox)} ${f(oy)}`}
  o+=`<path d="${p}" fill="none" stroke="${two?`url(#lg${i})`:c}" stroke-width="${two?1.4:1.1}"/>`;
  /* fan: one thread per item */
  const n=+$('.rm a')[i].dataset.n,rings=n>20?3:1,base=wide?Math.PI/2:0,sp=wide?1.02:.98,len=wide?Math.min(140,r.w*.62):86;let q=0,ln='',dt='';
  for(let k=0;k<rings;k++){const cnt=rings===1?n:Math.round(n*[.24,.33,.43][k])+(k===2?n-[.24,.33,.43].reduce((s,v)=>s+Math.round(n*v),0):0),L=len*(rings===1?.92:[.56,.78,1][k]);
   for(let j=0;j<cnt;j++){const t=cnt===1?0:(j/(cnt-1)-.5)*2*sp*(n<5?.6:1),X=ox+Math.cos(base+t)*L*(wide?1:1),Y=oy+Math.sin(base+t)*L*(wide?1:.74);ln+=`M${f(ox)} ${f(oy)}L${f(X)} ${f(Y)}`;dt+=`<circle cx="${f(X)}" cy="${f(Y)}" r="${n<5?5:wide?3.6:3}"/>`}}
  o+=`<path d="${ln}" stroke="${c}" stroke-width=".7" stroke-opacity=".5"/><g fill="${c}">${dt}<circle cx="${f(ox)}" cy="${f(oy)}" r="2.6"/></g>`
 });
 for(const e of $('.k',pg)){const i=+e.dataset.t,r=at(e),y=r.y+r.h/2,x=gx(i);o+=`<path d="M${f(x)} ${f(y)}H${f(r.x-10)}" stroke="${COL[i]}" stroke-width="1.1"/><circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="${COL[i]}"/>`}
 sv.innerHTML=o;
}
function play(){
 const me=++run;fr.classList.remove('land','hop');
 if(calm){fr.style.visibility='';draw(99);return}
 fr.style.visibility='hidden';let t0,landed=false;
 const f=now=>{if(me!==run)return;t0??=now;const t=(now-t0)/1000;draw(t);if(t>LEN-1&&!landed){landed=true;fr.style.visibility='';void fr.offsetWidth;fr.classList.add('land')}if(t<LEN)requestAnimationFrame(f);else draw(99)};requestAnimationFrame(f)
}
/* start の日から8日間だけ「今週の」と出す（更新が止まっても、古い話が「今週の」にならない） */
function isNow(d){const n=(Date.now()-Date.parse(d+'T00:00:00+09:00'))/864e5;return n>=0&&n<8}
function show(i,top){
 wk=i;WEEK=WEEKS[i];dots(WEEK.moon);const h=id('h1');h.style.setProperty('--n',WEEK.h1.length);mo.style.setProperty('--n',WEEK.h1.length);
 h.setAttribute('aria-label',WEEK.h1.join('').replace(/[{}]/g,''));h.innerHTML=WEEK.h1.map(l=>'<span aria-hidden="true">'+l.replace(/\{(.+?)\}/g,'<i>$1</i>')+'</span>').join('');
 im.src=WEEK.img.src;im.width=WEEK.img.w;im.height=WEEK.img.h;fr.setAttribute('aria-label',WEEK.img.alt);
 id('cap').textContent=WEEK.cap+WEEK.capProp;id('rnote').textContent=WEEK.rainNote;id('wl').textContent=(i===0&&isNow(WEEK.start)?'今週の':'')+WEEK.label;id('lead').textContent=WEEK.lead;id('goc').href=WEEK.link;
 const r=WEEK.rule;id('ruh').innerHTML=(r.until&&Date.now()>Date.parse(r.until+'T23:59:59+09:00')?r.after:r.h).map(x=>`<span>${x}</span>`).join('');id('rup').textContent=r.p;id('rul').innerHTML=r.links.map(([t,u])=>`<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('');
 id('wkb').hidden=WEEKS.length<2;id('wkb').textContent=i?'新しい話にもどる':'前の週の話を見る';
 if(top)scrollTo(0,0);setup();play()}
id('wkb').onclick=()=>show(wk?0:1,true);
id('re').onclick=()=>{scrollTo(0,0);play()};
fr.onclick=()=>{say();if(calm)return;fr.classList.remove('land','hop');void fr.offsetWidth;fr.classList.add('hop');const b=box(fr);
 for(let i=0;i<18;i++){const c=document.createElement('i');c.className='cr';c.style.cssText=`left:${b.x+b.w*(.2+Math.random()*.5)}px;top:${b.y+b.h*(.4+Math.random()*.5)}px;--s:${3+Math.random()*7}px;--x:${(Math.random()-.5)*150}px;--y:${30+Math.random()*90}px;--r:${Math.random()*800-400}deg;--c:${WEEK.img.bits[i%4]}`;mo.append(c);setTimeout(()=>c.remove(),1000)}};
function say(){const o=document.createElement('span'),b=box(fr);o.className='say';o.textContent=WEEK.img.say;o.style.left=b.x+b.w*.5+'px';o.style.top=b.y-6+'px';for(const e of $('.say'))e.remove();mo.append(o);setTimeout(()=>o.remove(),1500)}
let lw=innerWidth,tm;addEventListener('resize',()=>{if(innerWidth===lw||!mo.clientWidth)return;lw=innerWidth;clearTimeout(tm);tm=setTimeout(()=>{run++;setup();draw(99);fr.style.visibility=''},120)});
addEventListener('load',()=>S&&mo.clientWidth&&lines());
let seen=false,_f;const font=()=>_f??=Promise.race([document.fonts?document.fonts.load('16px "Zen Old Mincho"',WEEKS.map(w=>w.rain.join('')).join('')+CASES.flat().join('')).then(()=>document.fonts.load('600 16px "Zen Old Mincho"',CASES.flat().join(''))).catch(()=>0):0,new Promise(r=>setTimeout(r,2500))]);
if(document.fonts)document.fonts.ready.then(()=>{if(S&&mo.clientWidth)lines()});
return{enter(){const f=()=>{if(!mo.clientWidth)return;if(!seen){seen=true;show(wk)}else{setup();run++;fr.style.visibility='';draw(99)}};font().then(f,f)}};
})();
