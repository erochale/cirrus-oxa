from PIL import Image, ImageDraw
S = 1024
img = Image.new('RGB', (S, S), '#1D1D1F'); d = ImageDraw.Draw(img)
# Silueta geometrica sencilla de avioneta, linea fina
c = '#F2F4F7'; w = 26
def line(*p): d.line(p, fill=c, width=w, joint='curve'); [d.ellipse((x-w/2, y-w/2, x+w/2, y+w/2), fill=c) for x, y in p]
line((512, 250), (512, 770)); line((232, 470), (512, 430), (792, 470)); line((400, 770), (512, 730), (624, 770)); line((452, 250), (572, 250))
for n in (180, 192, 512): img.resize((n, n), Image.LANCZOS).save(f'public/icons/icon-{n}.png')
