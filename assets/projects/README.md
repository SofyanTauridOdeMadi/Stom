# Gambar proyek

Setiap proyek punya folder sendiri:

```text
assets/projects/
├── minum-yuk/      # terisi: cover + 5 screenshot + splash
├── edge-guard/     # terisi: cover + 14 screenshot
├── flashcard/      # terisi: cover + 8 screenshot
├── ashraf/         # terisi: 1 banner
├── geocam/         # terisi: cover + 2 gambar (lokasi disamarkan)
├── downup/         # terisi: cover + 7 screenshot
├── juscang/        # terisi: splash logo
└── forxunm/        # terisi: splash logo
```

## Format file

- Gunakan **screenshot asli** dari aplikasi/web/game. Jangan memakai mockup yang menggambarkan fitur yang belum benar-benar ada.
- Format: **JPG, WebP, atau PNG**.
- Lebar minimal **1600 px** untuk gambar desktop; screenshot ponsel minimal **1080 px**.
- Ukuran ideal **di bawah 500 KB per gambar**.
- Rasio cover yang paling aman: **16:10** atau **4:3**. Screenshot ponsel portrait juga boleh.
- Nama file cover: `cover.jpg` atau `cover.webp`.
- Nama file galeri: `01-home.jpg`, `02-statistics.jpg`, dan seterusnya.

Jangan memakai screenshot yang menampilkan berat badan, tinggi badan, NIK, atau data pribadi lain.

## Cara memasang

1. Taruh gambar ke folder proyek, misalnya `assets/projects/minum-yuk/`.
2. Buka `content.js`, cari proyek dengan `id: "minum-yuk"`.
3. Isi `device`, `screen`, `media`, dan `gallery`:

```js
device: "iphone",
screen: "assets/projects/minum-yuk/06-splash.webp",
media: "assets/projects/minum-yuk/cover.webp",
gallery: [
  "assets/projects/minum-yuk/01-home.webp",
  "assets/projects/minum-yuk/02-statistics.webp",
],
summary: {
  id: "Ringkasan hasil dan peran.",
  en: "Outcome and contribution summary.",
  zh: "成果与职责的简要说明。",
},
stack: ["Flutter", "MySQL"],
links: { repo: "https://github.com/...", demo: "https://..." },
```

Isi `screen` untuk gambar yang tampil di perangkat pada carousel. Isi `gallery` untuk foto yang muncul setelah perangkat diklik. `media` dipakai sebagai fallback cover. Jangan menaruh cover yang sama di dalam `gallery`. Jika belum ada screenshot UI, gunakan splash logo yang jujur dan beri catatan bahwa screenshot belum tersedia.

Contoh yang sudah dipakai: Minum Yuk memakai `06-splash.webp` sebagai layar iPhone dan lima file `01-home.webp` sampai `05-settings.webp` sebagai galeri. File PNG asli ada di `../../Stom-private-source/minum-yuk/` dan tidak dipakai website.

Jika `summary` dan `stack` belum diisi, situs tetap menampilkan placeholder yang jujur. Jangan mengarang detail proyek.

Lihat template lengkap di [`PROJECTS_TEMPLATE.md`](../../PROJECTS_TEMPLATE.md).
