# Synthetic qualification driver only; public test vector, NEVER fund these words.
import importlib.util, json, pathlib, sys
path=pathlib.Path(__file__).resolve().parents[1]/'reference_recovery.py'
sys.path.insert(0,str(path.parent))
spec=importlib.util.spec_from_file_location('reference_recovery',path);module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
words=' '.join(['abandon']*11+['about'])
print(json.dumps(module.recover(words,json.load(sys.stdin),lambda _:True,rate=2)))
