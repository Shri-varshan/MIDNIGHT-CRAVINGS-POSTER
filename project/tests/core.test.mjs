import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import bcrypt from 'bcryptjs';
import {
  sniffImageBuffer,
  checkRateLimit,
  computeScheduledPurgeAt,
  signMediaPath,
  verifyMediaSignature,
  registerSchema,
  createPosterSchema,
} from '../lib/security.ts';
import { buildZipArchive } from '../lib/zip.ts';
import { STARTER_TEMPLATES, TEMPLATE_CATEGORIES } from '../lib/templates-seed.ts';
import { MENU_CATALOG, MENU_CATEGORIES } from '../lib/menu-catalog.ts';

test('sniffImageBuffer validates real PNG header and rejects disguised script payload', () => {
  // Minimal 24-byte PNG header with 1080x1350 dimensions in IHDR
  const png = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.writeUInt32BE(13, 8);
  png.write('IHDR', 12, 'ascii');
  png.writeUInt32BE(1080, 16);
  png.writeUInt32BE(1350, 20);

  const ok = sniffImageBuffer(png);
  assert.equal(ok.valid, true);
  assert.equal(ok.mimeType, 'image/png');
  assert.equal(ok.width, 1080);
  assert.equal(ok.height, 1350);

  const malicious = Buffer.from('<script>alert(1)</script>');
  const bad = sniffImageBuffer(malicious);
  assert.equal(bad.valid, false);
});

test('signed media URLs validate genuine signatures and reject tampered paths', () => {
  const { exp, sig } = signMediaPath('originals/poster1.png', 600);
  assert.equal(verifyMediaSignature('originals/poster1.png', String(exp), sig), true);
  assert.equal(verifyMediaSignature('originals/other.png', String(exp), sig), false);
  assert.equal(verifyMediaSignature('originals/poster1.png', String(exp - 999999), sig), false);
});

test('rate limiter enforces maximum hits within window', () => {
  const key = `test_${crypto.randomUUID()}`;
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 10_000).allowed, true);
  const blocked = checkRateLimit(key, 2, 10_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds >= 1);
});

test('computeScheduledPurgeAt adds exactly 30 days', () => {
  const base = new Date('2026-11-01T00:00:00.000Z');
  const purge = computeScheduledPurgeAt(base);
  const diffDays = (purge.getTime() - base.getTime()) / (1000 * 60 * 60 * 24);
  assert.equal(diffDays, 30);
});

test('password hashing and verification work with bcrypt', async () => {
  const hash = await bcrypt.hash('MidnightSecret#1', 10);
  assert.notEqual(hash, 'MidnightSecret#1');
  assert.equal(await bcrypt.compare('MidnightSecret#1', hash), true);
  assert.equal(await bcrypt.compare('WrongPass', hash), false);
});

test('Zod schemas enforce registration password length and poster dimensions', () => {
  const shortPw = registerSchema.safeParse({ phone: '+91 9876543210', name: 'Sam', password: '123' });
  assert.equal(shortPw.success, false);

  const validPoster = createPosterSchema.safeParse({ title: 'Combo', width: 1080, height: 1350 });
  assert.equal(validPoster.success, true);

  const badDims = createPosterSchema.safeParse({ title: 'Tiny', width: 10, height: 10 });
  assert.equal(badDims.success, false);
});

test('buildZipArchive produces valid PKZIP headers and deflate entries', () => {
  const payload = Buffer.from('Midnight Cravings PNG Mock Bytes');
  const zip = buildZipArchive([{ name: 'poster-1.png', data: payload }]);
  // PK local header signature 0x04034b50
  assert.equal(zip.readUInt32LE(0), 0x04034b50);
  // EOCD signature near end
  assert.equal(zip.readUInt32LE(zip.length - 22), 0x06054b50);
  // Extract compressed slice and verify round-trip inflate
  const nameLen = zip.readUInt16LE(26);
  const compLen = zip.readUInt32LE(18);
  const compStart = 30 + nameLen;
  const inflated = zlib.inflateRawSync(zip.subarray(compStart, compStart + compLen));
  assert.deepEqual(inflated, payload);
});

test('starter template library covers all 10 categories with structured elements', () => {
  assert.ok(STARTER_TEMPLATES.length >= TEMPLATE_CATEGORIES.length);
  const covered = new Set(STARTER_TEMPLATES.map((t) => t.category));
  for (const cat of TEMPLATE_CATEGORIES) {
    assert.ok(covered.has(cat), `Missing template category: ${cat}`);
  }
  for (const tpl of STARTER_TEMPLATES) {
    assert.ok(tpl.width >= 1080);
    assert.ok(tpl.layout.elements.length >= 4, `Expected editable foreground elements on ${tpl.name}`);
    const unlockedCount = tpl.layout.elements.filter((el) => !el.locked).length;
    assert.ok(unlockedCount >= 3, `Expected at least 3 unlocked editable elements on ${tpl.name}`);
  }
});

test('full restaurant menu catalog covers all 17 categories and valid prices/images', () => {
  assert.equal(MENU_CATEGORIES.length, 17);
  assert.equal(MENU_CATALOG.length, 189);
  const coveredCats = new Set(MENU_CATALOG.map((d) => d.category));
  for (const cat of MENU_CATEGORIES) {
    assert.ok(coveredCats.has(cat), `Missing menu category: ${cat}`);
  }
  const ids = new Set();
  for (const dish of MENU_CATALOG) {
    assert.ok(dish.id && !ids.has(dish.id), `Duplicate or empty id: ${dish.id}`);
    ids.add(dish.id);
    assert.ok(dish.name.trim().length > 0);
    assert.ok(dish.price.startsWith('₹'), `Expected rupee price for ${dish.name}: ${dish.price}`);
    assert.ok(dish.imageUrl.startsWith('/assets/food/'), `Invalid imageUrl: ${dish.imageUrl}`);
  }
});
