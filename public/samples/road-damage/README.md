# Bundled demo photos — road damage

These photographs are the sample set for CivicLens **demo mode** (`MonitorMode
= demo`). They let the screener, the grader and the before/after check run in a
classroom without a live camera: the UI reads `samples.json`, shows each sample
as a card, and posts the chosen one to `POST /api/monitoring/monitors/{id}/sample`.

Six of the seven files are real photographs taken by other people and reused
under an open licence. **Licensing accuracy matters more than image quality.**
Nothing was added to this folder unless its licence template could actually be
read, so the table below is a record of what each file page said, not a guess.

The seventh, `after-repair-same-spot.jpg`, is the one exception and is labelled
as such everywhere: it is `before-repair.jpg` with the crack painted over, made
by `make_repaired_sample.py` in this folder so that the before/after check has a
pair that can actually pass. It is a **digitally altered image, not a photograph
of a real repair**, and it inherits its source photo's CC BY-SA 2.0 licence.

## How the licences were checked

`commons.wikimedia.org` could not be reached from the machine this was built on,
so the licence data was read from the MediaWiki API instead, at
`https://en.wikipedia.org/w/api.php` with
`action=query&prop=imageinfo&iiprop=url|extmetadata`. That returns the same
`LicenseShortName`, `UsageTerms`, `LicenseUrl` and `Artist` values that the
Commons **File:** page renders, because both are generated from the licence
template on that page. The **Source** column below gives the File: page URL the
API reported as `descriptionurl` — that is the page each file came from.
Checked on 2026-12-19.

## The files

| File | What it shows | Source (file page) | Author / credit | Licence | Modified? |
|---|---|---|---|---|---|
| `hairline-crack.jpg` | Close-up of sound asphalt crossed by a single fine crack, clearly narrower than the surrounding chippings. Spain. | https://commons.wikimedia.org/wiki/File:002_Damaged_road_surface_background_-_cracked_asphalt_blacktop_in_Spain.jpg | Marek Ślusarczyk (Tupungato) | CC BY 3.0 — "Creative Commons Attribution 3.0" — https://creativecommons.org/licenses/by/3.0 | Yes — downloaded at 1280 px wide, resized to 1152×768 and re-encoded as JPEG q72; EXIF dropped. |
| `medium-crack.jpg` | Close-up of cracked asphalt on a bike trail, cracks clearly open with plants growing through. Minnesota, USA. | https://commons.wikimedia.org/wiki/File:Asphalt_Cracks_(42291397720).jpg | Tony Webster, from Minneapolis, Minnesota, United States | CC BY 2.0 — "Creative Commons Attribution 2.0" — https://creativecommons.org/licenses/by/2.0 | Yes — original is 7952×5304; downloaded at 1280 px wide and re-encoded as JPEG q72; EXIF dropped. |
| `severe-pothole.jpg` | A real pothole in a road, broken edges, loose stone in the bottom, beside a yellow kerb line. Whitepit Lane, Newport, Isle of Wight. | https://commons.wikimedia.org/wiki/File:Newport_Whitepit_Lane_pot_hole.JPG | Editor5807 | CC BY 3.0 — "Creative Commons Attribution 3.0" — https://creativecommons.org/licenses/by/3.0 | Yes — original is 4000×3000; downloaded at 1280 px wide and re-encoded as JPEG q72; EXIF dropped. |
| `dangerous-failure.jpg` | A lane whose surface has failed completely: extensive crocodile/alligator cracking breaking the asphalt into loose plates, through a painted arrow. Australia. | https://commons.wikimedia.org/wiki/File:Deteriorated_asphalt.jpg | Bidgee | CC BY-SA 3.0 — "Creative Commons Attribution-Share Alike 3.0" — https://creativecommons.org/licenses/by-sa/3.0 | Yes — original is 2000×1951; downloaded at 1280 px wide and re-encoded as JPEG q64; EXIF dropped. |
| `before-repair.jpg` | A narrow rural lane with a long crack running down the carriageway. Used as the "before" photo. | https://commons.wikimedia.org/wiki/File:An_ominous_crack_in_the_road_surface_-_geograph.org.uk_-_6837497.jpg | Oliver Dixon, via Geograph Britain and Ireland (https://www.geograph.org.uk/profile/3462) | CC BY-SA 2.0 — "Creative Commons Attribution-Share Alike 2.0" — https://creativecommons.org/licenses/by-sa/2.0 | Re-encoded only — kept at the Commons size of 1024×768, saved as JPEG q88; EXIF dropped. |
| `after-repair-same-spot.jpg` | `before-repair.jpg` with the crack covered by a sealed-bitumen repair strip. The proof photo that **passes** the check. **Digitally altered — not a photograph of a real repair.** | Derived from https://commons.wikimedia.org/wiki/File:An_ominous_crack_in_the_road_surface_-_geograph.org.uk_-_6837497.jpg | Oliver Dixon, via Geograph Britain and Ireland (https://www.geograph.org.uk/profile/3462); repair strip added by this project | CC BY-SA 2.0 — share-alike inherited from the source photo — https://creativecommons.org/licenses/by-sa/2.0 | Yes — crack overpainted by `make_repaired_sample.py`, saved as JPEG q84 at 1024×768. |
| `after-repair.jpg` | A rural lane with a fresh, even, newly laid surface. The proof photo that **fails** the check, because it is a different road. North-west Scotland. | https://commons.wikimedia.org/wiki/File:Recently_resurfaced_road_-_geograph.org.uk_-_6202955.jpg | Richard Dorrell, via Geograph Britain and Ireland (https://www.geograph.org.uk/profile/20032) | CC BY-SA 2.0 — "Creative Commons Attribution-Share Alike 2.0" — https://creativecommons.org/licenses/by-sa/2.0 | Re-encoded only — kept at the Commons size of 1280×960, saved as JPEG q88; EXIF dropped. |

### About the before/after pair

There are **two** proof photos on purpose, because the demo needs to show both
outcomes of the before/after check.

**`after-repair-same-spot.jpg` should PASS.** It is `before-repair.jpg` with the
crack painted over by a sealed-bitumen repair strip, produced by
`make_repaired_sample.py` in this folder. Everything else in the frame — the
marker posts, the verge, the trees, the camera angle — is untouched, so it
genuinely is the same place and a repair the checker can accept. It is a
**digitally altered image, not a photograph of a real repair**, and it must
never be presented as one. Because it is derived from a CC BY-SA 2.0
photograph, it carries the same CC BY-SA 2.0 licence and the same credit to
Oliver Dixon; regenerate it at any time by running:

```
..\..\..\..\backend\.venv\Scripts\python.exe make_repaired_sample.py
```

**`before-repair.jpg` and `after-repair.jpg` are not the same place.** They are
two different rural lanes in Britain, photographed by two different people. They
are a plausible pair — a narrow, single-carriageway country lane with a cracked
surface, and a narrow, single-carriageway country lane that has just been
resurfaced — which is enough to walk a professor through the proof-photo step.
It is not enough to pass a strict *same location* check: an honest grader
looking at these two should set `same_location: false`. Say that out loud in the
demo; it is a better story than pretending otherwise.

### Attribution in the app

CC BY and CC BY-SA both require credit wherever the image is shown. The ready-made
credit lines are in `ATTRIBUTION.txt` next to this file. CC BY-SA also means that
if you publish a *modified* version of `dangerous-failure.jpg`,
`before-repair.jpg` or `after-repair.jpg`, the modified image has to go out under
the same share-alike licence. Resizing and re-encoding, as done here, counts as
modifying.

## Swapping in images from the big research datasets

If you want more realistic or more varied damage than six photographs, three
public pavement datasets are the usual starting points. **Check each one's terms
before you copy any of its images into this repository** — a licence that is fine
for training a model on your own machine is not automatically a licence to
redistribute the pictures inside a public Git repo. Here is what each one
actually said when it was checked on 2026-12-19.

| Dataset | What it is | Licence, as found |
|---|---|---|
| **RDD2022** | 47,420 road images from Japan, India, the Czech Republic, Norway, the USA and China, released for the CRDDC'2022 challenge. figshare DOI `10.6084/m9.figshare.21431547`. | **No licence stated.** The figshare record's licence field is empty (the figshare API returns `{"value": null, "name": null, "url": null}`). The description only says under "Usage" that municipalities and road agencies "may utilize the RDD2022 dataset" and that researchers may use it for benchmarking. A Hugging Face re-upload claims CC BY-SA 4.0 but states it is **not** the official RDD2022, so it does not settle the question. Treat RDD2022 as *unclear* and do not commit its images here without asking the authors. |
| **Crack500** | ~500 pavement crack photographs with pixel-level masks, distributed with the "Feature Pyramid and Hierarchical Boosting Network" work at https://github.com/fyangneil/pavement-crack-detection. | **No licence stated.** The repository has no licence file and no licence section; the only terms-like sentence in the README is "please cite the corresponding papers when using these datasets." That is a citation request, not a licence. Treat Crack500 as *unclear* and do not redistribute its images here. |
| **SDNET2018** | 56,000+ annotated images of cracked and non-cracked concrete bridge decks, walls and pavements, Utah State University, DOI `10.15142/T3TD19`, at https://digitalcommons.usu.edu/all_datasets/48/ | **Creative Commons Attribution.** The page says "This work is licensed under a Creative Commons Attribution 4.0 License", while the badge image next to it is the older CC BY 3.0 badge. Either way it is a plain attribution licence, so redistribution with credit is allowed — but note the mismatch and credit Maguire, Dorafshan and Thomas (2018). SDNET2018 is concrete, not asphalt, so its `asset_type` would be `wall`, `bridge` or `building` rather than `road`. |

To swap an image in:

1. Drop the new file in this folder with the same name as the one it replaces,
   keeping it roughly 1000–1600 px on the long side and under ~400 KB.
2. Update that image's row in the table above with its real source URL, author
   and licence — never copy a row across.
3. Add or remove its credit line in `ATTRIBUTION.txt`.
4. `samples.json` only needs editing if the `id`, `expected_severity`,
   `asset_type` or `role` changes.

`asset_type` must be one of the contract's asset types
(`road | bridge | wall | pipe | pole | building | other`) and
`expected_severity` one of `minor | medium | severe | dangerous`, or `null` for
the "after" image. See `docs/monitoring-contract.md`, sections 3 and 5.
