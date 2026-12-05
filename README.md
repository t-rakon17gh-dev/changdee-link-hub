# ChangDee Link Hub

หน้าเว็บตัวกลางแบบ static สำหรับส่งให้ทีมทดสอบ / ผู้ตรวจงานภายนอก
ลิงก์ของหน้านี้คงที่ ส่วนลิงก์ทดสอบจริง (Cloudflare Quick Tunnel ที่เปลี่ยนทุกครั้งที่เริ่มใหม่) เก็บไว้ใน `config.json`
แยกจากโปรเจกต์หลัก `C:\Users\User PC\chang_dee_provider` โดยสิ้นเชิง

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าเว็บ (HTML + CSS ในไฟล์เดียว) อ่าน `config.json?t=...` แสดงปุ่ม "เปิดเว็บเต็มจอ" และ "เปิดในกรอบมือถือ" |
| `config.json` | `url` (origin ของ tunnel ไม่มี `/` ท้าย), `updatedAt` (`YYYY-MM-DD HH:mm`) และข้อมูล APK: `apkFile`, `apkSize` (ไบต์), `apkSha256`, `apkUpdatedAt` |
| `chang_dee_provider_test.apk` | APK ทดสอบล่าสุด (debug) ให้ดาวน์โหลดจากหน้าเว็บ |
| `update-link.mjs` | อัปเดต `config.json` (ลิงก์ / APK) และ push ขึ้น GitHub (ถ้าใส่ `--push`) |

แอป Android (โหมด Link Hub) อ่าน `url` จาก `config.json` นี้เองทุกครั้งที่เปิดแอป

สถานะเซิร์ฟเวอร์สด: หลังโหลด `config.json` หน้าเว็บเรียก `<url>/up` (CORS, timeout 5 วินาที)
- ได้ HTTP 2xx = "เซิร์ฟเวอร์ออนไลน์" (จุดเขียว) ปุ่มเข้าเว็บกดได้
- เชื่อมต่อไม่ได้ / หมดเวลา / tunnel ตาย / Laravel ปิด = "เซิร์ฟเวอร์ปิดชั่วคราว" (จุดแดง) ปุ่มเข้าเว็บเป็นสีเทากดไม่ได้ ส่วนดาวน์โหลด APK ใช้ได้ตามปกติ
- ปุ่ม "ตรวจสอบอีกครั้ง" โหลด `config.json` ใหม่และตรวจซ้ำโดยไม่ต้องรีเฟรช และตรวจใหม่เองเมื่อกลับมาที่แท็บหลังผ่านไปเกิน 1 นาที
- ต้องใช้ `config/cors.php` ของโปรเจกต์หลัก (อนุญาต origin `https://t-rakon17gh-dev.github.io` และ localhost เฉพาะ path `up`)
  หน้า error ของ Cloudflare ไม่มี header CORS จึงนับเป็น "ปิด" ได้ถูกต้อง

ทดลองดูบนเครื่องก่อน (ต้องเปิดผ่าน http เพราะเปิดไฟล์ตรงๆ แบบ `file://` จะอ่าน `config.json` ไม่ได้):

```
npx serve .
```

## นำขึ้นออนไลน์ (ทำครั้งเดียว)

### ทางเลือก A: GitHub Pages
1. สร้าง repository ใหม่บน GitHub เช่น `changdee-link-hub` (Public หากใช้บัญชีฟรี)
2. ในโฟลเดอร์นี้:
   ```
   git init -b main
   git add .
   git commit -m "Link hub"
   git remote add origin https://github.com/<ชื่อบัญชี>/changdee-link-hub.git
   git push -u origin main
   ```
3. บน GitHub: Settings > Pages > Source = Deploy from a branch, Branch = `main` / `(root)` แล้วกด Save
4. ได้ลิงก์ถาวร `https://<ชื่อบัญชี>.github.io/changdee-link-hub/` ส่งลิงก์นี้ให้ทีม

### ทางเลือก B: Cloudflare Pages
1. ทำขั้นที่ 1-2 ของทางเลือก A (push ขึ้น GitHub)
2. Cloudflare Dashboard > Workers & Pages > Create > Pages > Connect to Git แล้วเลือก repository นี้
3. Framework preset = None, Build command = เว้นว่าง, Build output directory = `/`
4. ได้ลิงก์ถาวร `https://<ชื่อโปรเจกต์>.pages.dev` และ deploy ใหม่อัตโนมัติทุกครั้งที่ push

## อัปเดตลิงก์ในแต่ละวัน

เมื่อเริ่ม Cloudflare Tunnel ใหม่และได้ URL ใหม่ (ดูจาก log ของ cloudflared):

```
cd "C:\Users\User PC\changdee-link-hub"
node update-link.mjs https://<ชื่อใหม่>.trycloudflare.com --push
```

- สคริปต์ตรวจว่าเป็น `https://` ตัด path / `/` ท้ายออก และใส่ `updatedAt` เป็นเวลาปัจจุบันของเครื่อง
- คงข้อมูล APK เดิมใน `config.json` ไว้เสมอ (แก้เฉพาะ `url` และ `updatedAt`)
- `--push` จะรัน `git add config.json`, `git commit` และ `git push` ให้ (ต้องตั้ง git remote ไว้แล้ว)
- ปกติไม่ต้องรันเอง: `npm run tunnel` ในโปรเจกต์หลักรันคำสั่งนี้ให้ทันทีที่ได้ URL ใหม่
- ไม่ใส่ `--push` = แก้ `config.json` อย่างเดียว ตรวจแล้วค่อย commit เอง
- หน้าเว็บอัปเดตภายในประมาณ 1-2 นาทีหลัง push และ `index.html` แนบ `?t=` ตอนโหลด `config.json` จึงไม่ติดแคชเก่า

## อัปเดต APK ทดสอบ (เมื่อบิลด์ APK ใหม่)

```
cd "C:\Users\User PC\changdee-link-hub"
node update-link.mjs --apk "C:\Users\User PC\chang_dee_provider\chang_dee_provider_test.apk" --push
```

- ตรวจว่าเป็นไฟล์ `.apk` จริงก่อนคัดลอก (ไม่เขียนทับไฟล์เดิมด้วยไฟล์ผิด) และไม่เกิน 95 MB (GitHub รับไฟล์ละไม่เกิน 100 MB)
- คัดลอกเป็น `chang_dee_provider_test.apk` แล้วบันทึกขนาด, SHA-256 และเวลาใน `config.json` คงค่า `url` เดิมไว้
- หน้าเว็บลิงก์ไฟล์ด้วย `?v=<SHA-256 12 ตัวแรก>` ผู้ใช้จึงได้ไฟล์ใหม่ทันทีหลัง deploy ไม่ติดแคช
- ทุกเวอร์ชันที่ push จะอยู่ในประวัติ git ของ repo (ขนาด repo โตขึ้นประมาณ 16 MB ต่อครั้ง)
  อัปเดต APK เฉพาะเมื่อแก้โค้ดแอปจริง (เปลี่ยน URL ของ tunnel ไม่ต้องอัปเดต APK)

ข้อควรรู้:
- ลิงก์ทดสอบใช้ได้เฉพาะตอนที่เครื่องเซิร์ฟเวอร์เปิดอยู่ และ `php artisan serve` (พอร์ต 8000) กับ cloudflared ยังทำงาน
- แอป APK (โหมด Link Hub) อ่าน `url` จาก `config.json` นี้เอง URL ของ tunnel เปลี่ยนจึงไม่ต้องบิลด์ APK ใหม่
  แอปรับเฉพาะ `https://<ชื่อ>.trycloudflare.com` และ `https://changdee-provider.onrender.com` (เซิร์ฟเวอร์จริงบน Render, APK ตั้งแต่ 5 ธ.ค. 2026)
  ห้ามใส่โดเมนอื่นใน `url` (แอปจะแจ้งว่าข้อมูลการเชื่อมต่อไม่ถูกต้อง) / APK รุ่นก่อน 5 ธ.ค. 2026 รับเฉพาะ trycloudflare.com
- ตอนนี้ `url` ชี้เซิร์ฟเวอร์จริงบน Render: `update-link.mjs` และ `npm run tunnel` จะไม่เปลี่ยนกลับเป็นลิงก์ tunnel เอง
  ถ้าต้องการเปลี่ยนจริงๆ ใช้ `node update-link.mjs <URL> --force --push` หรือ `npm run tunnel -- --hub`
- APK ในโฟลเดอร์นี้เป็น debug build สำหรับทีมทดสอบเท่านั้น repo เป็น Public ทุกคนที่มีลิงก์ดาวน์โหลดได้
- ห้ามใช้อีโมจิในไฟล์ของโปรเจกต์นี้ (ข้อกำหนดเดียวกับโปรเจกต์หลัก)
