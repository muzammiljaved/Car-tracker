# Roadmap

## Build order

| Step | Section                                                        | Status  |
| ---- | -------------------------------------------------------------- | ------- |
| 1    | Project setup, app shell, phone layout                         | ✅ Done |
| 2    | Car config files, data schemas, due/overdue calculator + tests | ✅ Done |
| 3    | Storage layer (repository pattern over localStorage)           | Next    |
| 4    | Maintenance page: service log, due list, editable intervals    |         |
| 5    | Home page: 3D car, mileage input, due-soon / overdue panels    |         |
| 6    | Wishlist: grouped items, bought checkbox, running totals       |         |
| 7    | AI helper: serverless function + chat (estimates only)         |         |
| 8    | Finances: expense log, week/month/year totals, charts          |         |
| 9    | **Interactive 3D garage** (below)                              | Planned |
| 10   | README with screenshots, deploy to Vercel                      |         |

Step 9 starts only once steps 3–8 work. It changes how the car looks and
feels but adds no new kind of data, so the core features shouldn't wait on it.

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

| Step | Groundwork                                                                            |
| ---- | ------------------------------------------------------------------------------------- |
| 5    | Simple car built from named, hinged parts; camera controls in one component           |
| 6    | Wishlist schema includes `status`, `installedDate`, `photoUrl`, `placement`, `effect` |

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
