# PesanNasi

Aplikasi pemesanan nasi berbahasa Indonesia dalam format PWA (web app yang dapat dipasang dari browser Android).

## Fitur

- Form nama lengkap dan tanggal pesanan.
- Nasi Pagi, Nasi Siang, dan Nasi Malam; pilih lauk Ikan, Ayam, atau Telur, lalu isi jumlah porsi.
- Panel penerima pesanan dengan filter tanggal.
- Penyimpanan lokal di browser dan akses dasar saat offline setelah aplikasi dibuka pertama kali.

## Menjalankan dan memasang di Android

PWA harus disajikan melalui HTTPS agar dapat dipasang. Unggah seluruh isi folder ini ke hosting web statis ber-HTTPS, buka alamatnya di Chrome Android, lalu pilih **Pasang aplikasi** (atau menu Chrome → **Tambahkan ke layar utama**). Tombol pasang di halaman muncul saat Chrome menawarkan pemasangan.

Untuk mencoba di komputer, jalankan server web lokal pada folder ini dan buka dari browser. Membuka `index.html` langsung lewat `file://` tidak mengaktifkan service worker atau pemasangan PWA.

## Penyimpanan pesanan

Pesanan saat ini disimpan di `localStorage` perangkat/browser yang digunakan. Karena itu, panel admin hanya menampilkan pesanan yang dibuat di browser yang sama. Agar pesanan pelanggan otomatis terkumpul pada perangkat admin, aplikasi perlu dihubungkan ke backend/database bersama dan diberi akses online.
