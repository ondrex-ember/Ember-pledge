"""Runs every browser test in this folder. Needs: python3 + playwright, and a Chromium/Chrome.
  pip install playwright && python3 -m playwright install chromium     (or set CHROME_PATH=/path/to/chrome)
  npm i --no-save axe-core                                             (only for 09/10/30; skipped if missing)
Each script starts its own static server on a private port, except 01_smoke which uses :8099."""
import glob, os, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
axe = os.environ.get('AXE_PATH', os.path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'))
server = subprocess.Popen(['node', 'scripts/serve.mjs', '8099'], cwd=ROOT, stdout=subprocess.DEVNULL)
time.sleep(1)
failed = []
try:
    for path in sorted(glob.glob(os.path.join(HERE, '[0-9][0-9]_*.py'))):
        name = os.path.basename(path)
        if name.startswith(('09_', '10_', '30_')) and not os.path.exists(axe):
            print(f'SKIP {name} (axe-core not installed)')
            continue
        out = subprocess.run([sys.executable, path], capture_output=True, text=True, cwd=ROOT)
        text = out.stdout + out.stderr
        ok = out.returncode == 0 and 'FAIL' not in text and ('ALL PASSED' in text or 'passed' in text or 'TOTAL 0' in text or '11_' in name)
        if name.startswith('11_'):
            ok = out.returncode == 0 and 'OVERFLOW' not in text
        print(('PASS ' if ok else 'FAIL ') + name)
        if not ok:
            failed.append(name)
            print(text[-1500:])
finally:
    server.terminate()
print('FAILED: ' + ', '.join(failed) if failed else 'ALL BROWSER TESTS PASSED')
sys.exit(1 if failed else 0)
