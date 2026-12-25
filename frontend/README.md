# Safw frontend

Use Node 22.13 or newer and npm. Install from the lockfile with `npm ci`.

Run `npm start` to serve the app at http://127.0.0.1:3000 with Vite.
Local development uses the API at http://127.0.0.1:8001 by default.

Set `REACT_APP_BACKEND_URL` to the deployed API origin in production.
For Supabase authentication, set `REACT_APP_SUPABASE_URL` and only the
public `REACT_APP_SUPABASE_ANON_KEY`. Never set a service role key in the
frontend. Set `REACT_APP_QIRAAT_ENABLED=true` only with provider approval.

Run `npm run lint`, `npm test`, `npm audit` and `npm run build` before release.
The production build in `build/` is checked for initial JavaScript size and
server credentials. Use `npm run preview` to inspect it locally.
