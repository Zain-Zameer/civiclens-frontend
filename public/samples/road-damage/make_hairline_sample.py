"""Make `hairline-close-up.jpg` — the "log it, do not alert" demo photo.

Why this file exists
--------------------
CivicLens has a deliberate rule: a crack narrower than about 3 mm that is not
spreading is *logged* and never escalated, because chasing an official about a
hairline is how an alert system gets ignored.

Demonstrating that rule needs a photograph of a genuine hairline crack, and no
freely licensed one could be found — every openly licensed road-crack photo in
the set is a crack that has already opened up. A hairline is also invisible in
a wide shot: across a 3.5 m lane in a 1024 px frame, one pixel is already about
4 mm, so the camera has to be close.

So this takes a clean patch of *real* asphalt out of `hairline-crack.jpg` and
draws a single fine crack across it. The chippings around it are real and about
10 mm across, which is what gives the grader its sense of scale: the drawn
crack is a fraction of a chipping wide, so it reads as the hairline it is meant
to be.

It is a **drawing on a photograph, not a photograph of a hairline crack**, and
README.md and samples.json both say so. Because the asphalt comes from a
CC BY 3.0 photograph, the result carries that licence and that credit.

Run it from this folder:
    ../../../../backend/.venv/Scripts/python.exe make_hairline_sample.py
"""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
SOURCE = HERE / "hairline-crack.jpg"
TARGET = HERE / "hairline-close-up.jpg"

# A patch of the source photo with no cracking in it, taken from the lower left.
# The right edge stops short of 540 px: the source has a real crack running down
# the frame there, and it must not creep into a photo about one fine crack.
CLEAN_BOX = (30, 440, 500, 768)
OUT_WIDTH = 1100

# Scale check, so the crack is drawn at an honest width. The source frame spans
# roughly 58 cm of road (its chippings are about 10 mm across), so this 470 px
# crop is about 23 cm wide. Blown up to 1100 px, one pixel is about 0.2 mm —
# which makes a 9 px line a crack of not quite 2 mm. That is a hairline, and it
# is what the rule in clean_grader() is written for.
CRACK_PX = (7, 10)


def clean_asphalt() -> Image.Image:
    """A crack-free close-up of real asphalt, scaled up so the chippings read."""
    crop = Image.open(SOURCE).convert("RGB").crop(CLEAN_BOX)
    scale = OUT_WIDTH / crop.width
    return crop.resize((OUT_WIDTH, round(crop.height * scale)), Image.LANCZOS)


def draw_hairline(img: Image.Image, seed: int = 5) -> Image.Image:
    """One thin, wandering crack — the width of a sand grain, not a chipping."""
    rnd = random.Random(seed)
    width, height = img.size

    # Walk left to right with small random turns, the way a real crack runs.
    x, y = 24.0, height * 0.70
    points: list[tuple[float, float]] = [(x, y)]
    drift = -0.30
    while x < width - 24:
        x += rnd.uniform(7, 15)
        drift += rnd.uniform(-0.16, 0.16)
        drift = max(-0.65, min(0.45, drift))
        y += drift * rnd.uniform(7, 15)
        y = max(height * 0.22, min(height * 0.84, y))
        points.append((x, y))

    # Draw on its own layer so the crack can be softened into the texture
    # instead of sitting on top of it like ink.
    layer = Image.new("L", img.size, 0)
    pen = ImageDraw.Draw(layer)
    for (x1, y1), (x2, y2) in zip(points, points[1:]):
        w = rnd.randint(*CRACK_PX)
        pen.line([x1, y1, x2, y2], fill=rnd.randint(205, 245), width=w)
        # Round the joins, or the crack looks like a chain of dashes.
        pen.ellipse([x2 - w / 2, y2 - w / 2, x2 + w / 2, y2 + w / 2], fill=225)
    # A short offshoot, as real cracks have.
    mid = points[len(points) // 2]
    pen.line([mid[0], mid[1], mid[0] + 60, mid[1] + 44], fill=190, width=CRACK_PX[0] - 2)

    layer = layer.filter(ImageFilter.GaussianBlur(1.3))
    # The crack is a dark line: paint near-black through the layer as a mask.
    dark = Image.new("RGB", img.size, (26, 25, 24))
    return Image.composite(dark, img, layer)


def draw_coin(img: Image.Image, centre: tuple[int, int], diameter: int = 114) -> Image.Image:
    """A coin laid beside the crack, which is how an inspector shows scale.

    Without something of known size in the frame the grader has to answer
    `size_reference_available: false` and leave the width as `null` — and then
    the hairline rule in `clean_grader()` cannot fire, because it refuses to
    silence a crack nobody has measured. A 24 mm coin is the everyday way to
    settle that, and at this crop's scale it is about 114 px across.
    """
    img = img.copy()
    pen = ImageDraw.Draw(img, "RGBA")
    cx, cy = centre
    r = diameter / 2

    # A soft contact shadow, so the coin sits on the road instead of floating.
    pen.ellipse([cx - r + 5, cy - r + 7, cx + r + 7, cy + r + 9], fill=(20, 19, 18, 110))
    pen.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(168, 164, 150, 255))
    # Milled rim, then a slightly darker face: enough for it to read as a coin.
    pen.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(132, 128, 114, 255), width=5)
    pen.ellipse(
        [cx - r * 0.74, cy - r * 0.74, cx + r * 0.74, cy + r * 0.74],
        fill=(152, 148, 134, 255),
        outline=(126, 122, 109, 255),
        width=3,
    )
    # A highlight along the top left, matching the sunlight on the chippings.
    pen.arc([cx - r + 4, cy - r + 4, cx + r - 4, cy + r - 4], 160, 310,
            fill=(206, 202, 188, 220), width=4)
    return img


def main() -> None:
    img = draw_hairline(clean_asphalt())
    # Place the coin on clean asphalt just above the crack, not touching it.
    img = draw_coin(img, (round(img.width * 0.30), round(img.height * 0.33)))
    img.save(TARGET, format="JPEG", quality=88, optimize=True)
    print(f"wrote {TARGET.name}: {img.size[0]}x{img.size[1]}, "
          f"{TARGET.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
