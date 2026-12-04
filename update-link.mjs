#!/usr/bin/env node
/**
 * อัปเดตลิงก์ใน config.json (เช่นเมื่อ Cloudflare Quick Tunnel ได้ URL ใหม่)
 *
 *   node update-link.mjs <URL_ใหม่>          อัปเดต config.json อย่างเดียว
 *   node update-link.mjs <URL_ใหม่> --push   อัปเดต แล้ว git add / commit / push (ต้องมี git remote)
 *
 * URL ต้องเป็น https:// และจะตัด path / "/" ท้ายออก เหลือแค่ origin
 * updatedAt ใช้เวลาท้องถิ่นของเครื่อง รูปแบบ "YYYY-MM-DD HH:mm"
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONFIG = join(ROOT, 'config.json');

const args = process.argv.slice(2);
const push = args.includes('--push');
const input = args.find(a => !a.startsWith('--'));

function fail(msg) {
  console.error(`ผิดพลาด: ${msg}`);
  process.exit(1);
}

if (!input) {
  fail('ต้องระบุ URL ใหม่\n  ตัวอย่าง: node update-link.mjs https://xxxx.trycloudflare.com [--push]');
}

let url;
try {
  url = new URL(input.trim());
} catch {
  fail(`URL ไม่ถูกต้อง: ${input}`);
}
if (url.protocol !== 'https:') fail('URL ต้องขึ้นต้นด้วย https://');
const origin = url.origin;

const pad = n => String(n).padStart(2, '0');
const now = new Date();
const updatedAt = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

let previous = null;
if (existsSync(CONFIG)) {
  try {
    previous = JSON.parse(readFileSync(CONFIG, 'utf8')).url ?? null;
  } catch {
    console.warn('คำเตือน: config.json เดิมอ่านไม่ได้ จะเขียนทับใหม่');
  }
}

writeFileSync(CONFIG, JSON.stringify({ url: origin, updatedAt }, null, 2) + '\n', 'utf8');
console.log('อัปเดต config.json แล้ว');
console.log(`  url        ${origin}${previous && previous !== origin ? `   (เดิม ${previous})` : ''}`);
console.log(`  updatedAt  ${updatedAt}`);

if (!push) {
  console.log('\nยังไม่ได้ push ขึ้น GitHub (เพิ่ม --push เพื่อ commit และ push อัตโนมัติ)');
  process.exit(0);
}

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

try {
  git('rev-parse', '--is-inside-work-tree');
} catch {
  fail('โฟลเดอร์นี้ยังไม่เป็น git repository (ดูขั้นตอนใน README.md) config.json อัปเดตแล้วแต่ยังไม่ได้ push');
}

const remotes = git('remote');
if (!remotes) {
  fail('ยังไม่ได้ตั้ง git remote (git remote add origin <URL ของ repo>) config.json อัปเดตแล้วแต่ยังไม่ได้ push');
}

try {
  git('add', 'config.json');
  if (!git('diff', '--cached', '--name-only')) {
    console.log('\nconfig.json ไม่มีการเปลี่ยนแปลง ไม่ต้อง commit');
    process.exit(0);
  }
  git('commit', '-m', `Update link: ${origin} (${updatedAt})`);
  console.log('\ncommit แล้ว กำลัง push ...');
  execFileSync('git', ['push'], { cwd: ROOT, stdio: 'inherit' });
  console.log('push สำเร็จ หน้าเว็บจะอัปเดตภายในไม่กี่นาที (ตามรอบ deploy ของ GitHub Pages / Cloudflare Pages)');
} catch (e) {
  fail(`git ทำงานไม่สำเร็จ: ${(e.stderr || e.message || '').toString().trim()}`);
}
