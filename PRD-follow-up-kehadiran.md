# PRD: Aplikasi Follow Up Kehadiran via WhatsApp

## 1. Ringkasan

Aplikasi web sederhana untuk admin tunggal yang perlu mengelola dan memfollow-up kehadiran undangan acara. Admin dapat mendata undangan dan mengirim pesan WhatsApp berisikan link konfirmasi RSVP ke kontak. Tamu yang membuka link tersebut dapat mengisi form konfirmasi (nama, jumlah orang, status hadir) secara mandiri.
Selain itu, data kehadiran otomatis ter-update di dashboard admin, yang juga dilengkapi fitur sorting dan cetak ke PDF.

Aplikasi TIDAK mengirim pesan WhatsApp secara otomatis. Aplikasi membuka link `wa.me` dengan pesan yang sudah terisi (pre-filled), lalu admin yang menekan tombol kirim di WhatsApp itu sendiri. Ini konsep "Click to Chat", bukan blast otomatis.

## 2. Masalah yang diselesaikan

- Admin punya daftar kontak yang panjang (puluhan-ratusan orang) yang perlu dihubungi satu per satu untuk konfirmasi kehadiran acara.
- Tanpa sistem, admin sulit melacak siapa yang sudah dihubungi dan siapa yang belum, serta siapa yang sudah konfirmasi hadir/tidak.
- Mengetik ulang pesan yang sama berkali-kali memakan waktu dan rawan typo nama.

## 3. Tujuan (goals)

- Admin bisa menambah kontak satu per satu ATAU import banyak sekaligus (paste dari Excel/Sheets).
- Admin bisa kirim pesan WhatsApp ke satu kontak dengan satu klik, dengan nama dan link RSVP otomatis terisi di template pesan.
- Tamu undangan dapat mengisi jumlah orang dan status konfirmasi secara mandiri lewat link RSVP.
- Status kirim (belum/sudah) otomatis ter-update saat tombol kirim WA diklik.
- Admin bisa update status kehadiran secara manual atau melihatnya terupdate otomatis saat tamu mengisi RSVP.
- Admin bisa melihat data yang sudah disortir (misal berdasar nama, status kehadiran) dan mencetaknya menjadi PDF.
- Data tersimpan di cloud (Firebase Firestore) sehingga bisa diakses dari device manapun, tidak hilang saat ganti browser/laptop.

## 4. Non-goals (di luar scope, JANGAN dikerjakan)

- TIDAK ada pengiriman WhatsApp otomatis/bulk (WhatsApp Business API, Twilio, dsb). Semua tetap manual via `wa.me` link.
- TIDAK ada sistem login/autentikasi admin di versi ini. Aplikasi diasumsikan dipakai oleh satu admin terpercaya dan tidak dipublikasikan luas.
- TIDAK ada role/multi-user permission.
- TIDAK ada notifikasi push atau reminder otomatis.
- TIDAK perlu integrasi kalender atau sistem RSVP form terpisah.

## 5. Target pengguna

Satu admin (pemilik acara/kegiatan) yang mengelola daftar tamu/kontak dan follow up kehadiran secara manual lewat WhatsApp pribadi.

## 6. Tech stack

- **Frontend**: HTML, CSS, JavaScript vanilla (tidak perlu framework kecuali ada alasan kuat).
- **Database**: Firebase Firestore.
- **Hosting**: bebas — bisa Firebase Hosting, atau dijalankan lokal dari file. (Catatan untuk AI coding: tanyakan preferensi hosting jika belum jelas, jangan asumsikan.)
- **Autentikasi**: tidak ada di versi ini (lihat Non-goals).
- Firebase config (apiKey, projectId, dst) akan disediakan lewat file environment/config terpisah — jangan hardcode nilai dummy, gunakan placeholder yang jelas.

## 7. Struktur data (Firestore)

Collection: `contacts`

| Field | Tipe | Keterangan |
|---|---|---|
| `nama` | string | Nama kontak |
| `nohp` | string | Nomor HP format `62xxxxxxxxxx` (tanpa spasi/simbol) |
| `statusKirim` | string | `"belum"` atau `"sudah"` |
| `statusHadir` | string | `"belum"`, `"hadir"`, atau `"tidak"` |
| `jumlahOrang` | number | Jumlah orang yang akan hadir (diisi via form RSVP) |
| `createdAt` | timestamp | Waktu kontak ditambahkan |
| `updatedAt` | timestamp | Waktu terakhir status diubah |

Aturan normalisasi nomor HP: jika input diawali `0`, ganti jadi `62`. Jika diawali `8`, tambahkan `62` di depan. Simpan hasil akhir tanpa karakter selain angka.

## 8. Fitur detail

### 8.1 Template pesan
- Satu kotak teks untuk template pesan, mendukung placeholder `{nama}` dan `{link}`.
- Template disimpan (tersimpan di Firestore atau minimal persist di sesi admin) supaya tidak perlu diketik ulang tiap buka aplikasi.
- Preview otomatis menampilkan contoh hasil template dengan nama dummy dan link RSVP.

### 8.2 Tambah kontak satuan
- Form input: Nama, No. HP.
- Validasi: kedua field wajib diisi sebelum submit.
- Setelah submit, kontak baru masuk ke database dengan `statusKirim: "belum"` dan `statusHadir: "belum"`.

### 8.3 Import banyak kontak (bulk paste)
- Kotak textarea untuk paste data multi-baris, format: `Nama [tab/koma] No. HP` per baris (memudahkan copy-paste dari Excel/Sheets).
- Parsing per baris, pisahkan berdasarkan tab atau koma.
- Baris yang tidak valid (kolom kurang dari 2, nama/nomor kosong) dilewati, dan jumlah baris yang berhasil vs dilewati ditampilkan ke admin.
- Semua kontak yang valid ditambahkan ke database sekaligus.

### 8.4 Daftar kontak (tabel utama)
- Menampilkan semua kontak dengan kolom: Nama, No. HP, Status Kirim (badge), Status Kehadiran (dropdown), Jumlah Orang, tombol Kirim WA, tombol Hapus.
- Tabel mendukung sorting berdasarkan header (klik header Nama, No HP, Status WA, Kehadiran, atau Jumlah Orang).
- Urutan default: kontak dengan status "belum dikirim" tampil di atas.
- Pencarian berdasarkan nama atau nomor HP.
- Filter berdasarkan status kirim (semua / belum / sudah).

### 8.5 Kirim WA
- Tombol "Kirim WA" per baris membuka tab baru ke `https://wa.me/{nohp}?text={pesan_terisi}` (pesan di-encode dengan benar, termasuk `{link}` RSVP yang memuat ID unik kontak `?id={id}`).
- Setelah tombol diklik, `statusKirim` otomatis berubah jadi `"sudah"` dan tersimpan ke Firestore.

### 8.6 Update status kehadiran
- Tamu membuka link RSVP unik mereka dan mengisi form (nama, jumlah orang, hadir/tidak). Data ini otomatis mengupdate `statusHadir` dan `jumlahOrang` mereka di database.
- Admin juga tetap memiliki dropdown per baris untuk mengubah `statusHadir` secara manual bila diperlukan.
- Perubahan langsung tersimpan ke Firestore begitu form disubmit atau dropdown diubah.

### 8.7 Statistik ringkas
- Tampilkan jumlah: total kontak, jumlah sudah dikirim, jumlah hadir, jumlah tidak hadir.
- Progress bar visual untuk rasio "sudah dikirim" terhadap total kontak.

### 8.8 Export CSV & Print PDF
- Tombol export mengunduh seluruh data kontak (nama, no HP, status kirim, status kehadiran, jumlah orang) sebagai file CSV, sebagai backup manual.
- Tombol Print PDF menggunakan fitur cetak bawaan browser (`window.print()`) yang dipoles dengan CSS `@media print` sehingga tercetak rapi layaknya PDF dokumen.

### 8.9 Hapus kontak
- Tombol hapus per baris, dengan konfirmasi sebelum benar-benar menghapus dari Firestore.

## 9. Bahasa & UI

- Semua teks antarmuka menggunakan Bahasa Indonesia.
- Desain bersih, fungsional, tidak perlu branding kompleks — prioritas kemudahan pakai untuk admin non-teknis.
- Harus responsif dan bisa dipakai dari HP (karena admin kemungkinan mengecek dari HP saat menunggu balasan WA).

## 10. Kriteria selesai (acceptance criteria)

- [ ] Admin bisa menambah 1 kontak lewat form dan langsung muncul di tabel.
- [ ] Admin bisa paste multi-baris data dan semua kontak valid masuk ke tabel sekaligus.
- [ ] Klik "Kirim WA" membuka WhatsApp dengan nomor dan pesan yang benar (tersisip nama & link RSVP unik), dan status kirim berubah jadi "sudah".
- [ ] Tamu bisa mengisi form RSVP lewat link, dan data (kehadiran & jumlah orang) otomatis masuk ke dashboard admin.
- [ ] Admin bisa klik header tabel untuk melakukan sorting data.
- [ ] Perubahan status kehadiran tersimpan dan tetap ada setelah refresh halaman.
- [ ] Data kontak tetap ada walau aplikasi dibuka dari device/browser yang berbeda (karena tersimpan di Firestore, bukan localStorage).
- [ ] Statistik dan progress bar menampilkan angka yang benar dan update real-time saat status berubah.
- [ ] Export CSV dan Print PDF bekerja dengan baik dan rapi.

## 11. Catatan tambahan untuk AI coding assistant

- Jangan menambahkan fitur autentikasi/login kecuali diminta eksplisit — ini di luar scope versi ini.
- Jangan mengganti konsep "Click to Chat" (`wa.me`) dengan API pengiriman WhatsApp otomatis dalam bentuk apapun.
- Jika ada ambiguitas soal hosting atau struktur file, tanyakan dulu ke user, jangan berasumsi.
- Pastikan format nomor HP dinormalisasi sebelum disimpan ke database (lihat bagian 7), supaya link `wa.me` selalu valid.
