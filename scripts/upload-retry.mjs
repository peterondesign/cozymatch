#!/usr/bin/env node

/**
 * Retry upload of failed files
 */

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env
const envPath = path.join(__dirname, '..', '.env');
const envContent = fs.readFileSync(envPath, 'utf-8');
const envVars = {};
envContent.split('\n').forEach(line => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...valueParts] = trimmed.split('=');
    const value = valueParts.join('=').replace(/^["']|["']$/g, '');
    envVars[key.trim()] = value;
  }
});

Object.assign(process.env, envVars);

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Missing Supabase credentials in .env');
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Files that failed in previous upload
const FAILED_FILES = [
  'public/assets/garden/fal-matcha-plant.glb',
  'public/assets/park/cherry-tree.glb',
  'public/assets/park-v2/fal-tree-1.glb',
];

async function retryUpload(localPath) {
  const relativePath = localPath.replace('public/', '');
  const remotePath = `models/${relativePath}`;
  
  if (!fs.existsSync(localPath)) {
    console.log(`⏭️  Skipped (not found): ${remotePath}`);
    return false;
  }

  try {
    const fileBuffer = fs.readFileSync(localPath);
    console.log(`📤 Uploading: ${remotePath}`);

    const { error } = await supabase.storage
      .from('CozyMatcha')
      .upload(remotePath, fileBuffer, {
        contentType: 'model/gltf-binary',
        upsert: true,
      });

    if (error) {
      console.error(`❌ Failed: ${remotePath}`, error.message);
      return false;
    }

    console.log(`✅ Uploaded: ${remotePath}`);
    return true;
  } catch (err) {
    console.error(`❌ Error: ${remotePath}`, err.message);
    return false;
  }
}

async function main() {
  console.log('🔄 Retrying failed uploads...\n');

  let success = 0;
  let failed = 0;

  for (const file of FAILED_FILES) {
    const result = await retryUpload(file);
    if (result) success++;
    else failed++;
  }

  console.log(`\n📊 Retry complete: ${success} uploaded, ${failed} failed`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
