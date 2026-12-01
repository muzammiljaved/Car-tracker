# 3D car models

Put a downloaded `.glb` file here to replace the built-in car shape.

## Steps

1. Download a `.glb` model of your car. Check its **license**: this repo is public, so the
   license must allow you to share the file. If it doesn't, keep the file out of git (see below).
2. Save it here, e.g. `public/models/elantra.glb`.
3. In `src/data/vehicles/<your-car>/vehicle.json`, set:

   ```json
   "model3d": { "glbUrl": "/models/elantra.glb" }
   ```

4. If the car faces the wrong way, add `"rotationYDeg": 90` (or 180 / -90).

The viewer scales the model to a real car's length and puts it on the ground automatically.
If the file can't be loaded, the built-in shape is shown instead.

## Opening parts (planned, step 10)

To open the hood, trunk and doors, the model needs them as **separate named parts** (nodes).
Their names will be mapped in a per-model `3d.json`. A model that is one solid piece still
works, just without opening parts.

## Keeping a model out of git

If the license doesn't allow sharing, add its file name to `.gitignore`, e.g.
`public/models/elantra.glb`. The app still works for you locally. Other people
see the built-in car.
