# 🏃 Balapan Lari Kota Malam Live — Game TikTok Live Interaktif

Game balapan lari 3D interaktif berlatar **jalanan kota malam** untuk TikTok Live.
Penonton memilih & menyemangati 4 tim pelari tetap lewat komentar, Tap Like, Share, dan Gift!

## 4 Tim Pelari Jalanan
- **1 🔴 Mas Cilok** (`1` / `merah` / `cilok`)
- **2 🔵 Bang Ojol** (`2` / `biru` / `ojol`)
- **3 🟡 Mbak Jamu** (`3` / `kuning` / `jamu`)
- **4 🟢 Bocil Turbo** (`4` / `hijau` / `bocil`)

## Interaksi Penonton
- **Komentar (Chat):** Ketik angka `1-4`, nama warna, atau nama pelari untuk bergabung sebagai suporter & memberi dorongan kecepatan.
- **Tap ❤️ Like:** Melesatkan pelari jagoan yang didukung penonton.
- **➕ Follow & 🔁 Share:** Menambah kecepatan + perisai anti-rintangan (Share).
- **🎁 Gift Item Kocak:**
  - `1–9 💎` → **🚀 Sepatu Roket Turbo** untuk pelari jagoan.
  - `10–29 💎` → **🍌 Lempar Kulit Pisang** tepat di depan pimpinan lomba biar terpeleset 360°!
  - `30+ 💎` → **⚡ Sambaran Petir Sultan** ke semua pelari rival + perisai & Super Sprint untuk jagoan sendiri!

## Cara Menjalankan
1. Pasang Node.js 20+ di PC Anda.
2. Di folder `balapan-live`:
   ```bash
   npm install
   cp .env.example .env
   npm start
   ```
3. Buka **Panel Kontrol** di `http://localhost:3000/control.html` dan **Overlay Game** di Microsoft Edge pada `http://localhost:3000/` (atau mode demo `http://localhost:3000/?demo=1`).
4. Di `.env`, Anda bisa mengisi `OLLAMA_MODEL=` untuk komentar AI gratis lokal (pastikan `GEMINI_API_KEY=` kosong) atau membiarkan keduanya kosong untuk mode kata kunci super cepat.
