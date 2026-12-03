/**
 * Basis pengetahuan sistem pakar diagnosis gangguan WiFi/jaringan rumah.
 * Data murni tanpa ketergantungan DOM agar dapat dimuat di browser maupun Node.js.
 * Catatan: Nilai CF pakar adalah bobot heuristik awal berbasis referensi jaringan.
 */
const Knowledge = {
  symptoms: [
    { code: 'G01', text: 'Internet lambat di semua perangkat' },
    { code: 'G02', text: 'Internet lambat hanya di satu perangkat' },
    { code: 'G03', text: 'Koneksi sering putus-nyambung' },
    { code: 'G04', text: 'Sinyal WiFi lemah di ruangan yang jauh dari router' },
    { code: 'G05', text: 'Lampu indikator WAN/internet/LOS di modem menyala merah atau mati' },
    { code: 'G06', text: 'Perangkat tersambung WiFi tetapi muncul "tanpa internet"' },
    { code: 'G07', text: 'Internet lebih lambat saat malam (jam ramai)' },
    { code: 'G08', text: 'Banyak jaringan WiFi tetangga terdeteksi' },
    { code: 'G09', text: 'Hanya situs atau aplikasi tertentu yang gagal dibuka' },
    { code: 'G10', text: 'Lewat kabel LAN lancar, lewat WiFi lambat' },
    { code: 'G11', text: 'Router/modem sering restart sendiri atau macet' },
    { code: 'G12', text: 'Router/modem terasa sangat panas' }
  ],

  derived: [
    { code: 'D1', name: 'Masalah kemungkinan di sisi penyedia (ISP)' },
    { code: 'D2', name: 'Masalah kemungkinan di sisi radio WiFi' },
    { code: 'D3', name: 'Masalah kemungkinan di perangkat router/modem' }
  ],

  conclusions: [
    {
      code: 'K1',
      name: 'Gangguan jalur ISP/jaringan akses',
      advice: [
        'Periksa lampu indikator WAN/internet/LOS pada modem atau ONT; pastikan kabel fiber atau patch cord tidak tertekuk tajam atau longgar (hindari menatap langsung ujung konektor fiber optik).',
        'Restart modem/ONT dengan memutus daya selama 30–60 detik lalu nyalakan kembali dan tunggu 2–3 menit hingga indikator stabil.',
        'Uji kembali koneksi beberapa menit kemudian dan periksa informasi gangguan resmi dari penyedia internet (ISP).',
        'Jika gangguan berlanjut atau indikator LOS tetap merah, hubungi layanan pelanggan ISP dan catat nomor tiket laporan.'
      ]
    },
    {
      code: 'K2',
      name: 'Interferensi kanal WiFi (terutama 2,4 GHz)',
      advice: [
        'Masuk ke pengaturan router dan ubah kanal WiFi pita 2,4 GHz secara manual ke kanal non-tumpang-tindih (1, 6, atau 11) dengan lebar kanal 20 MHz.',
        'Gunakan jaringan WiFi pita 5 GHz untuk perangkat yang mendukung karena lebih sedikit interferensi dibanding pita 2,4 GHz.',
        'Jauhkan router dari sumber gangguan frekuensi seperti oven microwave, perangkat Bluetooth, telepon nirkabel, atau port USB 3.0.'
      ]
    },
    {
      code: 'K3',
      name: 'Masalah DNS',
      advice: [
        'Coba atur server DNS alternatif yang tepercaya (misalnya DNS publik seperti 1.1.1.1 atau 8.8.8.8) pada perangkat atau router.',
        'Bersihkan cache DNS pada perangkat (flush DNS) atau mulai ulang peramban sebelum mencoba kembali.',
        'Restart router agar tabel DNS lokal dan sesi koneksi diperbarui, lalu uji akses ke beberapa situs berbeda.'
      ]
    },
    {
      code: 'K4',
      name: 'Router/modem bermasalah (panas, usang, overload)',
      advice: [
        'Matikan router/modem sejenak agar suhunya turun, lalu nyalakan ulang untuk menyegarkan memori dan sistem perangkat.',
        'Perbaiki sirkulasi udara dengan menempatkan perangkat di permukaan datar yang terbuka, tidak di dalam lemari tertutup, dan tidak ditumpuk dengan perangkat elektronik lain.',
        'Pastikan adaptor daya yang digunakan sesuai spesifikasi bawaan pabrik dan periksa pembaruan firmware resmi dari vendor router.',
        'Jika perangkat masih sering restart atau panas berlebih setelah ventilasi diperbaiki, pertimbangkan penggantian router/modem yang sudah usang.'
      ]
    },
    {
      code: 'K5',
      name: 'Jangkauan sinyal tidak memadai (posisi/penghalang)',
      advice: [
        'Pindahkan router ke posisi yang lebih tengah di rumah, agak tinggi, dan di area terbuka agar penyebaran sinyal lebih merata.',
        'Kurangi penghalang fisik tebal antara router dan area kerja (seperti dinding beton tebal, cermin besar, atau lemari logam).',
        'Untuk rumah bertingkat atau jarak jauh, pertimbangkan penambahan WiFi repeater/extender atau sistem mesh WiFi.'
      ]
    },
    {
      code: 'K6',
      name: 'Masalah pada perangkat pengguna (adaptor WiFi/driver/pengaturan)',
      advice: [
        'Lupakan jaringan WiFi (Forget Network) pada perangkat yang bermasalah, lalu sambungkan ulang dengan memasukkan kata sandi.',
        'Restart perangkat, pastikan mode pesawat mati, dan periksa apakah ada VPN atau proxy yang menghambat koneksi.',
        'Perbarui atau pasang ulang driver adaptor WiFi melalui pengaturan sistem operasi atau situs resmi produsen perangkat.',
        'Jika masalah tetap terjadi hanya di satu perangkat, jalankan Network Troubleshooter atau reset pengaturan jaringan perangkat tersebut.'
      ]
    }
  ],

  rules: [
    // Lapisan 1: Gejala -> Fakta turunan
    { id: 'R01', if: ['G05'], then: 'D1', cf: 0.9 },
    { id: 'R02', if: ['G01', 'G07'], then: 'D1', cf: 0.5 },
    { id: 'R03', if: ['G10'], then: 'D2', cf: 0.8 },
    { id: 'R04', if: ['G08'], then: 'D2', cf: 0.5 },
    { id: 'R05', if: ['G11'], then: 'D3', cf: 0.7 },
    { id: 'R06', if: ['G12'], then: 'D3', cf: 0.6 },

    // Lapisan 2: Gejala / Fakta turunan -> Kesimpulan
    { id: 'R07', if: ['D1', 'G06'], then: 'K1', cf: 0.9 },
    { id: 'R08', if: ['D1'], then: 'K1', cf: 0.7 },
    { id: 'R09', if: ['D2', 'G03'], then: 'K2', cf: 0.7 },
    { id: 'R10', if: ['D2', 'G07'], then: 'K2', cf: 0.5 },
    { id: 'R11', if: ['G06', 'G09'], then: 'K3', cf: 0.6 },
    { id: 'R12', if: ['G09'], then: 'K3', cf: 0.5 },
    { id: 'R13', if: ['D3'], then: 'K4', cf: 0.8 },
    { id: 'R14', if: ['D3', 'G03'], then: 'K4', cf: 0.7 },
    { id: 'R15', if: ['G04'], then: 'K5', cf: 0.8 },
    { id: 'R16', if: ['G04', 'G10'], then: 'K5', cf: 0.6 },
    { id: 'R17', if: ['G02'], then: 'K6', cf: 0.7 },
    { id: 'R18', if: ['G02', 'G10'], then: 'K6', cf: 0.6 }
  ]
};

if (typeof module !== 'undefined') module.exports = Knowledge;
