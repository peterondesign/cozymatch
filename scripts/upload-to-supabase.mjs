#!/usr/bin/env node

import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load .env file manually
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

// Read environment variables
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET_NAME = 'CozyMatcha';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set in .env');
  process.exit(1);
}

// Initialize Supabase client
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

// Files to upload: large images and all GLB models
const FILE_PATTERNS = [
  { pattern: /\.png$/, prefix: 'images' },
  { pattern: /\.glb$/, prefix: 'models' },
  { pattern: /\.gltf$/, prefix: 'models' },
  { pattern: /\.webp$/, prefix: 'images' },
  { pattern: /\.gif$/, prefix: 'images' },
  { pattern: /\.jpg$/, prefix: 'images' },
  { pattern: /\.jpeg$/, prefix: 'images' },
];

const EXCLUDE_DIRS = ['node_modules', 'dist', '.git', '.cursor'];

async function getFilesToUpload() {
  const files = [];
  const publicDir = path.join(__dirname, '..', 'public');

  function walkDir(dir) {
    if (EXCLUDE_DIRS.some(e => dir.includes(e))) return;

    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walkDir(fullPath);
      } else {
        const relativePath = path.relative(publicDir, fullPath);
        const stat = fs.statSync(fullPath);

        // Check if file matches patterns
        for (const { pattern, prefix } of FILE_PATTERNS) {
          if (pattern.test(entry.name)) {
            files.push({
              localPath: fullPath,
              remotePath: `${prefix}/${relativePath}`,
              size: stat.size,
            });
            break;
          }
        }
      }
    }
  }

  walkDir(publicDir);
  return files;
}

async function uploadFile(file) {
  try {
    const fileBuffer = fs.readFileSync(file.localPath);
    const contentType = getContentType(file.localPath);

    console.log(`📤 Uploading: ${file.remotePath} (${formatSize(file.size)})`);

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(file.remotePath, fileBuffer, {
        contentType,
        upsert: true,
        duplex: 'half',
      });

    if (error) {
      console.error(`❌ Failed: ${file.remotePath}`, error.message);
      return false;
    }

    console.log(`✅ Uploaded: ${file.remotePath}`);
    return true;
  } catch (err) {
    console.error(`❌ Error uploading ${file.remotePath}:`, err.message);
    return false;
  }
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.gif': 'image/gif',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
  };
  return types[ext] || 'application/octet-stream';
}

function formatSize(bytes) {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }
  return size.toFixed(2) + ' ' + units[unitIndex];
}

async function main() {
  console.log('🔍 Finding files to upload...\n');

  const files = await getFilesToUpload();
  const totalSize = files.reduce((sum, f) => sum + f.size, 0);

  console.log(`Found ${files.length} files (${formatSize(totalSize)} total)\n`);

  if (files.length === 0) {
    console.log('No files to upload.');
    process.exit(0);
  }

  // Sort by size (largest first)
  files.sort((a, b) => b.size - a.size);

  console.log('Top 10 largest files:');
  files.slice(0, 10).forEach(f => {
    console.log(`  ${formatSize(f.size).padEnd(10)} ${f.remotePath}`);
  });
  console.log();

  let uploadedCount = 0;
  let failedCount = 0;

  for (const file of files) {
    const success = await uploadFile(file);
    if (success) uploadedCount++;
    else failedCount++;
  }

  console.log(`\n📊 Summary: ${uploadedCount} uploaded, ${failedCount} failed out of ${files.length}`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
