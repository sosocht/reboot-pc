# Usage : python3 chrome.py node mon_script.mjs ...
# Attend une des places de l'équipe, lance la commande en priorité basse, puis rend la place (verrou libéré tout seul).
import fcntl, os, subprocess, sys, tempfile, time

ICI = os.path.dirname(os.path.abspath(__file__))
PLACES = int(os.environ.get('PLACES_REBOOT', 2))

def prendre():
    while True:
        for i in range(PLACES):
            f = open(os.path.join(tempfile.gettempdir(), f'reboot-place-{i}.verrou'), 'a')
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                return f
            except BlockingIOError:
                f.close()
        time.sleep(1)

# aucun son dans les enceintes du joueur : le script doit couper la sortie audio de Chrome
for x in sys.argv[2:]:
    if x.endswith(('.mjs', '.js', '.sh', '.py')) and os.path.isfile(x):
        t = open(x, encoding='utf8', errors='ignore').read()
        if 'headless' in t and ('disable-audio-output' not in t or '--no-sandbox' not in t or 'REBOOT_MUET' not in t):
            sys.exit('REFUSÉ : il faut --disable-audio-output, --no-sandbox et le contrôle REBOOT_MUET dans ' + x)
verrou = prendre()
mac = ['sandbox-exec', '-f', os.path.join(ICI, 'muet.sb')] if sys.platform == 'darwin' else []
sys.exit(subprocess.call([*mac, 'nice', '-n', '10', *sys.argv[1:]], env={**os.environ, 'REBOOT_MUET': '1'}))
