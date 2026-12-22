#!/usr/bin/env python3
"""One-shot strict EAR build/render/verify; refuse stale output directory."""
import argparse,pathlib,subprocess,sys,os
HERE=pathlib.Path(__file__).resolve().parent
def run(src,out):
 if out.exists() and any(out.iterdir()):raise ValueError('choose a fresh output directory')
 out.mkdir(parents=True,exist_ok=True)
 def step(args,name):
  with (out/(name+'.log')).open('w') as f:subprocess.run([sys.executable,*map(str,args)],stdout=f,stderr=subprocess.STDOUT,check=True)
 step([HERE/'build_adm.py','--src',src,'--out',out],'build')
 adm=out/'Starfall-Noel-W5C-R3-ADM-BWF.wav'
 for layout in ['4+7+0','0+2+0']:
  step(['-m','ear.cmdline.render_file','--strict','--fail-on-overload','-s',layout,adm,out/('ear-'+layout+'.wav')],'render-'+layout)
 step([HERE/'verify_adm.py','--src',src,'--out',out],'verify')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--src',type=pathlib.Path,required=True);p.add_argument('--out',type=pathlib.Path,required=True);a=p.parse_args();run(a.src,a.out)
