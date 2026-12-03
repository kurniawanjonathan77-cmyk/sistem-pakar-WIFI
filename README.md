# Sistem Pakar Diagnosis Gangguan WiFi & Jaringan Rumah

Aplikasi web offline berbasis **HTML, CSS, dan JavaScript murni** untuk membantu menduga penyebab gangguan WiFi/jaringan rumah menggunakan penalaran **Forward Chaining dua tingkat** dan **Certainty Factor (CF)**.

## Identitas
| Field | Nilai |
|---|---|
| Nama Lengkap | `Jonathan Kurniawan` |
| NIM | `241011401684` |
| Kelas | `05TPLP028` |
| Dosen Pengampu | `Hardiansyah S.Kom., M.M., M.Kom.` |

> **Disclaimer:** Aplikasi ini adalah **alat bantu edukasi**, bukan alat diagnosis pasti. Hasil diagnosis berupa tingkat kemungkinan dan **tidak menggantikan pemeriksaan teknisi jaringan maupun layanan penyedia internet (ISP)**.

---

## Cara Menjalankan

### 1. Menjalankan Aplikasi Web (Offline)
Buka berkas `index.html` langsung di peramban modern (Chrome, Firefox, Edge, Safari) tanpa server maupun koneksi internet.

### 2. Menjalankan Pengujian Otomatis (Node.js)
```bash
node tests/test_engine.js > results/hasil_uji.txt
```

### 3. Menjalankan Audit Basis Pengetahuan (Node.js)
```bash
node tests/audit_kb.js js/knowledge.js
```
*(Catatan: skrip `audit_kb.js` ditempatkan di `tests/audit_kb.js` mengikuti daftar pemeriksaan pada dokumen `SKILL (1).md` karena folder skrip eksternal tidak disertakan dalam paket brief.)*

---

## Struktur Proyek

```text
sistem-pakar-wifi/
├── README.md
├── index.html
├── css/
│   └── style.css
├── js/
│   ├── knowledge.js        # 12 gejala, 3 fakta turunan, 6 kesimpulan, 18 aturan
│   ├── engine.js           # Mesin forward chaining + Certainty Factor (tanpa DOM)
│   ├── scenarios.js        # 10 skenario utama + 4 kasus tambahan
│   └── app.js              # Pengendali antarmuka ringkas 1 halaman (DOM via textContent)
├── tests/
│   ├── audit_kb.js         # Audit struktur & konsistensi basis pengetahuan
│   └── test_engine.js      # Pengujian unit & skenario dengan node:assert
└── results/
    └── hasil_uji.txt       # Keluaran eksekusi nyata node tests/test_engine.js
```

---

## Ringkasan Basis Pengetahuan & Penalaran

- **Gejala:** 12 gejala (`G01–G12`) dengan skala keyakinan pengguna (`CF_user`): Tidak (`0`), Tidak yakin (`0,2`), Sedikit yakin (`0,4`), Cukup yakin (`0,6`), Yakin (`0,8`), Sangat yakin (`1,0`).
- **Fakta turunan (Lapisan 1):** `D1` (sisi ISP), `D2` (sisi radio WiFi), `D3` (perangkat router/modem).
- **Kesimpulan (Lapisan 2):** `K1` (Gangguan ISP), `K2` (Interferensi kanal WiFi), `K3` (Masalah DNS), `K4` (Router/modem bermasalah), `K5` (Jangkauan sinyal tidak memadai), `K6` (Perangkat pengguna).
- **Rumus CF:**
  - Premis `DAN`: `CF_premis = min(CF semua premis)`
  - CF aturan: `CF_aturan = CF_premis × CF_pakar`
  - Kombinasi CF positif: `CF = CF1 + CF2 × (1 − CF1)` (komutatif dan tidak bergantung urutan aturan)
- **Level keyakinan:** `≥ 0,80` Sangat mungkin; `0,60–0,79` Mungkin; `0,40–0,59` Cukup mungkin; `< 0,40` Kecil kemungkinan.

---

## Contoh Input & Output Nyata (Golden Test)

Diambil langsung dari `results/hasil_uji.txt`:

- **Input:** `G05 = 0,8` (Yakin), `G06 = 0,8` (Yakin)
- **Fakta turunan:** `D1 (Masalah kemungkinan di sisi penyedia (ISP)) = 0.7200`
- **Langkah inferensi:**
  1. `R01: JIKA G05 (0,80) → min = 0,80 × CF pakar 0,9 = 0,72 (menghasilkan D1, gabungan = 0,72)`
  2. `R07: JIKA D1 (0,72) DAN G06 (0,80) → min = 0,72 × CF pakar 0,9 = 0,648 (menghasilkan K1, gabungan = 0,648)`
  3. `R08: JIKA D1 (0,72) → min = 0,72 × CF pakar 0,7 = 0,504 (menghasilkan K1, gabungan = 0,8254)`
- **Kesimpulan:** `K1 — Gangguan jalur ISP/jaringan akses = 0.8254 (Sangat mungkin)`, dan `K3` tidak terpicu.

---

## Ringkasan Hasil Pengujian (`results/hasil_uji.txt`)

- **Total tes lolos:** `20/20` (`6` pengujian unit + `14/14` skenario lolos, `0` gagal).
- **Audit KB (`node tests/audit_kb.js js/knowledge.js`):** `0` error, `6` peringatan catatan desain.

| No | Skenario | Input | Aktual (Eksekusi Mesin) | Status |
|---|---|---|---|---|
| 1 | Gangguan ISP (Golden Test) | `G05=0,8, G06=0,8` | `K1 (0.8254 / Sangat mungkin)` | LOLOS |
| 2 | Interferensi kanal WiFi | `G08=0,8, G10=0,8, G03=0,8` | `K2 (0.5488 / Cukup mungkin)` | LOLOS |
| 3 | Masalah DNS | `G09=0,8, G06=0,8` | `K3 (0.6880 / Mungkin)` | LOLOS |
| 4 | Router/modem bermasalah | `G11=0,8, G12=0,8, G03=0,6` | `K4 (0.7778 / Mungkin)` | LOLOS |
| 5 | Jangkauan sinyal tidak memadai | `G04=0,8, G10=0,8` | `K5 (0.8128 / Sangat mungkin)` | LOLOS |
| 6 | Masalah pada perangkat pengguna | `G02=0,8` | `K6 (0.5600 / Cukup mungkin)` | LOLOS |
| 7 | Campuran gejala ambigu | `G01=0,8, G07=0,8, G03=0,8, G08=0,8` | `K2 (0.4240 / Cukup mungkin); K1 (0.2800 / Kecil kemungkinan)` | LOLOS |
| 8 | Gejala bertentangan (`G01` & `G02`) | `G01=0,8, G02=0,8` | `[Peringatan]` konflik `G01/G02` + `K6 (0.5600 / Cukup mungkin)` | LOLOS |
| 9 | Tanpa gejala | `(kosong)` | `Error validasi: Pilih minimal 1 gejala dengan tingkat keyakinan lebih dari 0 (Tidak).` | LOLOS |
| 10 | Semua gejala "Tidak yakin" (`0,2`) | `Semua 12 gejala = 0,2` | `[Peringatan]` konflik `G01/G02` + `K1 (0.3304)`, `K4 (0.3073)`, `K5 (0.2608)`, `K6 (0.2432)`, `K2 (0.2260)`, `K3 (0.2080)` (semua `Kecil kemungkinan`) | LOLOS |
| 11 | Video call tersendat di kamar jauh *(Tambahan)* | `G04=1, G03=0,6, G08=0,6` | `K5 (0.8000 / Sangat mungkin); K2 (0.2100 / Kecil kemungkinan)` | LOLOS |
| 12 | Streaming malam lambat di semua perangkat *(Tambahan)* | `G01=0,8, G07=1` | `K1 (0.2800 / Kecil kemungkinan)` | LOLOS |
| 13 | Situs/game gagal di satu laptop *(Tambahan)* | `G09=0,8, G02=0,4, G10=0,6` | `K6 (0.4528 / Cukup mungkin); K3 (0.4000 / Cukup mungkin)` | LOLOS |
| 14 | Hanya LAN lancar & WiFi lambat *(Tambahan)* | `G10=0,8` | `Fakta awal: D2=0.64. Belum dapat disimpulkan` | LOLOS |

---

## Keterbatasan

1. **Bobot CF bersifat heuristik:** seluruh nilai `CF_pakar` (0,5–0,9) ditetapkan secara heuristik berdasarkan literatur jaringan komputer dan model CF, bukan hasil survei statistik atau wawancara pakar lapangan.
2. **Pola penguatan aturan berpasangan:** hasil audit mencatat 6 peringatan karena premis dasar yang sama muncul pada aturan tunggal dan aturan penguat untuk kesimpulan yang sama (`R07/R08` memakai `D1`, `R09/R10` memakai `D2`, `R11/R12` memakai `G09`, `R13/R14` memakai `D3`, `R15/R16` memakai `G04`, `R17/R18` memakai `G02`). Pola ini disengaja dalam desain draf (sejalan dengan Golden Test `K1 = 0,8254`) dan tidak menduplikasi gejala lintas lapisan secara tidak sengaja.
3. **Kasus gejala tunggal tertentu:** gejala `G10` (LAN lancar, WiFi lambat) tanpa gejala tambahan hanya menghasilkan fakta turunan `D2 = 0,64` dan belum mengerucut ke kesimpulan spesifik (`K2`, `K5`, atau `K6`), sehingga pengguna diminta menambah gejala.
4. **Cakupan domain terbatas:** gejala di luar 12 gejala terdaftar (mis. blokir situs oleh ISP, kabel Ethernet rusak, atau kuota FUP habis) belum dimodelkan secara terpisah.
5. **Tampilan antarmuka:** sesuai permintaan pengguna, antarmuka dibuat ringkas dalam satu halaman kerja tanpa halaman *Tentang*; rincian referensi, keterbatasan, dan pengungkapan AI tetap dicatat di README ini.

---

## Referensi

- Shortliffe, E. H., & Buchanan, B. G. (1975). A model of inexact reasoning in medicine. *Mathematical Biosciences, 23*(3–4), 351–379.
- Giarratano, J., & Riley, G. (2004). *Expert Systems: Principles and Programming* (4th ed.). Course Technology.
- Russell, S., & Norvig, P. (2020). *Artificial Intelligence: A Modern Approach* (4th ed.). Pearson.
- Kurose, J. F., & Ross, K. W. (2021). *Computer Networking: A Top-Down Approach* (8th ed.). Pearson.
- Tanenbaum, A. S., & Wetherall, D. J. (2011). *Computer Networks* (5th ed.). Pearson.

