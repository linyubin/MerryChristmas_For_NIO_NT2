"""Native Mesa/EGL diagnostic only — not browser rendering or NT2 hardware."""
import ctypes as C
import ctypes.util, hashlib, json, re
from pathlib import Path

egl=C.CDLL(ctypes.util.find_library("EGL"))
gl=C.CDLL(ctypes.util.find_library("GLESv2"))
I=C.c_int; U=C.c_uint; P=C.c_void_p; S=C.c_char_p; F=C.c_float
def bind(lib,name,result,*types):
    fn=getattr(lib,name);fn.restype=result;fn.argtypes=types;return fn
getproc=bind(egl,"eglGetProcAddress",P,S)
platform_addr=getproc(b"eglGetPlatformDisplayEXT")
assert platform_addr,"surfaceless EGL platform unavailable"
get_display=C.CFUNCTYPE(P,U,P,C.POINTER(I))(platform_addr)
d=get_display(0x31DD,None,None)
initialize=bind(egl,"eglInitialize",U,P,C.POINTER(I),C.POINTER(I))
major=I();minor=I();assert initialize(d,C.byref(major),C.byref(minor)),"EGL initialize"
assert bind(egl,"eglBindAPI",U,U)(0x30A0)
attrs=(I*15)(0x3033,1,0x3040,4,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
cfg=P();n=I();assert bind(egl,"eglChooseConfig",U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,attrs,C.byref(cfg),1,C.byref(n)) and n.value==1
surface=bind(egl,"eglCreatePbufferSurface",P,P,P,C.POINTER(I))(d,cfg,(I*5)(0x3057,128,0x3056,64,0x3038))
context=bind(egl,"eglCreateContext",P,P,P,P,C.POINTER(I))(d,cfg,None,(I*3)(0x3098,2,0x3038))
assert surface and context and bind(egl,"eglMakeCurrent",U,P,P,P,P)(d,surface,surface,context)
getstr=bind(gl,"glGetString",S,U)
source=Path(__file__).resolve().parents[1].joinpath("site/app.js").read_text()
floor_y=re.search(r"const FLOOR_Y=(-?[0-9.]+)",source).group(1)
def shader_src(name):
    match=re.search(r"const "+name+r"=([`'])(.*?)\1;",source,re.S)
    assert match,name
    return match.group(2).replace("${FLOOR_Y}",floor_y).encode()
create=bind(gl,"glCreateShader",U,U)
set_source=bind(gl,"glShaderSource",None,U,I,C.POINTER(S),C.POINTER(I))
compile_shader=bind(gl,"glCompileShader",None,U)
shader_iv=bind(gl,"glGetShaderiv",None,U,U,C.POINTER(I))
shader_log=bind(gl,"glGetShaderInfoLog",None,U,I,C.POINTER(I),P)
def compile_one(name,kind):
    sh=create(kind);src=shader_src(name);b=S(src)
    set_source(sh,1,C.byref(b),None);compile_shader(sh);ok=I();shader_iv(sh,0x8B81,C.byref(ok))
    if not ok.value:
        msg=C.create_string_buffer(4096);shader_log(sh,4096,None,msg);raise RuntimeError(name+": "+msg.value.decode())
    return sh,hashlib.sha256(src).hexdigest()
def link(vs,fs):
    v,v_hash=compile_one(vs,0x8B31);f,f_hash=compile_one(fs,0x8B30)
    p=bind(gl,"glCreateProgram",U)();attach=bind(gl,"glAttachShader",None,U,U)
    attach(p,v);attach(p,f);bind(gl,"glLinkProgram",None,U)(p);ok=I();bind(gl,"glGetProgramiv",None,U,U,C.POINTER(I))(p,0x8B82,C.byref(ok))
    if not ok.value:
        msg=C.create_string_buffer(4096);bind(gl,"glGetProgramInfoLog",None,U,I,C.POINTER(I),P)(p,4096,None,msg);raise RuntimeError(msg.value.decode())
    return p,{vs:v_hash,fs:f_hash}
particle,h1=link("VS","FS");glass,h2=link("GLASS_VS","GLASS_FS")
# Real glass pixels, exact production shader with padded color-boundary input.
use=bind(gl,"glUseProgram",None,U);use(glass)
viewport=bind(gl,"glViewport",None,I,I,I,I);viewport(0,0,128,64)
gen_buf=bind(gl,"glGenBuffers",None,I,C.POINTER(U));buf=U();gen_buf(1,C.byref(buf))
bind(gl,"glBindBuffer",None,U,U)(0x8892,buf)
verts=(F*8)(-1,-1,1,-1,-1,1,1,1)
bind(gl,"glBufferData",None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(verts),verts,0x88E4)
attr=bind(gl,"glGetAttribLocation",I,U,S)(glass,b"a");assert attr>=0
bind(gl,"glEnableVertexAttribArray",None,U)(attr);bind(gl,"glVertexAttribPointer",None,U,I,U,U,I,P)(attr,2,0x1406,0,0,None)
tex=U();bind(gl,"glGenTextures",None,I,C.POINTER(U))(1,C.byref(tex));bind(gl,"glBindTexture",None,U,U)(0x0DE1,tex)
param=bind(gl,"glTexParameteri",None,U,U,I)
for k in (0x2800,0x2801): param(0x0DE1,k,0x2601)
for k in (0x2802,0x2803): param(0x0DE1,k,0x812F)
tw,th=152,88
# Two colors split near left edge; pattern is artificial, no product imagery.
pixels=(C.c_ubyte*(tw*th*4))()
for y in range(th):
    for x in range(tw):
        i=(y*tw+x)*4;pixels[i:i+4]=(240,30,150,255) if x<20 else (30,190,150,255)
bind(gl,"glTexImage2D",None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,tw,th,0,0x1908,0x1401,pixels)
loc=bind(gl,"glGetUniformLocation",I,U,S)
u2=bind(gl,"glUniform2f",None,I,F,F);u1=bind(gl,"glUniform1f",None,I,F)
bind(gl,"glUniform1i",None,I,I)(loc(glass,b"scene"),0)
u2(loc(glass,b"size"),128,64);u2(loc(glass,b"sampleInset"),12/tw,12/th);u1(loc(glass,b"radius"),18)
draw=bind(gl,"glDrawArrays",None,U,I,I);read=bind(gl,"glReadPixels",None,I,I,I,I,U,U,P)
def probe(strength):
    u1(loc(glass,b"strength"),strength);draw(0x0005,0,4)
    rgba=(C.c_ubyte*(128*64*4))();read(0,0,128,64,0x1908,0x1401,rgba)
    return bytes(rgba)
a,b=probe(0),probe(10)
def px(arr,x,y): return list(arr[(y*128+x)*4:(y*128+x)*4+4])
assert px(b,0,0)[3]==0 and px(b,64,32)[3]>150
candidates=[(x,y,px(a,x,y),px(b,x,y)) for y in range(20,44) for x in range(1,20) if px(b,x,y)[3]>150]
strongest=max(candidates,key=lambda p:sum(abs(p[2][i]-p[3][i]) for i in range(3)))
assert sum(abs(strongest[2][i]-strongest[3][i]) for i in range(3))>100,strongest
# Real depth-proxy behavior through the production particle program.
use(particle)
clear=bind(gl,"glClear",None,U);bind(gl,"glClearColor",None,F,F,F,F)(0,0,0,0)
enable=bind(gl,"glEnable",None,U);disable=bind(gl,"glDisable",None,U)
mask=bind(gl,"glColorMask",None,U,U,U,U);depthmask=bind(gl,"glDepthMask",None,U)
bind(gl,"glDepthFunc",None,U)(0x0203);bind(gl,"glClearDepthf",None,F)(1)
for key,v in {"time":0,"angle":0,"aspect":2,"scale":3,"dpr":1,"beat":0,"kind":0,"force":0,"alpha":1,"morph":0,"size":1,"tilt":0,"flat":0,"depthPass":0}.items():
    u1(loc(particle,("u_"+key).encode()),v)
for key in ("offset","pointer"): u2(loc(particle,("u_"+key).encode()),0,0)
get_attr=bind(gl,"glGetAttribLocation",I,U,S)
disable_attr=bind(gl,"glDisableVertexAttribArray",None,U);attr3=bind(gl,"glVertexAttrib3f",None,U,F,F,F);attr2=bind(gl,"glVertexAttrib2f",None,U,F,F)
for name in (b"a_pos",b"a_alt",b"a_color",b"a_meta"):
    disable_attr(get_attr(particle,name))
attr3(get_attr(particle,b"a_alt"),0,0,0);attr3(get_attr(particle,b"a_color"),1,1,1);attr2(get_attr(particle,b"a_meta"),8,0)
pos=get_attr(particle,b"a_pos")
def geometry(vertices,primitive):
    raw=(F*len(vertices))(*vertices)
    bind(gl,"glBufferData",None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(raw),raw,0x88E4)
    bind(gl,"glEnableVertexAttribArray",None,U)(pos);bind(gl,"glVertexAttribPointer",None,U,I,U,U,I,P)(pos,3,0x1406,0,0,None);draw(primitive,0,len(vertices)//3)
def depth_probe(z):
    depthmask(1);mask(1,1,1,1);clear(0x4100);enable(0x0B71)
    mask(0,0,0,0);u1(loc(particle,b"u_depthPass"),1);geometry([-3,-3,2,3,-3,2,0,3,2],4)
    mask(1,1,1,1);u1(loc(particle,b"u_depthPass"),0);depthmask(0);geometry([0,0,z],0)
    out=(C.c_ubyte*4)();read(64,32,1,1,0x1908,0x1401,out)
    depthmask(1);disable(0x0B71);return list(out)
behind,front=depth_probe(0),depth_probe(3)
assert behind==[0,0,0,0] and front[3]>100,(behind,front)
# Compare actual GPU point centroid against independent CPU projection for the galaxy tilt.
import math
parities=[]
projection_scale=2.0
u1(loc(particle,b"u_scale"),projection_scale)
for angle,tilt,flat in [(0,.14,0),(.7,.9,.5),(1.2,1.45,1)]:
    x,y,z=1.2,.8,.1
    for key,value in {"kind":3,"angle":angle,"tilt":tilt,"flat":flat}.items():u1(loc(particle,("u_"+key).encode()),value)
    mask(1,1,1,1);clear(0x4100);geometry([x,y,z],0)
    rgba=(C.c_ubyte*(128*64*4))();read(0,0,128,64,0x1908,0x1401,rgba)
    mass=0;cx=cy=0
    for py in range(64):
        for px_ in range(128):
            weight=rgba[(py*128+px_)*4+3];mass+=weight;cx+=(px_+.5)*weight;cy+=(py+.5)*weight
    assert mass>0
    cx/=mass;cy/=mass
    xx=math.cos(angle)*x-math.sin(angle)*y;yy=math.sin(angle)*x+math.cos(angle)*y
    y2=math.cos(tilt)*yy-math.sin(tilt)*z;z2=math.sin(tilt)*yy+math.cos(tilt)*z
    xx*=1-.28*flat;z2*=1-.28*flat;y2+=float(floor_y)*flat
    dep=max(4,11.5-z2);wantx=(1+xx*projection_scale/dep/2)*64;wanty=(1+y2*projection_scale/dep)*32
    deviation=math.hypot(cx-wantx,cy-wanty);assert deviation<=2,(cx,cy,wantx,wanty)
    parities.append({"angle":angle,"tilt":tilt,"flat":flat,"centroid_error_px":round(deviation,4)})
error=bind(gl,"glGetError",U)();assert error==0,error
print(json.dumps({"egl":f"{major.value}.{minor.value}","renderer":getstr(0x1F01).decode(),"gl":getstr(0x1F02).decode(),"programs":"PASS","hashes":h1|h2,"corner":px(b,0,0),"center":px(b,64,32),"refraction_probe":strongest,"depth_probe":{"behind":behind,"front":front},"projection_parity":parities,"gl_error":error},indent=2))
bind(egl,"eglTerminate",U,P)(d)
