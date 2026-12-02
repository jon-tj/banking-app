"""Assembles FBD_Final.md from parts/ and resolves {{include path}} lines.
Included documents are demoted so that their headings sit under the including section."""
import re, os
HERE = os.path.dirname(os.path.abspath(__file__))
def demote(text, levels):
    out = []
    for line in text.split('\n'):
        m = re.match(r'^(#+) (.*)', line)
        if m:
            n = len(m.group(1))
            if n == 1:     # the document title is dropped
                continue
            line = '#' * min(6, n + levels) + ' ' + m.group(2)
        out.append(line)
    return '\n'.join(out)
def resolve(text):
    def rep(m):
        p = m.group(1).strip()
        body = open(os.path.join(HERE, p)).read()
        lvl = 2 if p.endswith(('FR_Specification.md', 'README.md')) else 0
        body = demote(body, lvl) if lvl else body
        # images in included docs are relative to the included file
        base = os.path.dirname(p)
        if base:
            body = re.sub(r'src="(?!http)([^"]+)"', lambda k: f'src="{os.path.normpath(os.path.join(base, k.group(1)))}"', body)
        return body
    return re.sub(r'^\{\{include (.+?)\}\}$', rep, text, flags=re.M)
parts = sorted(f for f in os.listdir(os.path.join(HERE, 'parts')) if f.endswith('.md'))
doc = '\n'.join(open(os.path.join(HERE, 'parts', f)).read() for f in parts)
doc = resolve(doc)
open(os.path.join(HERE, 'FBD_Final.md'), 'w').write(doc)
words = len(re.findall(r'\w+', doc))
print('FBD_Final.md:', len(doc.split('\n')), 'lines,', words, 'words,', doc.count('[[TBD'), 'TBD markers')
