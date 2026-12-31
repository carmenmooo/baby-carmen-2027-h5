#!/usr/bin/env node
/**
 * Clean all demo seeds and local test wishes before public launch.
 * Automatically snapshots current data to data/backups/pre-launch-<timestamp>.json first!
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5';
const DATA_DIR = path.join(ROOT, 'data');
const WISHES_FILE = path.join(DATA_DIR, 'wishes.json');
const BACKUP_DIR = path.join(DATA_DIR, 'backups');
const AUDIO_DIR = path.join(DATA_DIR, 'audio', 'carmen');

fs.mkdirSync(BACKUP_DIR, { recursive: true });
if (fs.existsSync(WISHES_FILE)) {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(WISHES_FILE, path.join(BACKUP_DIR, `pre-launch-${ts}.json`));
}
fs.writeFileSync(WISHES_FILE, '[]\n', 'utf8');
fs.writeFileSync(path.join(BACKUP_DIR, 'carmen-latest.json'), '[]\n', 'utf8');
if (fs.existsSync(AUDIO_DIR)) {
  for (const f of fs.readdirSync(AUDIO_DIR)) {
    try { fs.unlinkSync(path.join(AUDIO_DIR, f)); } catch {}
  }
}
console.log('Clean launch state ready: 0 wishes in data/wishes.json (pre-launch snapshot backed up).');
