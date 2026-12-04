"""Build the animated Minassa skit page (out/skit.html) from skit_tpl.html + the iPhone frame.
Usage: python3 make.py   (expects out/cap/amt3.png, out/cap/done.png from capture.js, fonts in out/assets/fonts)"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'daily'))
from iphone import iphone, CSS
tpl = open(os.path.join(HERE, 'skit_tpl.html'), encoding='utf8').read()
html = (tpl.replace('/*IPH_CSS*/', CSS.replace('<style>', '').replace('</style>', ''))
           .replace('<!--PHONE_AMT-->', iphone('cap/amt3.png', 0, 0, 560))
           .replace('<!--PHONE_DONE-->', iphone('cap/done.png', 0, 0, 470)))
open(os.path.join(HERE, 'out', 'skit.html'), 'w', encoding='utf8').write(html)
print('ok')
