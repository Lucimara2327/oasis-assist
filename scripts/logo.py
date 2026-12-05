# Prepara a logo para os PDFs: python3 scripts/logo.py caminho/da/logo.png
# Gera assets/logo-400.jpg (JPEG RGB baseline, quadrado, fundo branco).
import sys, os
from PIL import Image
src = sys.argv[1]
im = Image.open(src)
im = im.convert("RGBA")
bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
im = Image.alpha_composite(bg, im).convert("RGB")
w, h = im.size; s = max(w, h)
sq = Image.new("RGB", (s, s), (255, 255, 255)); sq.paste(im, ((s - w) // 2, (s - h) // 2))
root = os.path.join(os.path.dirname(__file__), "..", "assets"); os.makedirs(root, exist_ok=True)
for n in (400,):
    sq.resize((n, n), Image.LANCZOS).save(os.path.join(root, f"logo-{n}.jpg"), "JPEG", quality=80, progressive=False, optimize=False)
print("ok: assets/logo-400.jpg")
