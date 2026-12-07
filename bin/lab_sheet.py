import sys
from PIL import Image, ImageDraw
out, cols, width = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
tiles = []
for f in files:
    im = Image.open(f).convert("RGB")
    h = round(im.height * width / im.width)
    im = im.resize((width, h), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    label = f.replace("\\", "/").split("/")[-1].rsplit(".", 1)[0]
    d.rectangle([0, 0, 8 + 7 * len(label), 16], fill=(0, 0, 0))
    d.text((4, 2), label, fill=(255, 255, 255))
    tiles.append(im)
rows = (len(tiles) + cols - 1) // cols
th = max(t.height for t in tiles)
sheet = Image.new("RGB", (cols * width, rows * th), (30, 30, 30))
for i, t in enumerate(tiles):
    sheet.paste(t, ((i % cols) * width, (i // cols) * th))
sheet.save(out)
print(out, sheet.size)
