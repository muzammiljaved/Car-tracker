# Roadmap

## Build order

| Step | Section                                                                               | Status  |
| ---- | ------------------------------------------------------------------------------------- | ------- |
| 1    | Project setup, app shell, phone layout                                                | ✅ Done |
| 2    | Car config files, data schemas, due/overdue calculator + tests                        | ✅ Done |
| 3    | Storage layer (repository pattern over localStorage)                                  | ✅ Done |
| 4    | Maintenance page: service log, due list, editable intervals, invoice review form (UI) | ✅ Done |
| 5    | Home page: 3D car, mileage input, due-soon / overdue panels                           | ✅ Done |
| 6    | Wishlist: grouped items, bought checkbox, running totals                              | Next    |
| 7    | AI: serverless function, mod advisor chat, **invoice photo reading**                  |         |
| 8    | Finances: expense log, week/month/year totals, charts                                 |         |
| 9    | **Interactive 3D garage** (below)                                                     | Planned |
| 10   | README with screenshots, deploy to Vercel                                             |         |

Step 9 starts only once steps 3–8 work. It changes how the car looks and
feels but adds no new kind of data, so the core features shouldn't wait on it.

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

## Step 9: Interactive 3D garage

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
| 6    | Wishlist schema includes `status`, `installedDate`, `photoUrl`, `placement`, `effect`                                |

### Likely libraries

- `@react-three/drei`: `Html` (hotspot markers and cards), `CameraControls` (smooth camera moves),
  `useGLTF` (loading `.glb`)
- `@react-three/postprocessing`: bloom for the glow effects
- Opening and camera animations use the scene's frame loop (`useFrame`) with easing. No extra animation library.

### Open questions

- Photos: link to an image URL for now. Uploading your own photos needs real storage
  (comes with the database move).
- On phones, hotspot cards open as a bottom sheet instead of floating over the car.

## Later

- Move from localStorage to a real database (e.g. Supabase) behind the same repository interface.
- Support more cars, new or used: car picker, add-a-car flow, used-car starting history.
- Import service history from CSV.
