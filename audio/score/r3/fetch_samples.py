#!/usr/bin/env python3
"""Fetch CC0 recordings by exact Git blob identity; no samples bundled in Git."""
import argparse, hashlib, json, pathlib, urllib.request, urllib.parse
HERE=pathlib.Path(__file__).resolve().parent
def blob_sha(data):
 return hashlib.sha1(b'blob '+str(len(data)).encode()+b'\0'+data).hexdigest()
def fetch(out):
 out.mkdir(parents=True,exist_ok=True)
 for s in json.loads((HERE/'sample-set.json').read_text())['samples']:
  p=out/s['file']
  if p.exists() and blob_sha(p.read_bytes())==s['blob_sha']:continue
  # GitHub blob API identifies immutable content by hash; raw response avoids base64.
  url=f"https://api.github.com/repos/{s['repo']}/git/blobs/{s['blob_sha']}"
  req=urllib.request.Request(url,headers={'Accept':'application/vnd.github.raw+json','User-Agent':'starfall-noel-r3'})
  # Anonymous API rate limit: 56 assets fit within 60 requests/hour on a fresh IP.
  with urllib.request.urlopen(req,timeout=120) as response:data=response.read()
  if blob_sha(data)!=s['blob_sha']:raise ValueError(f"source hash mismatch: {s['file']}")
  p.write_bytes(data)
  print(s['file'],flush=True)
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);fetch(p.parse_args().out)
