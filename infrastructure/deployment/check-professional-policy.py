#!/usr/bin/env python3
"""Read-only validation of reviewed policy against the candidate Git checkout."""
import importlib.machinery, importlib.util, json, pathlib, stat

here=pathlib.Path(__file__).resolve().parent
loader=importlib.machinery.SourceFileLoader('deployer',str(here/'bc1q21-professional-deploy'))
spec=importlib.util.spec_from_loader(loader.name,loader)
d=importlib.util.module_from_spec(spec)
loader.exec_module(d)
policy=json.loads((here/'professional-static-allowlist.json').read_bytes())
d.validate_policy(policy)
root=here.parent.parent
total=0
for entry in policy['entries']:
    candidate=root/entry['path']
    assert candidate.is_file() and not candidate.is_symlink(), 'invalid file: '+entry['path']
    mode='100755' if candidate.stat().st_mode & stat.S_IXUSR else '100644'
    assert mode==entry['git_mode'], 'incorrect mode: '+entry['path']
    total+=candidate.stat().st_size
assert total<=policy['max_bytes']
print('Professional reviewed file policy verified:',len(policy['entries']),'files')
