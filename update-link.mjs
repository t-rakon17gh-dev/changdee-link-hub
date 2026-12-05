#!/usr/bin/env node
/**
 * อัปเดต config.json ของ Link Hub
 *
 *   node update-link.mjs <URL_ใหม่> [--push]
 *       อัปเดตลิงก์ tunnel (url + updatedAt) โดยคงข้อมูล APK เดิมไว้
 *   node update-link.mjs --apk <พาธไฟล์ APK> [--push]
 *       คัดลอก APK มาไว้ในโฟลเดอร์นี้ (chang_dee_provider_test.apk) แล้วอัปเดต apkFile / apkSize / apkSha256 / apkUpdatedAt
 *   ใช้ทั้งสองอย่างพร้อมกันได้: node update-link.mjs <URL_ใหม่> --apk <พาธ> --push
 *
 *   --force ยอมเปลี่ยนจากเซิร์ฟเวอร์จริง (โดเมนที่ไม่ใช่ trycloudflare.com) กลับเป็นลิงก์ tunnel
 *   --push  git add (config.json + APK ถ้ามี) / commit / push (ต้องมี git remote)
 *
 * URL ต้องเป็น https:// และจะตัด path / "/" ท้ายออก เหลือแค่ origin
 * เวลาใช้เวลาท้องถิ่นของเครื่อง รูปแบบ "YYYY-MM-DD HH:mm"
 * ค่าอื่นใน config.json ที่ไม่ได้สั่งเปลี่ยนจะคงไว้ตามเดิมเสมอ
 */
import { readFileSync, writeFileSync, existsSync, copyFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const CONFIG = join(ROOT, 'config.json');
const APK_NAME = 'chang_dee_provider_test.apk';

const args = process.argv.slice(2);
const push = args.includes('--push');
const force = args.includes('--force');
const apkAt = args.indexOf('--apk');
const apkSource = apkAt !== -1 ? args[apkAt + 1] : null;
const input = args.find((a, i) => !a.startsWith('--') && !(apkAt !== -1 && i === apkAt + 1));

function fail(msg) {
  console.error(`ผิดพลาด: ${msg}`);
  process.exit(1);
}

if (apkAt !== -1 && (!apkSource || apkSource.startsWith('--'))) fail('ต้องระบุพาธไฟล์ APK หลัง --apk');
if (!input && !apkSource) {
  fail('ต้องระบุ URL ใหม่ หรือ --apk <พาธ>\n' +
    '  ตัวอย่าง: node update-link.mjs https://xxxx.trycloudflare.com [--push]\n' +
    '            node update-link.mjs --apk "C:\\Users\\User PC\\chang_dee_provider\\chang_dee_provider_test.apk" [--push]');
}

const pad = n => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

let config = {};
if (existsSync(CONFIG)) {
  try {
    config = JSON.parse(readFileSync(CONFIG, 'utf8')) || {};
  } catch {
    fail('config.json เดิมอ่านไม่ได้ (JSON เสีย) แก้ไฟล์ก่อน เพื่อไม่ให้ข้อมูล APK หาย');
  }
}
const previousUrl = config.url ?? null;
const toAdd = ['config.json'];
const summary = [];

if (input) {
  let url;
  try {
    url = new URL(input.trim());
  } catch {
    fail(`URL ไม่ถูกต้อง: ${input}`);
  }
  if (url.protocol !== 'https:') fail('URL ต้องขึ้นต้นด้วย https://');
  // ตอนนี้ชี้เซิร์ฟเวอร์จริง (ไม่ใช่ tunnel ชั่วคราว) อยู่: ไม่ยอมเปลี่ยนกลับเป็นลิงก์ tunnel เว้นแต่สั่ง --force
  const isTunnel = u => /\.trycloudflare\.com$/i.test(new URL(u).hostname);
  if (previousUrl && !isTunnel(previousUrl) && isTunnel(url.origin) && !force) {
    fail(`Link Hub ชี้เซิร์ฟเวอร์จริงอยู่ (${previousUrl}) ไม่เปลี่ยนเป็นลิงก์ tunnel ${url.origin}\n` +
      '  ถ้าต้องการเปลี่ยนจริงๆ ใส่ --force');
  }
  config.url = url.origin;
  config.updatedAt = stamp;
  summary.push(`url           ${url.origin}${previousUrl && previousUrl !== url.origin ? `   (เดิม ${previousUrl})` : ''}`);
  summary.push(`updatedAt     ${stamp}`);
}

if (apkSource) {
  const src = resolve(apkSource);
  if (!existsSync(src) || !statSync(src).isFile()) fail(`ไม่พบไฟล์ APK: ${src}`);
  // ตรวจไฟล์ต้นทางก่อนคัดลอก (ไม่เขียนทับ APK เดิมด้วยไฟล์ผิด)
  const bytes = readFileSync(src);
  if (!/\.apk$/i.test(src) || bytes.subarray(0, 2).toString('latin1') !== 'PK') fail(`${src} ไม่ใช่ไฟล์ APK`);
  if (bytes.length > 95 * 1024 * 1024) fail('APK ใหญ่เกิน 95 MB (GitHub รับไฟล์ไม่เกิน 100 MB)');
  const dest = join(ROOT, APK_NAME);
  if (src.toLowerCase() !== dest.toLowerCase()) copyFileSync(src, dest);
  config.apkFile = APK_NAME;
  config.apkSize = bytes.length;
  config.apkSha256 = createHash('sha256').update(bytes).digest('hex');
  config.apkUpdatedAt = stamp;
  toAdd.push(APK_NAME);
  summary.push(`apkFile       ${APK_NAME} (${(bytes.length / 1048576).toFixed(1)} MB)`);
  summary.push(`apkSha256     ${config.apkSha256}`);
  summary.push(`apkUpdatedAt  ${stamp}`);
}

// เรียง key ให้อ่านง่าย: ลิงก์ก่อน แล้วข้อมูล APK แล้วค่าอื่น (ถ้ามี)
const ORDER = ['url', 'updatedAt', 'apkFile', 'apkSize', 'apkSha256', 'apkUpdatedAt'];
const ordered = {};
for (const k of ORDER) if (k in config) ordered[k] = config[k];
for (const k of Object.keys(config)) if (!(k in ordered)) ordered[k] = config[k];

writeFileSync(CONFIG, JSON.stringify(ordered, null, 2) + '\n', 'utf8');
console.log('อัปเดต config.json แล้ว');
for (const line of summary) console.log(`  ${line}`);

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
  git('add', ...toAdd);
  if (!git('diff', '--cached', '--name-only')) {
    console.log('\nไม่มีการเปลี่ยนแปลง ไม่ต้อง commit');
    process.exit(0);
  }
  const what = [input ? `link ${config.url}` : null, apkSource ? 'test APK' : null].filter(Boolean).join(' + ');
  git('commit', '-m', `Update ${what} (${stamp})`);
  console.log('\ncommit แล้ว กำลัง push ...');
  execFileSync('git', ['push'], { cwd: ROOT, stdio: 'inherit' });
  console.log('push สำเร็จ หน้าเว็บจะอัปเดตภายในไม่กี่นาที (ตามรอบ deploy ของ GitHub Pages / Cloudflare Pages)');
} catch (e) {
  fail(`git ทำงานไม่สำเร็จ: ${(e.stderr || e.message || '').toString().trim()}`);
}
