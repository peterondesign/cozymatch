/**
 * Asset loader that fetches models and images from Supabase storage.
 * This reduces build size by loading assets on-demand from cloud storage.
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://cbfwjsdefulacpmkrwdi.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;
const BUCKET_NAME = 'CozyMatcha';

let supabase: ReturnType<typeof createClient> | null = null;

function initSupabase() {
  if (!supabase && SUPABASE_ANON_KEY) {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return supabase;
}

/**
 * Get the CDN URL for an asset in Supabase storage
 */
export function getAssetUrl(path: string): string {
  // Path format: "models/assets/park/file.glb" or "images/assets/ui/image.png"
  return `${SUPABASE_URL}/storage/v1/object/public/${BUCKET_NAME}/${path}`;
}

/**
 * Load a model file from Supabase or fallback to local
 */
export async function loadModel(
  relativePath: string,
  fallbackPath?: string
): Promise<string> {
  const path = `models/${relativePath}`;
  const url = getAssetUrl(path);
  
  try {
    // Try to fetch from Supabase CDN
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      return url;
    }
  } catch (err) {
    // Fall back to local path if fetch fails
    console.warn(`Failed to load from Supabase: ${path}`, err);
  }
  
  // Return fallback or local path
  return fallbackPath || `/${relativePath}`;
}

/**
 * Load an image file from Supabase or fallback to local
 */
export async function loadImage(
  relativePath: string,
  fallbackPath?: string
): Promise<string> {
  const path = `images/${relativePath}`;
  const url = getAssetUrl(path);
  
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      return url;
    }
  } catch (err) {
    console.warn(`Failed to load from Supabase: ${path}`, err);
  }
  
  return fallbackPath || `/${relativePath}`;
}

/**
 * Directly get a Supabase CDN URL with fallback
 */
export function getAssetUrlWithFallback(
  assetPath: string,
  type: 'model' | 'image' = 'model'
): string {
  const prefix = type === 'model' ? 'models' : 'images';
  return getAssetUrl(`${prefix}/${assetPath}`);
}

/**
 * Pre-warm Supabase connection (optional)
 */
export function initAssetLoader() {
  initSupabase();
}
