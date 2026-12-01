# Literasik

**Literasik** adalah platform web asesmen dan pembelajaran **Literasi Digital** berbasis gamifikasi untuk siswa SMP (Kelas 7 & 8) yang dilengkapi *learning analytics dashboard* untuk guru.

Aplikasi ini mengadaptasi **4 Pilar Literasi Digital (Kominfo / Japelidi)**:
1. **Kecakapan Digital** (*Digital Skills*)
2. **Etika Digital** (*Digital Ethics*)
3. **Keamanan Digital** (*Digital Safety*)
4. **Budaya Digital** (*Digital Culture*)

---

## Fitur Utama

### Portal Siswa (`/siswa`)
- **Beranda Gamifikasi:** Menampilkan Level (maksimum Level 10) beserta progres & detail EXP, penguasaan 4 pilar, koleksi **9 lencana pencapaian**, dan jadwal asesmen wajib.
- **Asesmen Wajib Terjadwal:** Pengerjaan soal sesuai jadwal WIB dan angkatan kelas, dilengkapi tombol konfirmasi **Jawab** serta pencegahan pengerjaan ganda (`wajibKey`).
- **Latihan Mandiri & Rekomendasi Guru:** Latihan per topik yang sudah terbuka dengan umpan balik pembahasan langsung per soal dan kuota poin harian.
- **Papan Peringkat & Riwayat Sesi:** Peringkat antar siswa serta riwayat pengerjaan lengkap dengan pembahasan jawaban.

### Portal Guru (`/guru`)
- **Dashboard Analitik & *Decision Support*:** Distribusi status ketuntasan siswa, perbandingan performa antar kelas, *Priority Insight* (rekomendasi topik/kelas prioritas), dan tabel siswa dengan filter pencarian.
- **Manajemen Bank Soal (`/guru/soal`):** Mengelola **80 soal pilihan ganda** pada 4 pilar & 12 topik (Kelas 7 & 8) dengan filter pilar, topik, dan tingkat kesulitan.
- **Kelola Asesmen (`/guru/asesmen`):** Membuat & menjadwalkan Asesmen Wajib (dengan validasi anti-duplikasi soal antar asesmen wajib) serta Latihan Rekomendasi, lengkap dengan kontrol aktif/nonaktif dan simulasi buka/tutup jadwal.
- **Ekspor Laporan CSV:** Unduh rekap capaian siswa (`/api/ekspor/siswa`) dan analisis per materi (`/api/ekspor/materi`).

---

## Teknologi yang Digunakan

- **Framework:** Next.js 16 (App Router) & React 19
- **Bahasa:** TypeScript 5
- **Styling & UI:** Tailwind CSS 4, shadcn/ui (`@base-ui/react`), Lucide Icons, Recharts
- **Autentikasi:** JWT HS256 (`jose`, cookie `httpOnly`) & hashing password (`bcryptjs`)
- **Database & ORM:** MySQL + Prisma ORM 6 (`16 tabel`, `5 enum`)
- **Pengujian:** Vitest (83 unit test) & ESLint

### Diagram Arsitektur & Skema Database
Diagram lengkap tersedia di folder [`docs/diagrams/`](./docs/diagrams/):
- [`01-arsitektur-umum.png`](./docs/diagrams/01-arsitektur-umum.png) — Gambaran umum arsitektur (Client → Frontend → Backend → Database)
- [`02-arsitektur-backend-logika.png`](./docs/diagrams/02-arsitektur-backend-logika.png) — Alur backend, keamanan RBAC, dan 4 modul logika inti
- [`03-erd-pengguna-kurikulum.png`](./docs/diagrams/03-erd-pengguna-kurikulum.png) — ERD Bagian 1: Pengguna, Kelas, & Bank Soal
- [`04-erd-asesmen-sesi.png`](./docs/diagrams/04-erd-asesmen-sesi.png) — ERD Bagian 2: Asesmen, Sesi, & Jawaban
- [`05-erd-gamifikasi.png`](./docs/diagrams/05-erd-gamifikasi.png) — ERD Bagian 3: Log Poin EXP & Koleksi Lencana

---

## Struktur Proyek

```text
literasik/
├── prisma/
│   ├── schema.prisma          # Skema database (16 tabel, 5 enum)
│   ├── seed.ts                # Seeding akun demo, 80 soal, & data historis
│   └── data/questions.json    # Bank soal tervalidasi (4 pilar, 12 topik)
├── src/
│   ├── app/
│   │   ├── login/             # Halaman autentikasi
│   │   ├── siswa/             # Portal siswa (beranda, latihan, sesi, hasil, peringkat, riwayat)
│   │   ├── guru/              # Portal guru (dashboard, bank soal, asesmen, siswa, peringkat)
│   │   └── api/ekspor/        # Endpoint ekspor CSV (siswa & materi)
│   ├── components/            # Komponen UI bersama & shadcn/ui
│   └── lib/                   # Auth, Prisma client, scoring, badge, analytics, rules + unit tests
└── docs/                      # Dokumentasi fase, desain, & diagram PNG
```

---

## Cara Instalasi & Menjalankan

### 1. Prasyarat
- **Node.js** (LTS) & **npm**
- **MySQL Server** aktif (lokal / XAMPP / Laragon)
- Buat database kosong bernama `literasik` (charset `utf8mb4`)

### 2. Konfigurasi Environment
Salin `.env.example` menjadi `.env`:

```bash
cp .env.example .env
```

Isi variabel berikut di dalam `.env`:

```env
DATABASE_URL="mysql://root:PASSWORD@localhost:3306/literasik"
SESSION_SECRET="isi-dengan-string-acak-minimal-32-karakter"
```

> Untuk membuat `SESSION_SECRET` acak, jalankan:
> ```bash
> node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
> ```

### 3. Instalasi Dependensi & Setup Database

```bash
npm install
npm run db:reset
```

> **Catatan:** `npm run db:reset` akan menjalankan migrasi Prisma dan seeding data awal (akun demo, 80 soal, 9 lencana, serta data historis simulasi). Perintah ini menghapus isi database `literasik` yang ada sebelumnya.

### 4. Menjalankan Aplikasi

```bash
npm run dev
```

Buka browser dan akses **[http://localhost:3000](http://localhost:3000)**.

### 5. Pengujian & Pemeriksaan Kode

```bash
npm test        # Menjalankan 83 unit test (Vitest)
npm run lint    # Pemeriksaan ESLint
npm run build   # Build produksi Next.js
```

---

## Akun Demo

Setelah menjalankan `npm run db:reset`, gunakan akun berikut untuk mencoba aplikasi:

| Role  | Username                  | Password   | Keterangan                                    |
| ----- | ------------------------- | ---------- | --------------------------------------------- |
| Guru  | `guru1`                   | `guru123`  | Mengampu Kelas **7A** & **7B**                |
| Guru  | `guru2`                   | `guru123`  | Mengampu Kelas **8A** & **8B**                |
| Siswa | `7a01` – `7a32`, `7b01`–`7b30` | `siswa123` | Siswa Kelas 7 (contoh: `7a01` Aditya Pratama) |
| Siswa | `8a01` – `8a30`, `8b01`–`8b30` | `siswa123` | Siswa Kelas 8                                 |

---

## Keterbatasan & Pengembangan Selanjutnya

- Bank soal saat ini difokuskan untuk **SMP Kelas 7 & 8** dengan format pilihan ganda berbasis teks.
- Manajemen akun pengguna dan kelas masih dilakukan melalui *seeding* database (belum tersedia panel Admin Sekolah).
- Belum tersedia notifikasi pengingat jadwal otomatis dan ekspor laporan masih berformat CSV (belum PDF siap cetak).

---

## Tim Pengembang

- **Fatih** — Fondasi, Autentikasi, & Bank Soal
- **Ikfi** — Alur Asesmen Wajib & Gamifikasi
- **Ardan** — Dashboard Guru & Learning Analytics
- **Ihza** — Penjadwalan, Latihan Mandiri, & Finalisasi
