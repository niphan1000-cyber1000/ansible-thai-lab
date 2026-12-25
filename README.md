# Ansible Thai Lab

เว็บแอปภาษาไทยสำหรับมือใหม่ Ansible สำหรับสร้าง Playbook YAML จากเทมเพลตฝั่งเบราว์เซอร์ 100% (Static Site สำหรับ GitHub Pages) ไม่ใช้เซิร์ฟเวอร์ ไม่ใช้ Gemini API และไม่ใส่รหัสผ่านลงใน Playbook

## ความสามารถหลัก

- รองรับ **Ubuntu (22.04 / 24.04)** และ **Rocky Linux (9)** พร้อมปรับโมดูลให้อัตโนมัติ (`apt`/`ufw` ↔ `dnf`/`firewalld`)
- เลือกงานสำเร็จรูปได้หลายรายการ: ติดตั้ง Nginx, ติดตั้ง Docker, สร้าง User (ใช้ SSH public key), ตั้งค่า Firewall
- ช่องพิมพ์ความต้องการเพิ่มเติมเอง (รองรับทั้งภาษาไทยและอังกฤษ เช่น PostgreSQL, Redis, Node.js, Timezone, SSH Hardening, เปิดพอร์ต, สร้างโฟลเดอร์, แพ็กเกจทั่วไป)
- ระบบตรวจจับและตัดรหัสผ่าน/Secret อัตโนมัติ ป้องกันการใส่รหัสผ่านลงในไฟล์ Playbook
- คำอธิบายภาษาไทยทีละส่วน ผูกกับเลขบรรทัดในไฟล์ YAML พร้อมปุ่มคัดลอกและดาวน์โหลดไฟล์ `.yml` และ `inventory.ini`

## การใช้งานบนเครื่อง (Local)

```bash
npm install
npm run dev
```

ทดสอบ Logic สร้าง Playbook:

```bash
npm test
npm run check:ansible   # ต้องติดตั้ง Ansible ก่อน
```

Build เป็นเว็บ Static:

```bash
npm run build
```

## การ Deploy ขึ้น GitHub Pages

โปรเจกต์ตั้งค่า `base` ใน `vite.config.ts` และ GitHub Actions workflow ไว้เรียบร้อยแล้วที่ `.github/workflows/deploy.yml`

1. สร้าง Repository บน GitHub แล้ว push โค้ดไปยัง branch `main`
2. ที่ GitHub Repository ไปที่ **Settings → Pages → Build and deployment → Source** แล้วเลือก **GitHub Actions**
3. เมื่อ push ครั้งถัดไป (หรือกด Run workflow) ระบบจะรัน `npm run lint` และ `npm run build` โดยส่ง `GITHUB_REPOSITORY` ให้อัตโนมัติ ทำให้ `base` ใน Vite ตรงกับ `/<ชื่อ-repo>/` ทันที
4. หากต้องการกำหนด base path เองตอน build บนเครื่อง สามารถตั้งค่า environment variable ได้:

```bash
VITE_BASE_PATH="/my-repo-name/" npm run build
```
