"""Generate the original catalog artwork. Requires Pillow and NumPy."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter
import numpy as np

DEST = Path(__file__).resolve().parents[1] / "frontend/public/art"
DEST.mkdir(parents=True, exist_ok=True)
W, H = 1280, 720
Y, X = np.mgrid[0:H, 0:W]
PALETTES = {
    "rift": ((17, 18, 42), (155, 81, 200), (238, 156, 239), (14, 17, 35)),
    "current": ((5, 20, 33), (21, 104, 123), (103, 212, 197), (4, 19, 26)),
    "peak": ((17, 30, 52), (87, 120, 158), (255, 180, 138), (12, 24, 35)),
    "night": ((11, 14, 40), (56, 66, 151), (153, 180, 254), (10, 11, 26)),
    "golden": ((52, 25, 32), (210, 104, 53), (255, 206, 125), (41, 18, 31)),
    "wild": ((13, 31, 29), (74, 126, 86), (226, 205, 132), (14, 28, 25)),
    "red": ((40, 18, 37), (172, 58, 68), (252, 161, 103), (29, 15, 25)),
}


def blend(a, b, amount):
    return np.array(a) + (np.array(b) - np.array(a)) * np.asarray(amount)[..., None]


def ridge(draw, rng, depth, color):
    xs = np.arange(-25, W + 44, 13)
    knots = rng.uniform(0, 1, 17)
    valleys = np.interp(xs, np.linspace(-25, W + 44, len(knots)), knots)
    baseline = H * (0.58 + depth * 0.105)
    shape = baseline - valleys * 125 + np.sin(xs / 75) * 13
    vertices = list(zip(xs.tolist(), shape.astype(int).tolist()))
    draw.polygon(vertices + [(W + 44, H), (-25, H)], fill=color)
    for index in range(0, len(vertices) - 4, 4):
        (x, y), (nx, ny) = vertices[index], vertices[index + 4]
        shade = tuple(max(0, c - 9) for c in color)
        draw.polygon([(x, y), (nx, ny), (nx + 50, H), (x + 140, H)], fill=shade)


def planet_layer(canvas, rng, palette, mode):
    dark, glow, light, foreground = palette
    cx, cy, radius = (930, 265, 245) if mode == "rift" else (935, 235, 144)
    radial = np.sqrt((X-cx)**2 + (Y-cy)**2) / radius
    shade = np.clip(0.15 + (X-cx)/radius*0.38 - (Y-cy)/radius*0.67, 0, 1)
    terrain = (np.sin(X/13+np.sin(Y/18)*3)+np.cos(Y/29+X/79))*0.042
    inner = blend(dark, glow, shade + terrain)
    rim = np.clip((radial-0.83)*4, 0, 1) * np.clip((X-cx)/radius*0.55+0.55, 0, 1)
    inner = inner * (1-rim[..., None]) + np.array(light)*rim[..., None]
    outer = np.exp(-np.abs(radial-1)*21) * np.clip((X-cx)/radius*0.45+0.4,0,1)
    canvas = canvas + np.array(light)*outer[..., None]*0.38
    return np.where((radial<1)[..., None], inner, canvas)


def paint(mode, palette, seed):
    dark, glow, light, foreground = palette
    rng = np.random.default_rng(seed)
    sun_x, sun_y = (985, 272) if mode == "rift" else (825, 353)
    mist = np.exp(-((X-sun_x)/520)**2 - ((Y-sun_y)/315)**2)
    streams = np.sin(Y/28+X/190+np.sin(X/95))*np.sin(Y/73-X/240)
    canvas = blend(dark, glow, np.clip(0.08+mist*0.69+streams*mist*.19, 0, 1))
    if mode in ("rift", "red"):
        canvas = planet_layer(canvas, rng, palette, mode)
    else:
        flare = np.exp(-((X-850)/240)**2-((Y-382)/108)**2)
        canvas = canvas + np.array(light)*flare[..., None]*.27
    canvas = np.clip(canvas+rng.normal(0, 1.55, (H,W,1)), 0, 255).astype("uint8")
    image = Image.fromarray(canvas)
    draw = ImageDraw.Draw(image, "RGBA")
    if mode in ("rift", "red", "night"):
        for _ in range(530):
            x, y = int(rng.integers(80,W)), int(rng.integers(0,485))
            if mode == "rift" and (x-930)**2+(y-265)**2<245**2:
                continue
            a = int(rng.integers(22,166))
            draw.point((x,y), fill=(*light,a))
    if mode in ("golden", "peak", "wild"):
        draw.ellipse((789,326,889,426),fill=(*light,196))
    if mode == "current":
        for offset in range(19):
            line = [(x,int(155+offset*24 + 11*np.sin(x/62+offset)+17*np.sin(x/114))) for x in range(0,W,4)]
            draw.line(line,fill=(*light,35-offset),width=2)
        rays = Image.new("RGBA", (W,H))
        ray = ImageDraw.Draw(rays)
        for center in [560, 700, 830, 980]:
            ray.polygon([(center,0),(center+27,0),(center-90,550),(center-206,550)],fill=(*light,39))
        image.paste(rays.filter(ImageFilter.GaussianBlur(12)), (0,0), rays.filter(ImageFilter.GaussianBlur(12)))
        draw = ImageDraw.Draw(image,"RGBA")
        body=[(625,439),(695,416),(726,417),(752,437),(767,455),(730,478),(675,477),(642,461),(581,472),(593,446),(580,421)]
        draw.polygon(body,fill=(*foreground,228))
        draw.ellipse((746,451,751,456),fill=(*light,180))
    if mode == "night":
        for depth in range(3):
            for pos in range(-30,W,38):
                start=pos+int(rng.integers(0,16))
                top=int(rng.integers(295,505))+depth*44
                color=tuple(int(c*(.67-depth*.18)+f) for c,f in zip(glow,foreground))
                draw.rectangle((start,top,start+32,H),fill=color)
                for yy in range(top+8,610,16):
                    for xx in range(start+5,start+29,8):
                        if rng.random()<.21:
                            draw.rectangle((xx,yy,xx+2,yy+4),fill=(*light,82))
    else:
        for depth in range(4):
            amount=0.72-depth*.20
            color=tuple(int(x) for x in blend(foreground,glow,amount))
            ridge(draw,rng,depth,color)
    if mode == "rift":
        x,y=924,527
        draw.ellipse((x-16,y-13,x+15,y+17),fill=(28,24,49),outline=(242,172,231),width=2)
        draw.rounded_rectangle((x-17,y+7,x+18,y+63),radius=9,fill=(37,32,56),outline=(218,142,203),width=2)
        draw.rounded_rectangle((x-26,y+12,x-13,y+63),radius=5,fill=(33,27,49))
        draw.line((x-10,y+58,x-14,y+85,x-22,y+114),fill=(26,25,45),width=13)
        draw.line((x+8,y+58,x+11,y+86,x+20,y+113),fill=(26,25,45),width=13)
        draw.line((x+13,y+24,x+28,y+62),fill=(225,149,208),width=3)
    vignette = 1-np.clip(((X-W*.53)/(W*.78))**2+((Y-H*.44)/(H*.96))**2,0,.57)*.56
    output = Image.fromarray((np.array(image)*vignette[..., None]).astype("uint8"))
    output.save(DEST/f"{mode}.jpg",quality=86,optimize=True)


for index, (name, colors) in enumerate(PALETTES.items()):
    paint(name, colors, 144+index)

