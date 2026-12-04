# ChangDee Link Hub

หน้าเว็บตัวกลางแบบ static สำหรับส่งให้ทีมทดสอบ / ผู้ตรวจงานภายนอก
ลิงก์ของหน้านี้คงที่ ส่วนลิงก์ทดสอบจริง (Cloudflare Quick Tunnel ที่เปลี่ยนทุกครั้งที่เริ่มใหม่) เก็บไว้ใน `config.json`
แยกจากโปรเจกต์หลัก `C:\Users\User PC\chang_dee_provider` โดยสิ้นเชิง

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้าเว็บ (HTML + CSS ในไฟล์เดียว) อ่าน `config.json?t=...` แสดงปุ่ม "เปิดเว็บเต็มจอ" และ "เปิดในกรอบมือถือ" |
| `config.json` | `url` (origin ของ tunnel ไม่มี `/` ท้าย) และ `updatedAt` (`YYYY-MM-DD HH:mm`) |
| `update-link.mjs` | อัปเดต `config.json` และ push ขึ้น GitHub (ถ้าใส่ `--push`) |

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
- `--push` จะรัน `git add config.json`, `git commit` และ `git push` ให้ (ต้องตั้ง git remote ไว้แล้ว)
- ไม่ใส่ `--push` = แก้ `config.json` อย่างเดียว ตรวจแล้วค่อย commit เอง
- หน้าเว็บอัปเดตภายในประมาณ 1-2 นาทีหลัง push และ `index.html` แนบ `?t=` ตอนโหลด `config.json` จึงไม่ติดแคชเก่า

ข้อควรรู้:
- ลิงก์ทดสอบใช้ได้เฉพาะตอนที่เครื่องเซิร์ฟเวอร์เปิดอยู่ และ `php artisan serve` (พอร์ต 8000) กับ cloudflared ยังทำงาน
- แอป APK ไม่ได้อ่านลิงก์จากหน้านี้ ถ้า URL ของ tunnel เปลี่ยน ต้องบิลด์ APK ใหม่ในโปรเจกต์หลัก (`mobile-app`: `node scripts/set-server.mjs <URL ใหม่>` แล้ว `npm run apk`)
- ห้ามใช้อีโมจิในไฟล์ของโปรเจกต์นี้ (ข้อกำหนดเดียวกับโปรเจกต์หลัก)
