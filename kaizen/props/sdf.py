# 月にのせる小物を、計算で描く土台（溶接のお面 mask.py と同じ描き方を、どの形にも使えるようにしたもの）
import numpy as np
from PIL import Image
f=np.float32
V=lambda *a:np.array(a,f)
def h3(a):return np.modf(np.abs(np.sin(a[...,0]*127.1+a[...,1]*311.7+a[...,2]*74.7)*43758.5453))[0]
def n3(x):
    i=np.floor(x);u=x-i;u=u*u*(3-2*u);r=0
    for d in range(8):
        o=np.array([d&1,d>>1&1,d>>2&1],f);r=r+np.prod(np.where(o>0,u,1-u),-1)*h3(i+o)
    return r
L=lambda v:np.sqrt((v*v).sum(-1)+1e-9)
def box(p,b,r=0.03):
    q=np.abs(p)-np.array(b,f)+r;return L(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def box2(x,y,bx,by,r):
    a=np.abs(x)-bx+r;b=np.abs(y)-by+r;return np.sqrt(np.maximum(a,0)**2+np.maximum(b,0)**2+1e-9)+np.minimum(np.maximum(a,b),0)-r
def ext(d2,z,h,r=0.02):  # 2Dの形に厚みをつける
    a=d2+r;b=np.abs(z)-h+r;return np.minimum(np.maximum(a,b),0)+np.sqrt(np.maximum(a,0)**2+np.maximum(b,0)**2+1e-9)-r
def cyl(p,R,h,r=0.02,ax=1):
    o=[i for i in(0,1,2) if i!=ax];return ext(np.sqrt(p[...,o[0]]**2+p[...,o[1]]**2+1e-9)-R,p[...,ax],h,r)
def cap(p,a,b,R):
    a=np.array(a,f);b=np.array(b,f);pa=p-a;ba=b-a;t=np.clip((pa@ba)/(ba@ba),0,1);return L(pa-t[...,None]*ba)-R
def tor(p,R,r,ax=1):
    o=[i for i in(0,1,2) if i!=ax];return np.sqrt((np.sqrt(p[...,o[0]]**2+p[...,o[1]]**2+1e-9)-R)**2+p[...,ax]**2)-r
def frus(p,r1,r2,h,r=.02):  # 下r1 上r2 の円すい台（y軸）
    q=np.sqrt(p[...,0]**2+p[...,2]**2+1e-9);t=np.clip((p[...,1]+h)/(2*h),0,1);k=2*h/np.hypot(2*h,r1-r2);return ext((q-(r1+(r2-r1)*t))*k,p[...,1],h,r)
def smin(a,b,k):h=np.clip(.5+.5*(b-a)/k,0,1);return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k):return -smin(-a,-b,k)
def rx(p,a):c,s=np.cos(a),np.sin(a);return np.stack([p[...,0],c*p[...,1]-s*p[...,2],s*p[...,1]+c*p[...,2]],-1).astype(f)
def ry(p,a):c,s=np.cos(a),np.sin(a);return np.stack([c*p[...,0]+s*p[...,2],p[...,1],-s*p[...,0]+c*p[...,2]],-1).astype(f)
def rz(p,a):c,s=np.cos(a),np.sin(a);return np.stack([c*p[...,0]-s*p[...,1],s*p[...,0]+c*p[...,1],p[...,2]],-1).astype(f)
def U(*parts):  # (距離, 材料番号) を合わせる
    d,m=parts[0][0],np.full(parts[0][0].shape,parts[0][1],f)
    for e,k in parts[1:]:m=np.where(e<d,k,m);d=np.minimum(d,e)
    return d,m
def rot(a,b):
    ca,sa,cb,sb=np.cos(a),np.sin(a),np.cos(b),np.sin(b)
    return (np.array([[1,0,0],[0,cb,-sb],[0,sb,cb]])@np.array([[ca,0,sa],[0,1,0],[-sa,0,ca]])).astype(f)
def norm(v):return v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-6)
def env(d):
    y=d[...,1];s=np.clip(.5+.5*y,0,1)[...,None]*V(.62,.66,.74)+.10
    def soft(c,w,e):c=norm(np.array(c,f));return np.clip((np.sum(d*c,-1)-w)/e,0,1)
    k=soft([-.7,.75,.55],.86,.05);r=soft([.95,.25,.1],.90,.06);t=soft([.1,1,.0],.93,.05)
    return s*.62+k[...,None]*V(1.9,1.86,1.75)+r[...,None]*V(.9,1.0,1.2)+t[...,None]*.7
def render(sd,mats,yaw=-27,pitch=12,W=300,ext_=1.35,col=None,step=.8,expo=.50):
    """mats: 番号 -> (色, 映りこみの強さ, つや 0-1)。col(p,m,c) で模様を足せる"""
    A=2;w=h=W*A;R=rot(np.radians(yaw),np.radians(pitch))
    X,Y=np.meshgrid((np.arange(w)+.5)/w*2-1,1-(np.arange(h)+.5)/h*2)
    o=np.stack([X*(ext_+.28),Y*(ext_+.28),np.full_like(X,4)],-1).astype(f);dr=norm(np.stack([-X*.07*ext_,-Y*.07*ext_,-np.ones_like(X)],-1)).astype(f)
    o=(o@R).reshape(-1,3).astype(f);dr=(dr@R).reshape(-1,3).astype(f);N=w*h;t=np.full(N,1.6,f);al=np.ones(N,bool);hit=np.zeros(N,bool);mat=np.zeros(N,f)
    for i in range(130):
        ix=np.where(al)[0]
        if len(ix)==0:break
        d,m=sd(o[ix]+dr[ix]*t[ix,None]);t[ix]+=d*step;g=np.abs(d)<.0014;hit[ix[g]]=1;mat[ix[g]]=m[g];al[ix[g]]=0;al[ix[t[ix]>6.8]]=0
    ix=np.where(hit)[0];p=o[ix]+dr[ix]*t[ix,None];m=mat[ix].astype(int);e=.0025
    n=norm(np.stack([sd(p+V(*v)*e)[0]-sd(p-V(*v)*e)[0] for v in((1,0,0),(0,1,0),(0,0,1))],-1))
    occ=np.ones(len(ix),f)
    for k in range(1,6):s=.05*k*k*.55;occ-=np.clip(s-sd(p+n*s)[0],0,1)*(1.1/k)
    occ=np.clip(occ,.16,1)
    Ld=norm(V(-.55,.85,.75)@R);sh=np.ones(len(ix),f);tt=np.full(len(ix),.03,f)
    for k in range(34):d=sd(p+n*.012+Ld*tt[:,None])[0];sh=np.minimum(sh,np.clip(9*d/tt,0,1));tt+=np.clip(d,.015,.12)
    nw=n@R.T;v=(dr@R.T)[ix];rf=v-2*np.sum(v*nw,-1,keepdims=True)*nw;fr=np.clip(1+np.sum(v*nw,-1),0,1)**5
    c0=np.zeros((len(ix),3),f);ks=np.zeros(len(ix),f);gl=np.zeros(len(ix),f)
    for k,(rgb,a,b) in mats.items():g=m==k;c0[g]=rgb;ks[g]=a;gl[g]=b
    c0=c0*(1+.10*(n3(p*3.3)-.5)[:,None])
    if col is not None:c0=col(p,m,c0)
    dif=np.clip(n@Ld,0,1)*sh;amb=(.42+.34*nw[:,1])*occ
    c=c0*(dif[:,None]*V(2.5,2.4,2.2)+amb[:,None]*V(.95,1.0,1.12))
    j=(np.stack([n3(p*70),n3(p*66+3),n3(p*61+7)],-1)-.5)*(.34*(1-gl))[:,None]
    met=(ks>.4)[:,None];ev=env(norm(rf+j));c+=ev*(ks+(1-ks)*fr*.55)[:,None]*occ[:,None]*np.where(met,c0*1.5,1)
    c=c*expo;c=np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1)**(1/2.2)
    im=np.zeros((N,4),f);im[ix,:3]=c;im[ix,3]=1;im=im.reshape(h,w,4);im[...,:3]*=im[...,3:];im=im.reshape(W,A,W,A,4).mean((1,3));a=im[...,3:];im[...,:3]/=np.maximum(a,1e-4)
    I=Image.fromarray((np.clip(im,0,1)*255+.5).astype('uint8'),'RGBA');return I.crop(I.getchannel('A').point(lambda x:255 if x>8 else 0).getbbox())
