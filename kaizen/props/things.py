from sdf import *
pi=np.pi
def helmet():
    def sd(p):
        q=p-V(0,-.25,0);r=np.sqrt((q[...,0]/.80)**2+(q[...,1]/.80)**2+(q[...,2]/.98)**2+1e-9);d=(r-1)*.78
        rib=np.minimum(np.minimum(np.abs(q[...,0]),np.abs(np.abs(q[...,0])-.24)),9);d=d-.045*np.clip(1-rib/.055,0,1)**.7*np.clip((q[...,1]-.1)*3,0,1)
        d=np.maximum(d,-q[...,1]-.02);inn=(r-.94)*.78;d=np.maximum(d,-inn)
        b=np.sqrt((q[...,0]/.92)**2+((q[...,2]-.10)/1.18)**2+1e-9);br=ext((b-1)*.9,q[...,1]+.02-.05*np.clip(q[...,2],-1,1),.03,.025);br=np.maximum(br,-(np.sqrt((q[...,0]/.78)**2+(q[...,2]/.96)**2+1e-9)-.97)*.78)
        d=smin(d,br,.05);g=cyl(q-V(0,.36,.86),.13,.05,.02,2)
        return U((d,0),(g,1))
    def col(p,m,c):
        g=m==1;r=np.minimum(np.abs(p[:,0]),np.abs(p[:,1]-.11));c[g&(np.hypot(p[:,0],p[:,1]-.11)<.095)&(r<.026)]=V(.03,.42,.16);return c
    return sd,{0:(V(.95,.62,.02),.05,.9),1:(V(.9,.9,.88),.05,.7)},dict(yaw=-32,pitch=14,ext_=1.3,col=col)
def gear():
    def sd(p):
        x,y=p[...,0],p[...,1];r=np.hypot(x,y)+1e-6;a=np.arctan2(y,x);k=12;t=np.abs((a*k/(2*pi)+.5)%1-.5)*2*pi*r/k
        th=np.maximum(np.maximum(t-(.135-.12*(r-.85)),r-1.08),.6-r);d2=np.minimum(r-.86,th);hub=.20-r;d2=np.maximum(d2,hub);key=box2(x,y-.22,.055,.09,.005);d2=np.maximum(d2,-key)
        for i in range(5):b=i*2*pi/5+.3;d2=np.maximum(d2,.155-np.hypot(x-.54*np.cos(b),y-.54*np.sin(b)))
        d=ext(d2,p[...,2],.17,.02);h=ext(np.maximum(np.maximum(r-.33,hub),-key),p[...,2],.26,.025);return U((np.minimum(d,h),0))
    return sd,{0:(V(.55,.57,.60),.62,.75)},dict(yaw=-36,pitch=20,ext_=1.2)
def carton():
    def sd(p):
        b=box(p,(.86,.62,.70),.02);tape=box(p-V(0,.622,0),(.11,.006,.71),.004);t2=box(p-V(0,.50,.702),(.11,.13,.006),.004);lab=box(p-V(.42,-.12,.703),(.26,.18,.005),.004)
        g=np.abs(p[...,0]);b=np.where((p[...,1]>.5)&(g<.02),b+.012,b);return U((b,0),(tape,1),(t2,1),(lab,2))
    def col(p,m,c):
        g=m==0;w=.5+.5*np.sin(p[:,0]*150);c[g]*=(.93+.07*w[g])[:,None]*(1+.16*(n3(p[g]*V(3,30,3))-.5))[:,None]
        l=m==2;y=(p[:,1]+.12);c[l&(np.abs(p[:,0]-.42)<.20)&(((y>.05)&(y<.085))|((y>-.01)&(y<.025)))]=V(.10,.12,.16);bar=(np.sin(p[:,0]*170)+.5*np.sin(p[:,0]*71)>0)
        c[l&(np.abs(p[:,0]-.42)<.18)&(y<-.05)&(y>-.13)&bar]=V(.05,.05,.07);return c
    return sd,{0:(V(.60,.38,.19),.02,.2),1:(V(.74,.58,.34),.10,.9),2:(V(.92,.92,.90),.03,.5)},dict(yaw=-34,pitch=26,ext_=1.35,col=col)
def bolt():
    def hexa(p,R):x,z=np.abs(p[...,0]),np.abs(p[...,2]);return np.maximum(x*.8660254+z*.5,z)-R
    def sd(p):
        q=rz(p,.42);hd=ext(hexa(q-V(0,.78,0),.40),q[...,1]-.78,.17,.03);hd=smax(hd,L((q-V(0,.45,0))*V(1,1,1))-.60,.03)
        r=np.hypot(q[...,0],q[...,2]);a=np.arctan2(q[...,2],q[...,0]);th=np.abs(((q[...,1]*9+a/(2*pi))%1)-.5)*2;sh=ext((r-.235+.05*(1-th))*.75,q[...,1]+.25,.90,.03)
        n=q-V(0,-.28,0);nt=ext(np.maximum(hexa(ry(n,.35),.42),.22-r),n[...,1],.18,.03);return U((hd,0),(sh,0),(nt,1))
    return sd,{0:(V(.60,.61,.63),.62,.7),1:(V(.80,.62,.28),.62,.75)},dict(yaw=-20,pitch=18,ext_=1.3)
def clipboard():
    def sd(p):
        b=box(p,(.72,.98,.035),.03);pa=box(p-V(0,-.06,.045),(.63,.84,.012),.006);cl=smin(box(p-V(0,.90,.09),(.30,.09,.05),.03),cyl(p-V(0,1.0,.07),.11,.045,.02,2),.04);cl=np.maximum(cl,-cyl(p-V(0,1.02,.07),.045,.2,.0,2))
        pen=cap(p,(.40,-.62,.12),(.62,.30,.12),.042);tip=cap(p,(.375,-.72,.12),(.39,-.66,.12),.018);return U((b,0),(pa,1),(cl,2),(pen,3),(tip,2))
    def col(p,m,c):
        g=m==1;x,y=p[:,0],p[:,1]
        for i in range(6):
            Y=.52-i*.2;ln=g&(np.abs(y-Y)<.012)&(x>-.30)&(x<.26-.12*(i%3==1));c[ln]=V(.35,.38,.46);bx=np.maximum(np.abs(x+.44),np.abs(y-Y));c[g&(bx<.055)&(bx>.038)]=V(.2,.22,.3)
            if i<4:
                u,v=x+.44,y-Y;ck=np.minimum(np.abs((u+.02)*.7+(v+.012)*.7)+9*(u>-.0),np.abs((u+.005)*.8-(v+.03)*.55)+9*(u<-.012)+9*(u>.07));c[g&(ck<.012)&(np.abs(v)<.075)]=V(.75,.08,.06)
        b=m==0;c[b]*=(1+.35*(n3(p[b]*V(5,60,5))-.5))[:,None];return c
    return sd,{0:(V(.36,.20,.09),.05,.6),1:(V(.93,.93,.90),.02,.3),2:(V(.62,.63,.66),.62,.85),3:(V(.05,.13,.42),.08,.95)},dict(yaw=-24,pitch=14,ext_=1.2,col=col)
def pencil():
    def sd(p):
        q=rz(p,-.62);x,z=np.abs(q[...,0]),np.abs(q[...,2]);hx=np.maximum(x*.8660254+z*.5,z)-.135;y=q[...,1];r=np.hypot(q[...,0],q[...,2]);cn=(r-(y+1.12)*.30)*.95
        b=ext(hx,y+.05,.80,.012);b=np.maximum(b,cn);w=np.maximum(np.maximum(cn-.002,hx-.002),y+.70);w=np.maximum(w,-(y+1.13));w=np.maximum(w,-(y+1.0));le=np.maximum(np.maximum(cn-.004,y+1.0),-(y+1.12))
        fe=ext(r-.142+.006*np.cos(y*150),y-.80,.09,.01);er=smax(r-.135,np.abs(y-.98)-.10,.05);return U((b,0),(w,1),(le,2),(fe,3),(er,4))
    return sd,{0:(V(.02,.26,.20),.07,.95),1:(V(.78,.56,.33),.03,.3),2:(V(.05,.05,.06),.12,.6),3:(V(.78,.62,.30),.62,.8),4:(V(.80,.28,.26),.03,.3)},dict(yaw=-12,pitch=6,ext_=1.2,step=.7)
def loupe():
    def sd(p):
        q=rz(p,.70);c=q-V(0,.42,0);ring=np.maximum(np.abs(np.hypot(c[...,0],c[...,1])-.55)-.055,np.abs(c[...,2])-.075)*.9;gl=L(c*V(1,1,5.5))-.56;gl*=.25
        n=cyl(q-V(0,-.22,0),.055,.10,.01);h=smax(np.hypot(q[...,0],q[...,2])-.098-.018*np.cos((q[...,1]+.7)*3.2),np.abs(q[...,1]+.76)-.46,.06);return U((ring,0),(gl,1),(n,0),(h,2))
    def col(p,m,c):
        g=m==1;q=rz(p[g],.70)-V(0,.42,0);s=np.clip(1-np.abs(q[:,0]*.8-q[:,1]*.9+.18)/.07,0,1)*.6+np.clip(1-np.abs(q[:,0]*.8-q[:,1]*.9+.34)/.025,0,1)*.5;c[g]=V(.44,.62,.72)+(.42*s+.28*np.clip(np.hypot(q[:,0],q[:,1])-.2,0,1))[:,None];return c
    return sd,{0:(V(.80,.62,.30),.62,.85),1:(V(.5,.65,.75),.10,1),2:(V(.16,.07,.035),.08,.95)},dict(yaw=-22,pitch=8,ext_=1.2,col=col,step=.7)
def flask():
    def sd(p):
        y=p[...,1];r=np.hypot(p[...,0],p[...,2]);t=np.clip((.40-y)/1.15,0,1);R=.17+.62*t;b=smax((r-R)*.86,np.abs(y+.18)-.60,.09);n=ext(r-.17,y-.60,.32,.01);d=smin(b,n,.08);lip=tor(p-V(0,.92,0),.175,.035);return U((d,0),(lip,0))
    def col(p,m,c):
        y=p[:,1];r=np.hypot(p[:,0],p[:,2]);l=y<-.18+.02*np.sin(p[:,0]*5);c[l]=V(.02,.42,.52)+.3*np.clip(n3(p[l]*2)-.4,0,1)[:,None];c[(np.abs(y+.18)<.016)]=V(.35,.85,.92)
        for k in range(5):g=(np.abs(y-(-.55+k*.16))<.010)&(np.abs(p[:,0]-.1)<.11-.05*(k%2))&(p[:,2]>0);c[g]=V(.95,.97,.97)
        return c
    return sd,{0:(V(.62,.74,.79),.13,1)},dict(yaw=-18,pitch=9,ext_=1.15,col=col)
def cone():
    def sd(p):
        b=ext(box2(p[...,0],p[...,2],.72,.72,.12),p[...,1]+.88,.07,.03);k=frus(p-V(0,.02,0),.52,.10,.86,.04);k=np.maximum(k,-(np.hypot(p[...,0],p[...,2])-.055));return U((smin(b,k,.05),0))
    def col(p,m,c):
        y=p[:,1];c[((y>-.30)&(y<-.02))|((y>.28)&(y<.50))]=V(.93,.93,.92);s=np.clip(n3(p*V(3,30,3))-.72,0,1)*2*np.clip(-y+.1,0,1);return c*(1-s[:,None]*.6)
    return sd,{0:(V(.90,.17,.02),.04,.6)},dict(yaw=-30,pitch=16,ext_=1.2,col=col)
def bulb():
    def sd(p):
        q=p-V(0,.28,0);r=np.hypot(p[...,0],p[...,2]);g=L(q)-.62;nk=frus(p-V(0,-.36,0),.25,.42,.20,.02);d=smin(g,nk,.22);s=ext(r-.245+.022*np.cos(p[...,1]*62+np.arctan2(p[...,2],p[...,0])),p[...,1]+.72,.20,.03);t=smax(L((p-V(0,-.92,0))*V(1,1.6,1))-.16,-9*np.ones_like(r),.01);return U((d,0),(s*.8,1),(t,2))
    def col(p,m,c):
        g=m==0;x,y=p[:,0],p[:,1];fz=np.abs(y-.26-.05*np.sin(x*34))+9*(np.abs(x)>.24)+9*(p[:,2]<0);st=np.minimum(np.abs(x-.24*np.clip((y+.45)/.7,.3,1)),np.abs(x+.24*np.clip((y+.45)/.7,.3,1)))+9*(y>.27)+9*(y<-.4)+9*(p[:,2]<0)
        glow=np.exp(-(fz/.10));c[g]+=glow[g,None]*V(1.1,.62,.12);c[g&(fz<.022)]=V(3,1.9,.6);c[g&(st<.009)]=V(.35,.28,.16);return c
    return sd,{0:(V(.95,.80,.46),.10,1),1:(V(.62,.62,.60),.62,.8),2:(V(.12,.12,.13),.2,.7)},dict(yaw=-15,pitch=6,ext_=1.15,col=col)
def tire():
    def sd(p):
        r=np.hypot(p[...,0],p[...,1]);z=p[...,2];t=np.sqrt((np.maximum(np.abs(r-.72)-.13,0))**2+(np.maximum(np.abs(z)-.17,0))**2+1e-9)-.13;a=np.arctan2(p[...,1],p[...,0]);gr=np.minimum(np.abs(np.abs(z)-.10),np.abs(((a*14/pi+z*2.2)%1)-.5)*.16);t=t+np.where(r>.90,.03*np.clip(1-gr/.022,0,1),0)
        rim=ext(np.maximum(r-.50,.10-r),z,.17,.03);k=np.abs(((a*5/(2*pi))%1)-.5)*2*pi*r/5;hole=np.maximum(np.maximum(.20-r,r-.42),.075-k);rim=np.maximum(rim,-ext(-(-hole),z,.5,.0));rim=np.maximum(rim,-(np.maximum(np.maximum(.44-r,-9),.07-np.abs(z)*0-z)*0-1)*0+rim);hub=cyl(p-V(0,0,.10),.12,.10,.03,2);return U((t*.8,0),(rim,1),(hub,1))
    return sd,{0:(V(.035,.036,.040),.035,.35),1:(V(.66,.67,.70),.62,.85)},dict(yaw=-38,pitch=12,ext_=1.15)
def letter():
    def sd(p):
        b=box(p,(.95,.62,.04),.025);x=np.abs(p[...,0]);y=p[...,1];fl=np.maximum((-(y)+.60-1.0*(.95-x)*.68)*-.0+np.maximum(y-.60,(.60-y)*.83-(.95-x)*.62+0)*.8,np.abs(p[...,2]-.045)-.010);s=L((p-V(0,-.02,.062))*V(1,1,3.2))-.135;s=s*.5-.004*np.cos(np.arctan2(p[...,1]+.02,p[...,0])*9);return U((b,0),(fl,1),(s,2))
    def col(p,m,c):
        g=m==2;r=np.hypot(p[:,0],p[:,1]+.02);c[g&(np.abs(r-.075)<.010)]*=.55;return c
    return sd,{0:(V(.88,.80,.66),.02,.3),1:(V(.93,.86,.73),.02,.3),2:(V(.62,.03,.03),.08,.9)},dict(yaw=-26,pitch=16,ext_=1.2,col=col)
def yunomi():
    def sd(p):
        y=p[...,1];r=np.hypot(p[...,0],p[...,2]);R=.50+.10*np.clip(y+.6,0,1.3)-.12*np.clip(-.45-y,0,1)*2;o=ext(r-R,y,.70,.05);i=ext(r-R+.065,y-.2,.70,.04);d=np.maximum(o,-i);ft=ext(np.abs(r-.33)-.05,y+.73,.05,.02);tea=cyl(p-V(0,.46,0),.52,.01,.004);tea=np.maximum(tea,r-R+.06);return U((np.minimum(d,ft),0),(tea,1))
    def col(p,m,c):
        g=m==0;y=p[:,1];a=np.arctan2(p[:,2],p[:,0]);w=n3(np.stack([np.cos(a)*2,y*3,np.sin(a)*2],-1));c[g&(y>.30+.18*w)]=V(.05,.16,.30);s=g&(h3(np.floor(p*42))>.985);c[s]*=.45
        for k in(0,1):c[g&(np.abs(y+.36+.10*k)<.013)]=V(.06,.16,.34)
        t=m==1;c[t]=V(.42,.52,.12)*(1+.4*(n3(p[t]*4)-.5))[:,None];return c
    return sd,{0:(V(.82,.79,.70),.07,.9),1:(V(.42,.52,.12),.12,1)},dict(yaw=-20,pitch=28,ext_=1.05,col=col)
def driver():
    def sd(p):
        q=rz(p,-.75);y=q[...,1];r=np.hypot(q[...,0],q[...,2]);a=np.arctan2(q[...,2],q[...,0]);R=.20-.035*np.exp(-((y-.36)/.13)**2)-.014*np.clip(np.cos(a*6),0,1)*(np.abs(y-.75)<.27);h=smax(r-R,np.abs(y-.72)-.42,.10);s=ext(r-.052,y+.22,.62,.008)
        t=np.clip((-.66-y)/.42,0,1);bl=ext(box2(q[...,0],q[...,2],.052+.055*np.sin(np.clip(t,0,1)*pi*.62),.052*(1-.80*t),.008),y+.88,.22,.004);col_=cyl(q-V(0,.30,0),.10,.03,.01);return U((h,0),(s,1),(bl*.8,1),(col_,2))
    def col(p,m,c):
        q=rz(p,-.75);g=(m==0)&(np.abs(q[:,1]-1.0)<.05);c[g]=V(.93,.90,.82);return c
    return sd,{0:(V(.78,.05,.03),.08,1),1:(V(.64,.65,.68),.64,.85),2:(V(.06,.06,.07),.1,.7)},dict(yaw=-14,pitch=8,ext_=1.25,col=col,step=.7)
def bell():
    def sd(p):
        y=p[...,1];r=np.hypot(p[...,0],p[...,2]);q=p-V(0,-.20,0);d=(np.sqrt((r/.74)**2+(q[...,1]/.60)**2+1e-9)-1)*.55;d=np.maximum(d,-q[...,1]-.0);i=(np.sqrt((r/.69)**2+(q[...,1]/.55)**2+1e-9)-1)*.55;d=np.maximum(d,-i);d=smin(d,tor(p-V(0,-.20,0),.74,.028),.03);bs=frus(p-V(0,-.40,0),.80,.62,.09,.04);st=cyl(p-V(0,-.28,0),.10,.08,.01);bt=cyl(p-V(0,.47,0),.055,.09,.02);k=smax(L((p-V(0,.58,0))*V(1,1.3,1))-.13,-(y-.52),.02);return U((d,0),(bs,1),(st,1),(bt,0),(k,2))
    return sd,{0:(V(.86,.66,.30),.66,.95),1:(V(.10,.05,.03),.08,.9),2:(V(.80,.80,.80),.6,.95)},dict(yaw=-15,pitch=20,ext_=1.05)
def calc():
    def sd(p):
        b=box(p,(.62,.90,.10),.07);b=np.maximum(b,-box(p-V(0,.56,.10),(.50,.20,.03),.02));s=box(p-V(0,.56,.075),(.50,.20,.01),.005);d=[(b,0),(s,1)]
        for i in range(4):
            for j in range(4):d.append((box(p-V(-.42+.28*j,.17-.27*i,.115),(.105,.095,.035),.028),4 if j==3 and i==3 else 3 if j==3 else 2))
        return U(*d)
    def col(p,m,c):
        g=m==1;x,y=p[:,0],p[:,1]-.56;c[g]=V(.50,.60,.48);S={'8':'abcdefg','2':'abged','7':'abc'}
        for k,ch in enumerate('278'):
            u=x-(.05+.17*k);v=y+.0;seg=dict(a=(np.abs(v-.12),np.abs(u)),g=(np.abs(v),np.abs(u)),d=(np.abs(v+.12),np.abs(u)),b=(np.abs(u-.055),np.abs(v-.06)),c=(np.abs(u-.055),np.abs(v+.06)),f=(np.abs(u+.055),np.abs(v-.06)),e=(np.abs(u+.055),np.abs(v+.06)))
            for q in S[ch]:c[g&(seg[q][0]<.014)&(seg[q][1]<.05)]=V(.05,.08,.06)
        return c
    return sd,{0:(V(.20,.22,.26),.05,.6),1:(V(.5,.6,.48),.10,1),2:(V(.88,.88,.86),.04,.6),3:(V(.30,.34,.42),.05,.6),4:(V(.92,.34,.04),.05,.7)},dict(yaw=-26,pitch=22,ext_=1.15,col=col)
def hanko():
    def sd(p):
        q=rz(p,-.30);y=q[...,1];r=np.hypot(q[...,0],q[...,2]);h=smax(r-.235-.025*np.cos(y*2.6),np.abs(y-.12)-.80,.06);f_=cyl(q-V(0,-.72,0),.225,.03,.01);dot=L(q-V(0,.25,.235))-.035;pd=cyl(p-V(-.50,-.86,.10),.40,.075,.03);pi_=cyl(p-V(-.50,-.785,.10),.32,.02,.01);return U((h,0),(f_,1),(dot,2),(pd,3),(pi_,1))
    def col(p,m,c):
        g=m==0;c[g]*=(1+.8*(n3(p[g]*V(9,2.2,9))-.5))[:,None];return c
    return sd,{0:(V(.30,.13,.05),.09,1),1:(V(.80,.06,.03),.04,.5),2:(V(.85,.68,.32),.62,.9),3:(V(.04,.04,.05),.10,.9)},dict(yaw=-14,pitch=14,ext_=1.25,col=col)
def binder():
    def sd(p):
        o=box(p,(.30,.86,.62),.05);o=np.maximum(o,-box(p-V(0,0,-.30),(.255,.95,.60),.01));pg=box(p-V(0,-.02,-.06),(.24,.80,.60),.01);h=np.hypot(p[...,0],p[...,1]+.52);o=np.maximum(o,-ext(h-.095,p[...,2]-.62,.12,.0));rg=tor(p-V(0,-.52,.625),.10,.018,2);lb=box(p-V(0,.26,.622),(.20,.36,.008),.004);return U((o,0),(pg,1),(rg,2),(lb,3))
    def col(p,m,c):
        g=m==3;x,y=p[:,0],p[:,1]-.26
        for Y,w in((.20,.12),(.10,.09),(-.02,.12)):c[g&(np.abs(y-Y)<.022)&(np.abs(x)<w)]=V(.12,.15,.24)
        c[g&(np.abs(y+.22)<.05)&(np.abs(x)<.16)]=V(.75,.12,.08);q=m==1;c[q]*=(1-.25*(np.sin(p[q][:,0]*190)>.3))[:,None];return c
    return sd,{0:(V(.03,.17,.46),.06,.8),1:(V(.92,.92,.89),.02,.3),2:(V(.7,.7,.72),.62,.9),3:(V(.93,.93,.90),.02,.3)},dict(yaw=-38,pitch=18,ext_=1.15,col=col)
def phone():
    def sd(p):
        b=smax(box(p-V(0,-.42,0),(.82,.34,.62),.14),(p[...,1]+.42)*.78+(p[...,2])*.60-.34,.08);cr=box(p-V(0,-.03,-.22),(.50,.13,.20),.06);b=smin(b,cr,.08);D=rx(p-V(0,-.22,.20),.0);n=norm(V(0,.78,.60));e1=V(1,0,0);e2=np.cross(n,e1).astype(f);c=p-V(0,-.165,.22);u,v,w=c@e1,c@e2,c@n;r=np.hypot(u,v);dl=ext(r-.36,w-.03,.035,.015);nb=dl*1
        for k in range(10):a=-.5+k*.52;dl=np.maximum(dl,-(np.sqrt((u-.255*np.cos(a))**2+(v-.255*np.sin(a))**2+1e-9)-.062))
        pl=ext(r-.34,w-.012,.01,.004);ct=ext(r-.12,w-.075,.012,.006);y=p[...,1]-.27;z=p[...,2]+.22;hs=smin(cap(p,(-.55,.27,-.22),(.55,.27,-.22),.10),np.minimum(ext(np.hypot(p[...,0]-.72,z)-.21,p[...,1]-.15,.13,.05),ext(np.hypot(p[...,0]+.72,z)-.21,p[...,1]-.15,.13,.05)),.10);return U((b,0),(dl,1),(pl,2),(ct,2),(hs,0))
    return sd,{0:(V(.025,.026,.030),.09,.97),1:(V(.66,.67,.70),.60,.9),2:(V(.90,.90,.86),.04,.6)},dict(yaw=-24,pitch=24,ext_=1.2)
ALL={k:v for k,v in globals().items() if callable(v) and k in 'helmet gear carton bolt clipboard pencil loupe flask cone bulb tire letter yunomi driver bell calc hanko binder phone'.split()}
if __name__=='__main__':
    import sys,time
    from multiprocessing import Pool
    W=int(sys.argv[1]);names=sys.argv[2:] or list(ALL)
    def go(n):
        t=time.time();sd,m,k=ALL[n]();im=render(sd,m,W=W,**k);im.save(f'out/{n}.png');return n,im.size,round(time.time()-t,1)
    with Pool(4) as P:
        for r in P.imap_unordered(go,names):print(*r,flush=True)
