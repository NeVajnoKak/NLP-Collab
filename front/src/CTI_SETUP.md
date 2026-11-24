# CTI frontend update
Replace the existing `src/` directory (keep the existing Next.js project root, package.json, lockfile and other configuration). The old `/public/globe` files are no longer needed. No external geometry CDN is required.

Install map dependencies at the project root:

```bash
pnpm add d3-geo react-icons
pnpm add -D @types/d3-geo @types/geojson
```

Set `.env.local` at the project root:

```dotenv
NEXT_PUBLIC_CTI_API_URL=http://localhost:8000
```

`pnpm dev` → http://localhost:3000/admin or `/intelligence`.
The two routes share a single console with globe and flat map modes, source selection, country/category/date filters, charts, incident detail, evidence graph, news, source management and measured model evaluation.

Geography: Natural Earth low-resolution 1:110m public-domain dataset (bundled). Country polygons are approximate, disputed boundaries are not political statements, small countries may lack a visible polygon; source counts are retained. The globe is a draggable orthographic SVG projection, not a WebGL mesh. Heat colors represent log-scaled record counts, not attack severity. No country centroid is represented as an actual incident location.

No package.json or lockfile was supplied, so dependencies must be installed in the existing project. See `back/README.md` for backend instructions. The dashboard will remain empty until the relevant data are imported; errors are visible instead of simulated results.

## Visual refresh
The landing page is preserved. Admin and intelligence now share its navy/cyan design system, logo, type, chart and map palette. No API routes or dependencies changed. Replace only `src/`; the previous `back/` and `.env.local` remain unchanged.

## ThreatBrief production

At the Next.js project root (not inside src), use `.env.local.example` as `.env.local` for development and the value from `.env.production.example` for Vercel Production. Frontend custom domain: `threatbrief.mercy.science`. Backend: `api.threatbrief.mercy.science`. The sole frontend variable is `NEXT_PUBLIC_CTI_API_URL`; production builds require it. Vercel must rebuild after a variable change. Backend CORS must contain the exact frontend origin. Keep secrets out of NEXT_PUBLIC variables. Production sync controls follow the backend's `syncEnabled` response. The existing package.json and lockfile are required; they were not in the supplied src archive.
