#!/usr/bin/env python3
"""Fetch piano samples by immutable blob; verify content, allow resuming."""
import argparse,json,pathlib,urllib.request,sys
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r3'))
from fetch_samples import blob_sha
def fetch(out):
 out.mkdir(parents=True,exist_ok=True)
 for s in json.loads((HERE/'piano-set.json').read_text())['samples']:
  p=out/s['file']
  if p.exists() and blob_sha(p.read_bytes())==s['blob_sha']:continue
  url=f"https://api.github.com/repos/{s['repo']}/git/blobs/{s['blob_sha']}"
  req=urllib.request.Request(url,headers={'Accept':'application/vnd.github.raw+json','User-Agent':'starfall-noel-r4'})
  with urllib.request.urlopen(req,timeout=120) as response:data=response.read()
  if blob_sha(data)!=s['blob_sha']:raise ValueError('hash mismatch: '+s['file'])
  p.write_bytes(data)
  print(s['file'],flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);fetch(p.parse_args().out)
