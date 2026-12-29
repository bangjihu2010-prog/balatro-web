#!/usr/bin/env node
/**
 * Mirrors src/core/ into functions/core/ so Cloud Functions and browser share 100% identical logic.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(root, 'src', 'core');
const destDir = path.join(root, 'functions', 'core');

fs.rmSync(destDir, { recursive: true, force: true });
fs.cpSync(srcDir, destDir, { recursive: true });
console.log(`Synced ${srcDir} -> ${destDir}`);
