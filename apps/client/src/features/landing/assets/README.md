# Landing page images

Drop a file into this folder, named exactly like the slot below, and it replaces the placeholder
art in that spot. Formats: `.webp` (best), `.png`, `.jpg`, `.avif`. No code change is needed, and
slots with no file keep showing the built-in art, so you can add them one at a time.

`public/landing/hero-learners.webp` (the hero group photo) is separate and already in place.

## How to generate them

Use any image generator you have commercial rights to (Midjourney, Firefly, Ideogram, Imagen,
DALL-E, etc.). Check the tool's terms before using output on a live site.

1. Paste the **style block** first, then the slot's **subject**.
2. For slots marked **transparent**, generate on a plain flat white or light-grey background and
   remove the background afterwards (remove.bg, Photoshop "Remove background", or `rembg`).
   Most generators cannot output real transparency.
3. Export at the listed size (or larger), as WebP at quality ~80. Keep each file under ~300 KB.

### Style block (use for every slot)

> Pixar-style 3D rendered illustration, soft studio lighting, glossy clay-like materials, rounded
> friendly shapes, vibrant but soft palette with sky blue and fresh green accents, clean
> composition, high detail, no text, no letters, no logos, no watermark

## Slots

| File name               | Size      | Transparent | Where it appears                                              |
| ----------------------- | --------- | ----------- | ------------------------------------------------------------- |
| `sky-hero`              | 2400×1400 | no          | Hero background behind the headline                           |
| `sky-clouds`            | 2400×1600 | no          | Cloud sky behind the four cards and the testimonials          |
| `character-standing`    | 900×1300  | yes         | Character card beside the stats                               |
| `pillar-courses`        | 800×640   | yes         | "Courses" card                                                |
| `pillar-workshops`      | 800×640   | yes         | "Workshops" card                                              |
| `pillar-progress`       | 800×640   | yes         | "Progress" card                                               |
| `pillar-outcomes`       | 800×640   | yes         | "Outcomes" card                                               |
| `hill-student`          | 2400×900  | yes (sky)   | Grassy hill with a student, under the four cards              |
| `course-web`            | 800×600   | yes         | React, TypeScript, web course cards                           |
| `course-ai`             | 800×600   | yes         | Machine learning / AI course cards                            |
| `course-data`           | 800×600   | yes         | Data and visualization course cards                           |
| `course-design`         | 800×600   | yes         | UX, UI and design course cards                                |
| `course-backend`        | 800×600   | yes         | Node, API security, Git course cards                          |
| `course-systems`        | 800×600   | yes         | System design course cards                                    |
| `bolt-orange`           | 900×900   | yes         | "Real-world focused learning"                                 |
| `bolt-blue`             | 900×900   | yes         | "Flexible, self-paced growth"                                 |
| `brain-fluffy`          | 700×600   | yes         | "Learn by doing" card                                         |
| `progress-steps`        | 700×600   | yes         | "Progress that's clear" card                                  |
| `footer-scene`          | 2400×1500 | no          | Closing scene above the giant wordmark                        |
| `avatar-1` … `avatar-6` | 400×400   | no          | Round portraits: trust pill, quote, instructors, testimonials |

## Subjects

**sky-hero**: A wide bright sky-blue gradient sky with soft volumetric white clouds drifting along
the left and right edges, a calm empty centre for text, the lower third fading to pale white-blue.
No ground, no people, no birds. Landscape 16:9.

**sky-clouds**: Soft pastel blue sky filled with big fluffy white cumulus clouds, densest and
brightest in the bottom corners, calm and empty in the middle. No ground, no people. Landscape.

**character-standing** _(transparent)_: Full-body 3D cartoon teenager standing front-on, relaxed
pose with hands in pockets, round dark sunglasses, navy bomber jacket over a light-blue t-shirt,
cargo trousers, white sneakers, confident friendly look. Plain white background.

**pillar-courses** _(transparent)_: A tilted collage of an open book with a gold star floating out
of it, a stack of colourful books, and a small cartoon student working on a laptop, pastel peach
and sky-blue tones. Plain white background.

**pillar-workshops** _(transparent)_: A glowing laptop showing a code editor, with a small rocket
launching beside it and tiny sparkles, mint green and sky-blue tones. Plain white background.

**pillar-progress** _(transparent)_: A glowing yellow light bulb above a rising bar chart with an
upward arrow, warm yellow and coral tones. Plain white background.

**pillar-outcomes** _(transparent)_: A gold trophy beside a graduation cap with a falling tassel
and a little confetti, deep navy and lilac tones. Plain white background.

**hill-student** _(transparent sky)_: A lush green grassy hill, curved like a planet horizon,
scattered with tiny white petals, a 3D cartoon student with a backpack and glasses standing on the
right side pointing upward. Flat white sky. Very wide, landscape 8:3.

**course-web** _(transparent)_: A laptop showing a colourful code editor, a small rocket taking
off behind it, two gears, a coffee cup, a `</>` symbol, purple and blue tones. White background.

**course-ai** _(transparent)_: A friendly white-and-blue robot with a glowing brain on its head,
beside a bullseye target and a gear, a floating dashboard panel, mint and sky-blue tones.

**course-data** _(transparent)_: A colourful bar chart, a pie chart, a magnifying glass and a
calendar card, orange, green and violet tones.

**course-design** _(transparent)_: A laptop displaying UI wireframes, a pencil, colour swatches
and a speech bubble, pink and lilac tones.

**course-backend** _(transparent)_: Stacked database cylinders and a small server, a shield with
a padlock, a floating `{ }` API bracket card, teal and indigo tones.

**course-systems** _(transparent)_: Isometric connected cloud and server blocks linked by glowing
lines, like a system diagram, blue and violet tones.

**bolt-orange** _(transparent)_: A giant plush lightning bolt covered in soft white fur with an
orange velvet edge, tilted about 15 degrees, soft shadow, studio lighting. White background.

**bolt-blue** _(transparent)_: The same plush lightning bolt covered in soft white fur with a
bright blue velvet edge, tilted the opposite way. White background.

**brain-fluffy** _(transparent)_: A brain made of soft light-blue cotton-cloud puffs, gently
glowing, floating. White background.

**progress-steps** _(transparent)_: Three fluffy white-and-blue snow steps, each with a blue
check-mark badge, a small golden flag on the top step, tiny sparkles. White background.

**footer-scene**: A wide 3D illustrated outdoor scene: bright blue sky with soft clouds and a
flock of white birds; a big leafy tree on the right with a small yellow birdhouse; three cheerful
cartoon students sitting on the grass sharing one laptop, with a stack of books topped by an
apple and a take-away coffee cup beside them; lush green meadow in the foreground that fades to
yellow-green at the bottom edge so it joins the green footer. Landscape 8:5.

**avatar-1 … avatar-6**: Head-and-shoulders 3D cartoon portrait on a plain light-blue background,
friendly smile, centred, square. Make six different people (vary gender, skin tone, hair and
clothing): 1 young woman with glasses, 2 teenage boy with curly hair, 3 woman with a ponytail,
4 young man with a beard, 5 older woman teacher, 6 young man with a cap.
