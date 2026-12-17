#!/usr/bin/env python3
"""Inventory exact asset bytes. No asset is declared cleared merely because a license is mentioned upstream."""
import argparse, hashlib, json, sys
from pathlib import Path
R=Path(__file__).resolve().parents[1]
M=R/'docs/asset-review.json'
DIRS=['web/public/assets','web/public/vendor','desktop/mac/app/ui/assets','desktop/extension/assets','android/res/drawable','android/res/drawable-nodpi','android/res/mipmap-anydpi-v26']
EXTRAS=['desktop/mac/app/AppIcon.icns','desktop/mac/app/Messenger.ico']
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
# Source metadata is evidence to investigate, not a license decision.
def metadata():
    out={}
    for f in sorted((R/'web').glob('*-sources.json'))+[R/'desktop/extension/credits.json']:
        if not f.exists():continue
        doc=json.loads(f.read_text())
        items=doc.items() if isinstance(doc,dict) else ((i.get('file') or i.get('id'),i) for i in doc)
        for name,item in items:
            if not isinstance(item,dict):continue
            keys=[item.get('sha256')]+list(item.get('files',{}).values())
            for sha in keys:
                if isinstance(sha,str):out[sha]={'source':item.get('source') or item.get('url'), 'license_claim':item.get('license'), 'license_url':item.get('licenseUrl'), 'metadata':str(f.relative_to(R))}
    return out
def inventory():
    records={}; meta=metadata()
    for p in sorted({p for d in DIRS for p in (R/d).rglob('*') if p.is_file()}|{R/n for n in EXTRAS if (R/n).is_file()}):
        sha=digest(p); rec=records.setdefault(sha,{'sha256':sha,'paths':[],**meta.get(sha,{}),'status':'review_required','evidence':None})
        rec['paths'].append(p.relative_to(R).as_posix())
    return records
def main():
    p=argparse.ArgumentParser();p.add_argument('mode',choices=['inventory','check','gate']);args=p.parse_args()
    current=inventory();old={r['sha256']:r for r in json.loads(M.read_text())['assets']} if M.exists() else {}
    if args.mode=='inventory':
        for sha,record in current.items():
            if sha in old:record.update({k:old[sha][k] for k in ['status','evidence']})
        M.write_text(json.dumps({'note':'All third-party sources and artwork require permission verification. Approvals require specific evidence for the exact hash and redistribution scope. No approval inferred from repository availability.','assets':sorted(current.values(),key=lambda r:r['paths'][0])},ensure_ascii=False,indent=2)+'\n')
    elif {s:r['paths'] for s,r in current.items()}!={s:r['paths'] for s,r in old.items()}:
        sys.exit('Asset inventory differs; run inventory and review the changes before publication.')
    records=old if args.mode!='inventory' else current
    approved=sum(r['status']=='approved' and isinstance(r['evidence'],str) and r['evidence'].strip()!='' for r in records.values())
    print(f'{sum(len(r["paths"]) for r in records.values())} files / {len(records)} distinct hashes; {approved} approved; {len(records)-approved} need review')
    if args.mode=='gate' and approved!=len(records):sys.exit('PUBLICATION BLOCKED: rights review incomplete.')
if __name__=='__main__':main()
