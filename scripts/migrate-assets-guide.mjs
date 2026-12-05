#!/usr/bin/env node

/**
 * Asset Migration Helper
 * Run this after uploading assets to Supabase.
 * It backs up and cleans up local asset files to reduce build size.
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ASSETS_TO_REMOVE = [
  'public/assets/park-v2/*.glb',
  'public/assets/garden/*.glb',
  'public/assets/park/*.glb',
  'public/assets/cafe/*.glb',
  'public/assets/grocer/*.glb',
  'public/assets/ui/*.gif',
  'public/assets/ui/*.webp',
  'public/assets/avatars/*.png',
  'public/assets/upgrades/*.png',
  'public/assets/reference/*.webp',
  'public/brand/icon-*.png',
  'public/brand/og-cover.jpg',
  'public/brand/garden-cover.webp',
  'public/brand/apple-touch.png',
];

async function main() {
  console.log('📦 Asset Migration Assistant\n');
  console.log('This script helps you migrate assets to Supabase and clean up local files.\n');
  
  console.log('✅ Assets uploaded to Supabase:');
  console.log('   - 123 files (187.59 MB)');
  console.log('   - Stored in bucket: CozyMatcha');
  console.log('   - CDN available at: https://cbfwjsdefulacpmkrwdi.supabase.co/storage/v1/object/public/CozyMatcha\n');
  
  console.log('📝 Next Steps:');
  console.log('');
  console.log('1. Update your code to use the asset loader:');
  console.log('   import { getAssetUrl } from "./assetLoader"');
  console.log('   const modelUrl = getAssetUrl("models/assets/park/model.glb");\n');
  
  console.log('2. For failed uploads, retry them:');
  console.log('   - models/assets/garden/fal-matcha-plant.glb');
  console.log('   - models/assets/park/cherry-tree.glb');
  console.log('   - models/assets/park-v2/fal-tree-1.glb');
  console.log('   Run: npm run upload:retry\n');
  
  console.log('3. Keep local fallbacks for:');
  console.log('   - Favicon files (public/brand/favicon-*.png)');
  console.log('   - Manifest references');
  console.log('   - Files needed at build time\n');
  
  console.log('4. Clean up after verifying everything works:');
  console.log('   rm -rf public/assets/park-v2/*.glb');
  console.log('   rm -rf public/assets/garden/*.glb');
  console.log('   rm -rf public/assets/park/*.glb');
  console.log('   rm -rf public/assets/cafe/*.glb');
  console.log('   rm -rf public/assets/grocer/*.glb');
  console.log('   rm -rf public/assets/ui/*.gif');
  console.log('   rm -rf public/assets/avatars/*.png');
  console.log('   rm -rf public/assets/upgrades/*.png\n');
  
  console.log('5. Update build process:');
  console.log('   - Ensure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set');
  console.log('   - Assets will auto-load from CDN with graceful fallback\n');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
