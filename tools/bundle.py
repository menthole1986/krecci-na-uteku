# Zabalí všechny modely .glb do jednoho souboru JSON (base64) pro hosting, který .glb neumí.
#   python3 tools/bundle.py cilovy/soubor.json
import base64, glob, json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = {os.path.basename(p)[:-4]: base64.b64encode(open(p, 'rb').read()).decode() for p in sorted(glob.glob(os.path.join(root, 'assets', 'models', '*.glb')))}
json.dump(out, open(sys.argv[1], 'w'))
print(len(out), 'modelu,', os.path.getsize(sys.argv[1]) // 1024, 'kB')
