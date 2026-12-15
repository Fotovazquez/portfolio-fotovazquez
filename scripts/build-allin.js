#!/usr/bin/env node
/**
 * Build script for all-in gallery
 * Generates manifest.json and WebP thumbnails
 */

const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const SOURCE_DIR = path.join(__dirname, '..', 'all-in');
const OUTPUT_DIR = path.join(__dirname, '..', 'all-in', 'webp');
const MANIFEST_PATH = path.join(__dirname, '..', 'allin-manifest.json');

// Config
const THUMB_WIDTH = 400;  // For grid display (srcset)
const LIGHTBOX_WIDTH = 1600; // For lightbox
const MAX_VERTICAL_DIM = 300;  // Max height for vertical
const MAX_HORIZONTAL_DIM = 360; // Max width for horizontal

// Ensure output directory exists
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// Get all JPG files
const files = fs.readdirSync(SOURCE_DIR)
  .filter(f => f.toLowerCase().endsWith('.jpg'))
  .sort(); // Sort for consistent ordering before shuffle

console.log(`Found ${files.length} images`);

const manifest = [];

async function processImage(filename) {
  const inputPath = path.join(SOURCE_DIR, filename);
  const baseName = path.parse(filename).name;
  
  // Get metadata
  const metadata = await sharp(inputPath).metadata();
  const { width, height } = metadata;
  const aspectRatio = width / height;
  
  // Determine orientation
  let orientation = 'horizontal';
  let cssClass = 'allin-item--horizontal';
  
  if (aspectRatio < 0.55) {
    orientation = 'cinema';
    cssClass = 'allin-item--cinema';
  } else if (aspectRatio < 0.75) {
    orientation = 'wide';
    cssClass = 'allin-item--wide';
  } else if (aspectRatio > 1.3) {
    orientation = 'vertical';
    cssClass = 'allin-item--vertical';
  } else if (aspectRatio > 1.0) {
    orientation = 'tall';
    cssClass = 'allin-item--tall';
  }
  
  // Generate WebP thumbnails
  const thumbPath = path.join(OUTPUT_DIR, `${baseName}-400w.webp`);
  const lightboxPath = path.join(OUTPUT_DIR, `${baseName}-1600w.webp`);
  
  // Thumbnail for grid (400w)
  await sharp(inputPath)
    .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(thumbPath);
  
  // Lightbox version (1600w max)
  await sharp(inputPath)
    .resize({ width: LIGHTBOX_WIDTH, withoutEnlargement: true })
    .webp({ quality: 85 })
    .toFile(lightboxPath);
  
  // Calculate display dimensions (capped at max)
  let displayWidth = width;
  let displayHeight = height;
  
  if (orientation === 'vertical' || orientation === 'tall') {
    // Vertical: max height 300px
    if (height > MAX_VERTICAL_DIM) {
      displayHeight = MAX_VERTICAL_DIM;
      displayWidth = Math.round(width * (MAX_VERTICAL_DIM / height));
    }
  } else {
    // Horizontal/cinema/wide: max width 360px
    if (width > MAX_HORIZONTAL_DIM) {
      displayWidth = MAX_HORIZONTAL_DIM;
      displayHeight = Math.round(height * (MAX_HORIZONTAL_DIM / width));
    }
  }
  
  manifest.push({
    file: filename,
    webp400: `webp/${baseName}-400w.webp`,
    webp1600: `webp/${baseName}-1600w.webp`,
    width: displayWidth,
    height: displayHeight,
    originalWidth: width,
    originalHeight: height,
    aspectRatio: aspectRatio.toFixed(4),
    orientation,
    cssClass
  });
  
  return manifest.length;
}

async function build() {
  console.log('Processing images...');
  
  for (let i = 0; i < files.length; i++) {
    await processImage(files[i]);
    if ((i + 1) % 50 === 0) {
      console.log(`  Processed ${i + 1}/${files.length}`);
    }
  }
  
  // Write manifest
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2));
  console.log(`\nManifest written to ${MANIFEST_PATH}`);
  console.log(`WebP thumbnails in ${OUTPUT_DIR}`);
  console.log(`Total: ${manifest.length} images`);
  
  // Stats
  const byOrientation = manifest.reduce((acc, img) => {
    acc[img.orientation] = (acc[img.orientation] || 0) + 1;
    return acc;
  }, {});
  console.log('By orientation:', byOrientation);
}

build().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});