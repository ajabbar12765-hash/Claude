# New Year wishes for Amaar

Guests send a wish and watch it launch as their own firework over a 3D Karachi. At midnight
(1 January 2027, Karachi time) every wish flies again in one show.

- `/` is the public page. `/inbox` is the private inbox, opened with `INBOX_PASSCODE`.
- Names, messages, photos and predictions are only ever returned by `/api/inbox`.
  Predictions stay sealed there until 1 July 2027.
- A reply written in the inbox is shown to the guest on their next visit from the same browser,
  using a random token saved when they sent the wish.
- Wishes are stored in one private Vercel Blob file, and photos as separate private files.

## Code

- `public/city.js` is the 3D city. `public/sky.js` is the flat skyline used when WebGL is missing.
- `public/genes.js` turns a name and message into a firework. `public/shapes.js` lays out its sparks.
  Only ever add to the end of the shape, colour and sound lists, or saved fireworks will change.
- `public/sound.js` makes every sound in code. Guests pick boom, crackle, whistle or soft.
- `public/goal.js` is the number of wishes hoped for. Guests only ever see how many are in.
- `public/templates.js` holds the ready-made wishes.
- `public/vendor/three.js` is three.js 0.188 with only the parts `city.js` imports, plus `Reflector`
  and `mergeGeometries`, bundled with `esbuild --bundle --format=esm --minify`.

## Run it

`npm i && npm run dev`, then open http://localhost:4321. The local passcode is `dev`.
Set `MIDNIGHT_OVERRIDE` or `PREDICTIONS_OVERRIDE` to an ISO time to test those switches.
