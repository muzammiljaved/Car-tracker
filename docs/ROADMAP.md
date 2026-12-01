# Roadmap

## Build order

| Step | Section                                                                               | Status                           |
| ---- | ------------------------------------------------------------------------------------- | -------------------------------- |
| 1    | Project setup, app shell, phone layout                                                | ✅ Done                          |
| 2    | Car config files, data schemas, due/overdue calculator + tests                        | ✅ Done                          |
| 3    | Storage layer (repository pattern over localStorage)                                  | ✅ Done                          |
| 4    | Maintenance page: service log, due list, editable intervals, invoice review form (UI) | ✅ Done                          |
| 5    | Home page: 3D car, mileage input, due-soon / overdue panels                           | ✅ Done                          |
| 6    | Wishlist: grouped items, bought checkbox, running totals                              | ✅ Done                          |
| 7    | AI: serverless function, mod advisor chat, **invoice photo reading**                  | ✅ Built (real-key test pending) |
| 8    | Finances: expense log, week/month/year totals, charts                                 | Next                             |
| 9    | **Better 3D car**: smoother body, real proportions, studio lighting (below)           | Planned                          |
| 10   | **Interactive 3D garage**: open parts, camera buttons, mod hotspots (below)           | Planned                          |
| 11   | README with screenshots, deploy to Vercel                                             |                                  |
| 12   | **360° photo spin** of the real car, once the photos are taken (below)                | Waiting on photos                |

Steps 9–10 start only once steps 3–8 work. They change how the car looks and
feels but add no new kind of data, so the core features shouldn't wait on them.
Step 9 comes before step 10 so the hinge lines and hotspot positions are placed
once, on the final shape. Step 12 depends on photos of the real car, so it is
not on the critical path. The README is written first and updated when it lands.

## Invoice photo reading ("Add from photo")

Upload a photo of a service invoice. AI reads it and **fills in the "Log a visit" form for
review**. Nothing is saved until you check it and press Save.

### What gets pulled out

- Date and mileage
- Services performed, each matched to a service type (oil change, tire rotation, ...) with its cost
- Total cost
- **Recommended but not performed** items (e.g. "engine air filter recommended"), saved as open
  recommendations you can later mark done or dismiss

### Safety checks before saving

Shown as warnings in the form. They work the same for typed and AI-filled entries.

- Mileage **lower than an earlier record** (e.g. the Nov 4 invoice that printed 20,029 mi)
- Mileage **identical to an earlier visit** (an invoice reusing an old odometer reading)
- Date in the future
- A service of the same type already logged on the same date (possible duplicate)

### Privacy

- The photo is sent once to the serverless function, read, and **never stored**: not in
  localStorage, not on the server, not in the repo.
- The form has fields for service data only. There is nowhere to put a name, address,
  phone number or VIN.
- The AI is told to ignore personal details. As a second layer, notes go through a scrubber
  that removes anything shaped like a VIN, phone number or email before the form is filled.

### Split across steps

| Step | Part                                                                                                                                                                                         |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 4    | Visit form with several service lines, recommendations and mileage/date warnings. "Add from photo" button and upload picker in place, marked "coming soon". Form accepts a pre-filled draft. |
| 7    | `/api/read-invoice` serverless function (vision model), returns a validated draft. PII scrubber. Loading and error states. Wire the button to fill the form.                                 |

## Step 9: Better 3D car

Make the built-in car look like a believable modern sedan while staying an **original
design** (no copied body lines, logos or badges).

| Area             | Plan                                                                                                                                                                                                              |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Body             | Smooth, rounded surfaces instead of one extruded outline: separate lofted pieces (lower body, shoulder line, cabin) with soft edges and normals, so light flows over curves.                                      |
| Proportions      | Match the real 2025 Elantra N Line size: about 4.68 m long, 1.83 m wide, 1.42 m tall, 2.72 m wheelbase. Stored as numbers in the model's config, so other cars can reuse the generator with their own dimensions. |
| Paint            | Physically based metallic silver: high metalness, low roughness, a clearcoat layer and a subtle flake normal map.                                                                                                 |
| Lighting         | A free **CC0 HDRI from Poly Haven** (studio type, 1k–2k `.hdr`, ~1–3 MB) stored in `public/hdri/` and lazy-loaded with the 3D chunk. No CDN at runtime. Source and license noted in `public/hdri/README.md`.      |
| Glass and trim   | Tinted, slightly reflective glass. Satin-black trim (grille, mirror caps, window surrounds, diffuser), like the N Line's black accents.                                                                           |
| Wheels and tires | Multi-spoke wheels in dark metallic, tires with sidewall rounding and a tread band, brake discs behind the spokes.                                                                                                |
| Ground           | Soft contact shadow plus a faint reflection under the car.                                                                                                                                                        |
| Page colours     | A darker, lower-saturation backdrop and vignette behind the car so silver stands out. Tune the card gradient and text contrast (WCAG AA).                                                                         |
| Performance      | Keep the 3D chunk lazy. Check the frame rate on a mid-range phone, and lower the pixel ratio on weak devices.                                                                                                     |

The hinged hood, trunk and doors and the "parts contract" stay the same, so step 10 still
works. The HDRI, paint, shadow and page colours also improve a downloaded `.glb` model.

## Step 10: Interactive 3D garage

### Features

- **Open parts:** click the hood, trunk or a door to open it, and click again to close it (animated).
- **Camera buttons:** Engine bay, Interior, Trunk, and Reset view. The camera glides to each spot.
- **Mod hotspots:** a clickable marker on the car for each mod (starlight headliner, ambient
  lighting, cold air intake, ...). Clicking one opens a card with name, photo, cost,
  install date and status.
- **Colour by status:** green = installed, amber = on the wishlist (not bought), blue = bought, not installed yet.
- **Lighting mods glow:** starlights and ambient lighting are shown as emissive light effects
  on the model, with a soft bloom.
- **Works with both car models:** the simple built-in shape now, and a detailed `.glb` later.

### How it plugs into the existing design

**1. Hotspots come from the wishlist data, not a separate list.**
Each wishlist item gets a few optional fields (added in step 6 so the data is ready early):

```jsonc
{
  "name": "Starlight headliner",
  "status": "wishlist", // "wishlist" | "bought" | "installed"
  "installedDate": null,
  "photoUrl": "…",
  "placement": "interior-roof", // named spot on the car; no placement = no hotspot
  "effect": { "type": "starlight", "color": "#9ec5ff" }, // optional glow effect
}
```

There's one source of truth: marking an item installed on the Wishlist page turns its
hotspot green on the car.

**2. The car model config describes the car's parts. Pages don't hard-code them.**
A new `models/<id>/3d.json` lists, for each car model:

- **Openable parts:** id (`hood`, `trunk`, `door-fl`, ...), the node name inside the `.glb`,
  hinge axis and opening angle.
- **Anchors:** named 3D points (`engine-bay`, `interior-roof`, `dashboard`, ...) where hotspots attach.
- **Camera presets:** position + look-at target for each camera button.

**3. Both car models follow the same "parts contract".**
The 3D view only asks: _"give me the part called `hood` and the point called `engine-bay`."_

- The **simple shape** (step 5) is built from separate named pieces from the start (body,
  hood, trunk lid, 4 doors), each with its own hinge, so opening already works.
- A **`.glb` model** answers the same question by looking up its nodes by name from `3d.json`.
  If a downloaded model is one solid mesh (no separate parts), opening is turned off for that
  part and the rest still works.

So adding a detailed model later means: drop the `.glb` in `/public/models`, fill in `3d.json`
with its node names, and set `model3d.glbUrl` on the vehicle. No component changes.

### Groundwork done in earlier steps

| Step | Groundwork                                                                                                           |
| ---- | -------------------------------------------------------------------------------------------------------------------- |
| 5 ✅ | Simple car built from named, hinged parts (hood, trunk, 4 doors) with an `open` prop; camera controls in `CarViewer` |
| 6 ✅ | Wishlist schema includes `status`, `installedDate`, `photoUrl`, `placement`, `effect`                                |

### Likely libraries

- `@react-three/drei`: `Html` (hotspot markers and cards), `CameraControls` (smooth camera moves),
  `useGLTF` (loading `.glb`)
- `@react-three/postprocessing`: bloom for the glow effects
- Opening and camera animations use the scene's frame loop (`useFrame`) with easing. No extra animation library.

### Open questions

- Photos: link to an image URL for now. Uploading your own photos needs real storage
  (comes with the database move).
- On phones, hotspot cards open as a bottom sheet instead of floating over the car.

## Step 12: 360° photo spin (real car)

A drag-to-spin view made from **36 photos** of the car, one every 10°, taken in a circle.
Until the photos are added, the Home page keeps using the 3D car.

### Taking the photos

- Same height (about headlight level) and the same distance for every shot. Use a tripod and
  chalk marks on the ground every 10°.
- Even, overcast light. No harsh reflections or shadows of the photographer.
- Shot 1 = front, then go clockwise.

### Processing (runs on your computer, never in the app)

A script, `npm run spin:process`, turns the raw photos into web-ready frames:

1. **Remove the background** (e.g. the open-source `rembg` tool), giving transparent PNGs.
2. **Blur the license plate**: mark a plate box on the frames where the plate shows, and the
   script blurs it. Frames are checked by eye before committing.
3. **Strip all metadata**: EXIF, GPS location, camera serial, date taken. Re-encoding with
   `sharp` drops it, and the script then verifies no metadata is left.
4. **Resize and compress** to WebP (e.g. 1200 px wide, ~60–90 KB each), plus small preview frames.

### Privacy rules

- Raw photos go in `photos-raw/`, which is in `.gitignore`. **Only processed frames** in
  `public/spin/` are committed.
- A check in the script (and in CI) fails if a committed image still has metadata.
- No plate, house number, street sign or people in the final frames.

### In the app

- `vehicle.json` gets `"spin": { "frames": 36, "path": "/spin/frame-{n}.webp" }`. No `spin`
  setting means the 3D car is shown.
- Viewer: drag or swipe to rotate, arrow keys for accessibility. Preload the frames with a
  progress bar, showing low-res previews first.
- With photos added, the Home page offers **Photos | 3D** tabs. The 3D car is still needed
  for the interactive garage.

## Later

- Move from localStorage to a real database (e.g. Supabase) behind the same repository interface.
- Support more cars, new or used: car picker, add-a-car flow, used-car starting history.
- Import service history from CSV.
