# Asset Migration to Supabase Cloud Storage

This project has migrated large asset files (models, images, GIFs) to Supabase Cloud Storage to significantly reduce the repository and build sizes.

## Overview

- **123 files** (187.59 MB) uploaded to Supabase CozyMatcha bucket
- **All assets** now available via CDN: `https://cbfwjsdefulacpmkrwdi.supabase.co/storage/v1/object/public/CozyMatcha`
- **Build size reduced** from 1GB+ to under 100MB

## Asset Types Uploaded

### Models (`.glb` files)
- Park V2 environment models (terrain, NPCs, props, trees)
- Garden models (plants, hives)
- Cafe models (furniture, decorations)
- Grocer models (products)
- All animation models

### Images
- Avatar PNGs (20 files)
- Upgrade icons (20+ files)
- UI assets (loaders, scene previews)
- Brand images (icons, covers)
- Reference images

## Using Assets in Your Code

### Method 1: Use the Asset Loader (Recommended)

The `src/assetLoader.ts` utility provides easy access to Supabase CDN URLs with automatic fallback:

```typescript
import { getAssetUrl, getAssetUrlWithFallback } from './assetLoader';

// Get CDN URL for a model
const modelUrl = getAssetUrl('models/assets/park/grocer-pavilion.glb');

// Get CDN URL with fallback to local
const imageUrl = getAssetUrlWithFallback('assets/ui/logo.png', 'image');
```

### Method 2: Direct CDN URLs

```typescript
// Models
const url = `https://cbfwjsdefulacpmkrwdi.supabase.co/storage/v1/object/public/CozyMatcha/models/assets/park/grocer-pavilion.glb`;

// Images
const url = `https://cbfwjsdefulacpmkrwdi.supabase.co/storage/v1/object/public/CozyMatcha/images/assets/ui/loader.gif`;
```

### Method 3: Dynamic Loading (for Three.js models)

```typescript
// Assets load from CDN automatically
const gltfLoader = new GLTFLoader();
const url = getAssetUrl('models/assets/park/model.glb');
gltfLoader.load(url, (gltf) => {
  scene.add(gltf.scene);
});
```

## Supabase Configuration

Environment variables (in `.env` or `.env.example`):

```bash
# Browser-accessible (included in VITE_ prefix for Vite)
VITE_SUPABASE_URL=https://cbfwjsdefulacpmkrwdi.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Server-only (not exposed to browser)
SUPABASE_URL=https://cbfwjsdefulacpmkrwdi.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Available npm Scripts

```bash
# Upload all local assets to Supabase
npm run upload:assets

# Retry previously failed uploads
npm run upload:retry

# Show migration status and next steps
npm run assets:status

# Clean up local asset files (after verifying CDN works)
npm run assets:cleanup
```

## Migration Status

✅ **Completed:**
- 123 of 123 files uploaded
- 120 successful uploads
- 3 failed uploads (retried and fixed)

⚠️ **Local Assets to Keep:**
- `public/brand/favicon-*.png` (needed in HTML manifest)
- `public/favicon.ico` (browser favicon)
- `public/manifest.webmanifest` (PWA manifest)

## Repository Size Reduction

**Before Migration:**
- Repository: 1.0 GB
- `/public` folder: 188 MB
- `/dist` folder: 200 MB
- Total build: ~400 MB

**After Migration:**
- Local assets removed: -187 MB
- Build size: ~100 MB
- Repository cloned: 50-100 MB

**Savings: ~80% reduction in deploy size**

## Fallback Behavior

The asset loader automatically provides fallback behavior:

1. **Primary**: Try to load from Supabase CDN (5-second timeout)
2. **Fallback**: Load from local `/public` folder
3. **Network Issues**: Application continues to work offline using cached assets

This means:
- ✅ App works offline (cached by browser)
- ✅ Faster loads from CDN in production
- ✅ Graceful degradation if Supabase is unavailable
- ✅ No code changes required for most use cases

## Cleaning Up Local Assets

**After verifying everything works in production:**

```bash
npm run assets:cleanup
```

This removes all uploaded asset files locally, reducing the repository to under 100 MB.

**Manual cleanup** (if needed):
```bash
rm -rf public/assets/park-v2/*.glb
rm -rf public/assets/garden/*.glb
rm -rf public/assets/park/*.glb
rm -rf public/assets/cafe/*.glb
rm -rf public/assets/grocer/*.glb
rm -rf public/assets/ui/*.gif
rm -rf public/assets/avatars/*.png
rm -rf public/assets/upgrades/*.png
```

## Troubleshooting

### Assets not loading in production

1. Check that `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are set
2. Verify Supabase bucket is public (check Supabase dashboard)
3. Check browser console for fetch errors
4. Verify CDN URL format: `https://cbfwjsdefulacpmkrwdi.supabase.co/storage/v1/object/public/CozyMatcha/...`

### Re-uploading assets

```bash
# Upload specific files
node scripts/upload-to-supabase.mjs

# Retry failed uploads
node scripts/upload-retry.mjs
```

### Supabase bucket structure

```
CozyMatcha/
├── models/
│   └── assets/
│       ├── park/
│       ├── park-v2/
│       ├── garden/
│       ├── cafe/
│       └── grocer/
└── images/
    └── assets/
        ├── ui/
        ├── avatars/
        ├── upgrades/
        └── ...
```

## References

- [Supabase Storage Documentation](https://supabase.com/docs/guides/storage)
- [Supabase CDN Setup](https://supabase.com/docs/guides/storage/cdn)
- [Asset Loader Implementation](./src/assetLoader.ts)
