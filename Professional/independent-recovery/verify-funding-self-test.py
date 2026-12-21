"""Public synthetic smoke test only. Does not sign or contact the network."""
import copy
from pathlib import Path
from verify_funding import read, verify

vector = read(Path(__file__).with_name('verify-funding-self-test-vector.json'))
actual = verify(vector['review'], vector['evidence'])
if any(actual.get(k) != v for k, v in vector['expected'].items()):
    raise SystemExit('STOP: synthetic verifier result mismatch')
modified = copy.deepcopy(vector['review'])
modified['miningFeeSats'] += 1
try:
    verify(modified, vector['evidence'])
except ValueError:
    print('PASS: synthetic match and altered fee rejection. No chain or hardware verification.')
else:
    raise SystemExit('STOP: altered fee was accepted')
