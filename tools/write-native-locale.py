from pathlib import Path
import re,json
base=Path(__file__).resolve().parents[1]
s=(base/'shared/i18n.ts').read_text()
block=s.split('export const uiEn: Record<string, string> = {',1)[1].split('\n}',1)[0]
entries=re.findall(r"'((?:[^'\\]|\\.)*)'\s*:\s*'((?:[^'\\]|\\.)*)'",block)
data=dict(entries)
if len(data)!=len(entries):raise SystemExit('Duplicate dictionary entry')
path=base/'desktop/mac/app/ui/ui-en.json'
path.write_text(json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
print('Native menu strings:',len(data))
