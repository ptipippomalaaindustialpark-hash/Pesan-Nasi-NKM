# PesanNasi NKM

Aplikasi pemesanan nasi PWA dengan Firebase Realtime Database. Pelanggan dapat mengirim pesanan tanpa login; panel admin memerlukan akun Firebase Authentication yang UID-nya diizinkan oleh Database Rules.

## Konfigurasi Firebase

1. Di Firebase Console, buka **Authentication → Sign-in method** dan aktifkan **Email/Password**.
2. Buat akun admin melalui **Authentication → Users**. Jangan membuat halaman pendaftaran admin publik.
3. Web App `PesanNasi-NKM Web` sudah didaftarkan. Web API Key-nya sudah dimasukkan ke `app.js`. Setelah membuat user admin, salin UID akun tersebut dari daftar Users.
4. Di `app.js`, ganti `GANTI_DENGAN_UID_ADMIN_FIREBASE` dengan UID akun admin.
5. Di `firebase.database.rules.json`, ganti setiap `GANTI_DENGAN_UID_ADMIN_FIREBASE` dengan UID admin yang sama.
6. Buka **Realtime Database → Rules**, tempel isi berkas `firebase.database.rules.json`, lalu **Publish**. Setelah rules dipasang, pembacaan data hanya diizinkan untuk UID admin. Pelanggan tanpa login hanya dapat menambahkan pesanan baru; mereka tidak dapat membaca, mengedit, atau menghapus pesanan.
7. Unggah pembaruan `app.js`, `index.html`, `style.css`, `admin.css`, `sw.js`, dan `firebase.database.rules.json` ke repository/hosting Anda. Firebase Rules dipasang terpisah di Firebase Console; file Rules di repository tidak otomatis mengubah Firebase.

Web API Key Firebase memang terlihat di aplikasi web. Jangan pernah menaruh kata sandi admin atau service account key di repository. Perlindungan akses data dilakukan oleh Authentication dan Realtime Database Rules.

## Panel admin

Pilih **Lihat halaman admin**, lalu login memakai email dan kata sandi akun Firebase admin yang UID-nya sudah dikonfigurasi. Sesi admin dipulihkan setelah reload pada tab browser yang sama; pilih **Logout** untuk menghapus sesi. Admin dapat menyaring berdasarkan tanggal, mengubah nama/tanggal/menu/porsi, atau menghapus pesanan. Aplikasi meminta konfirmasi sebelum menghapus. Perubahan langsung dikirim ke Realtime Database.

Jika muncul pesan akses ditolak, cocokkan UID admin dalam `app.js` dengan UID di Database Rules dan periksa bahwa Rules sudah dipublikasikan. Pengguna yang tidak login tidak akan dapat membaca daftar pesanan sekalipun mereka mengetahui URL database.
