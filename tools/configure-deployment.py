#!/usr/bin/env python3
"""Set the shared HTTPS guest origin before building the native clients."""
from pathlib import Path
from urllib.parse import urlsplit
import argparse, json, re
root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser();p.add_argument('--guest-origin');args=p.parse_args()
file=root/'shared/release.json'; cfg=json.loads(file.read_text())
if args.guest_origin is not None: cfg['guestOrigin']=args.guest_origin.rstrip('/')
u=urlsplit(cfg['guestOrigin'])
if (u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.path or u.port not in (None,443) or not re.fullmatch(r'[a-z0-9]+(?:[.-][a-z0-9]+)*',u.hostname) or '.' not in u.hostname):
    p.error('Use an HTTPS DNS origin without a path, credentials, port or query')
origin='https://'+u.hostname;cfg['guestOrigin']=origin
file.write_text(json.dumps(cfg,indent=2)+'\n')
(root/'desktop/mac/src/deployment.ts').write_text('export const deploymentOrigin = '+json.dumps(origin)+'\n')
(root/'desktop/mac/app/deployment.cjs').write_text("'use strict'\nmodule.exports = "+json.dumps(origin)+'\n')
java=root/'android/src/dev/obolevich/messenger/Deployment.java'
java.write_text('package dev.obolevich.messenger;\nfinal class Deployment { static final String HOST = '+json.dumps(u.hostname)+'; }\n')
(root/'android/mobile/deployment.js').write_text('window.msnDeploymentOrigin = '+json.dumps(origin)+';\n')
print('Native clients:',origin)
