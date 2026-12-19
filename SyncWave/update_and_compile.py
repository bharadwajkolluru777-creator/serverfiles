import os
import re
import subprocess
import shutil

py_script = r'c:\Users\Bharadwaj\OneDrive\Desktop\projects\SyncWave\generate_manual_html.py'

with open(py_script, 'r', encoding='utf-8') as f:
    text = f.read()

# Replace edge command to include --no-pdf-header-footer
if '--no-pdf-header-footer' not in text:
    text = text.replace(
        "'--disable-gpu',",
        "'--disable-gpu',\n    '--no-pdf-header-footer',"
    )

# Page number replacements for index table
replacements = [
    ('>1</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">2', '>6</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">2'),
    ('>3</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">3', '>8</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">3'),
    ('>6</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">4', '>10</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">4'),
    ('>9</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">5', '>12</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">5'),
    ('>12</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">6', '>14</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">6'),
    ('>15</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">7', '>16</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">7'),
    ('>18</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">8', '>18</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">8'),
    ('>21</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">9', '>20</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">9'),
    ('>24</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">10', '>22</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">10'),
    ('>27</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">11', '>23</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">11'),
    ('>29</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">12', '>25</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">12'),
    ('>31</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">13', '>26</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">13'),
    ('>33</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">14', '>27</td>\n        <td></td>\n        <td></td>\n      </tr>\n      <tr>\n        <td style="text-align: center; font-weight: bold;">14'),
    ('>35</td>\n        <td></td>\n        <td></td>\n      </tr>\n    </tbody>', '>29</td>\n        <td></td>\n        <td></td>\n      </tr>\n    </tbody>'),
]

for old, new in replacements:
    text = text.replace(old, new)

# Add page break rules to CSS if not present
if 'page-break-after: avoid;' not in text:
    text = text.replace(
        '.exp-header h2 {',
        '.exp-header, .section-h3, h2, h3 { page-break-after: avoid; break-after: avoid; }\n  .exp-header h2 {'
    )

with open(py_script, 'w', encoding='utf-8') as f:
    f.write(text)

print('Updated script. Now executing...')
res = subprocess.run(['python', py_script], capture_output=True, text=True)
print(res.stdout)
if res.stderr:
    print('STDERR:', res.stderr)
