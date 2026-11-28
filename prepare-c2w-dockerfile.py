"""Adapt container2wasm v0.8.5's GLib sort callback for WebAssembly."""
import sys

dockerfile = sys.stdin.read()
anchor = 'WORKDIR /glib\n'
if dockerfile.count(anchor) != 1:
    raise SystemExit('Expected one GLib build stage in the container2wasm Dockerfile')

patch = """RUN <<'MEWMEW_GLIB'
python3 - <<'PYTHON'
from pathlib import Path
p = Path('glib/gslist.c')
source = p.read_text()
old = '  return g_slist_sort_real (list, (GFunc) compare_func, NULL);'
if source.count(old) != 1:
    raise SystemExit('Unexpected GLib g_slist_sort implementation')
adapter = '''static gint
call_compare_func (gconstpointer left, gconstpointer right, gpointer data)
{
  const GCompareFunc *compare = data;
  return (*compare) (left, right);
}

'''
declaration = 'GSList *\\ng_slist_sort ('
if source.count(declaration) != 1:
    raise SystemExit('Unexpected GLib g_slist_sort declaration')
source = source.replace(declaration, adapter + declaration)
source = source.replace(old, '  return g_slist_sort_real (list, (GFunc) call_compare_func, &compare_func);')
p.write_text(source)
PYTHON
MEWMEW_GLIB
"""
sys.stdout.write(dockerfile.replace(anchor, anchor + patch))
