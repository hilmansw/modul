# E-Modul Hilman Singgih Wicaksana

Kumpulan modul kuliah yang disusun per pertemuan, lengkap dengan contoh, quiz, dan tugas.
Mata kuliah yang tersedia saat ini adalah Data Mining (TIF-6051, 2 SKS) dengan 14 modul.

**Buka situs:** https://hilmansw.github.io/modul/ ([English version](https://hilmansw.github.io/modul/en/))

## Cara membuka modul

1. Buka situs, lalu pilih **Masuk sebagai Mahasiswa** dan masukkan password kelas dari dosen.
2. Pilih mata kuliah dan modulnya.
3. Masukkan password modul. Setiap modul punya password sendiri.

Daftar materi dan RPS tampil setelah masuk. Quiz terbuka mengikuti modul yang sudah dibuka.

## Modul Data Mining

| Modul | Judul | Minggu | Indonesia | Inggris |
| --- | --- | --- | --- | --- |
| 1 | Konsep Dasar Data Mining | 1 | [Buka](https://hilmansw.github.io/modul/data-mining/konsep-data-mining/) | [Open](https://hilmansw.github.io/modul/en/data-mining/konsep-data-mining/) |
| 2 | Knowledge Discovery in Databases (KDD) | 2 | [Buka](https://hilmansw.github.io/modul/data-mining/kdd/) | [Open](https://hilmansw.github.io/modul/en/data-mining/kdd/) |
| 3 | Data Cleaning dan Data Integration | 3 | [Buka](https://hilmansw.github.io/modul/data-mining/data-cleaning-integration/) | [Open](https://hilmansw.github.io/modul/en/data-mining/data-cleaning-integration/) |
| 4 | Data Transformation | 4 | [Buka](https://hilmansw.github.io/modul/data-mining/data-transformation/) | [Open](https://hilmansw.github.io/modul/en/data-mining/data-transformation/) |
| 5 | Data Reduction | 5 | [Buka](https://hilmansw.github.io/modul/data-mining/data-reduction/) | [Open](https://hilmansw.github.io/modul/en/data-mining/data-reduction/) |
| 6 | Konsep dan Alur Kerja Klasifikasi | 6 | [Buka](https://hilmansw.github.io/modul/data-mining/konsep-klasifikasi/) | [Open](https://hilmansw.github.io/modul/en/data-mining/konsep-klasifikasi/) |
| 7 | Implementasi Algoritma Klasifikasi | 7 | [Buka](https://hilmansw.github.io/modul/data-mining/implementasi-klasifikasi/) | [Open](https://hilmansw.github.io/modul/en/data-mining/implementasi-klasifikasi/) |
| 8 | Konsep dan Proses Clustering | 9 | [Buka](https://hilmansw.github.io/modul/data-mining/konsep-clustering/) | [Open](https://hilmansw.github.io/modul/en/data-mining/konsep-clustering/) |
| 9 | Implementasi Algoritma Clustering | 10 | [Buka](https://hilmansw.github.io/modul/data-mining/implementasi-clustering/) | [Open](https://hilmansw.github.io/modul/en/data-mining/implementasi-clustering/) |
| 10 | Association Rule dan Apriori | 11 | [Buka](https://hilmansw.github.io/modul/data-mining/association-rule/) | [Open](https://hilmansw.github.io/modul/en/data-mining/association-rule/) |
| 11 | Evaluasi Kinerja Model | 12 | [Buka](https://hilmansw.github.io/modul/data-mining/evaluasi-model/) | [Open](https://hilmansw.github.io/modul/en/data-mining/evaluasi-model/) |
| 12 | Penerapan pada Studi Kasus | 13 | [Buka](https://hilmansw.github.io/modul/data-mining/studi-kasus/) | [Open](https://hilmansw.github.io/modul/en/data-mining/studi-kasus/) |
| 13 | Integrasi Tahapan Data Mining | 14 | [Buka](https://hilmansw.github.io/modul/data-mining/integrasi-tahapan/) | [Open](https://hilmansw.github.io/modul/en/data-mining/integrasi-tahapan/) |
| 14 | Laporan dan Presentasi Hasil | 15 | [Buka](https://hilmansw.github.io/modul/data-mining/laporan-presentasi/) | [Open](https://hilmansw.github.io/modul/en/data-mining/laporan-presentasi/) |

Halaman lain: [Quiz](https://hilmansw.github.io/modul/data-mining/quiz/) dan [RPS](https://hilmansw.github.io/modul/data-mining/rps/).

## Fitur

- Isi modul tersedia dalam bahasa Indonesia dan Inggris.
- Contoh kode Python ditampilkan bersama output-nya.
- Quiz mengacak soal dari modul yang dipilih, lalu menampilkan persentase benar dan salah setelah Submit.
- Mode terang dan gelap bisa diganti lewat tombol di header.
- Tata letak menyesuaikan HP, tablet, dan layar lebar.

## Keamanan isi

Isi modul dan soal quiz dienkripsi dengan AES-256-GCM. Kuncinya diturunkan dari password kelas dan password modul dengan PBKDF2, dan isinya baru dibuka di browser pengunjung. Password tidak disimpan di repositori ini.

## Teknologi

| Teknologi | Versi | Kegunaan |
| --- | --- | --- |
| Next.js | 16.5 | Kerangka situs, diekspor menjadi HTML statis |
| React | 19.3 | Komponen antarmuka |
| TypeScript | 6.0 | Pemeriksaan tipe |
| Tailwind CSS | 4.3 | Gaya tampilan |
| Framer Motion | 15.0 | Animasi |
| lottie-web | 5.13 | Animasi Lottie di beranda |
| KaTeX | 0.16 | Rumus matematika |
| Heroicons | 2.2 | Ikon |

## Isi repositori

Repositori ini hanya berisi hasil build. Kode sumber dan materi aslinya tidak ada di sini. Perubahan langsung pada berkas di sini akan tertimpa saat situs diterbitkan lagi.

| Path | Isi |
| --- | --- |
| `index.html`, `data-mining/` | Halaman bahasa Indonesia |
| `en/` | Halaman bahasa Inggris |
| `404.html` | Halaman saat alamat tidak ditemukan |
| `_next/` | JavaScript, CSS, dan font hasil build |
| `.nojekyll` | Membuat GitHub Pages ikut menyajikan folder `_next/`. Jangan dihapus. |

Situs diterbitkan dengan GitHub Pages dari branch `main`, folder root.

## Kontak

Modul ini disusun dan dikelola oleh Hilman Singgih Wicaksana. Untuk pertanyaan tentang isinya, silakan hubungi lewat [halaman kontak](https://hilmansw.github.io/#contact).
