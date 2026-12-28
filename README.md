# Pet Care

Aplikasi mobile untuk pemilik hewan peliharaan yang dilengkapi dengan fitur pendaftaran akun, pengelolaan sesi login yang aman, serta daftar hewan peliharaan pribadi setiap pengguna yang disimpan menggunakan Supabase.

## Persiapan

1. Instal seluruh package yang dibutuhkan dengan menjalankan `npm install`.
2. Salin file `.env.example` menjadi `.env`, kemudian isi `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` sesuai dengan konfigurasi proyek Supabase. Publishable key digunakan untuk aplikasi client. Jangan pernah memasukkan service-role key ke dalam file ini.
3. Buka SQL Editor di Supabase, kemudian jalankan file `supabase/schema.sql`, dilanjutkan dengan `supabase/migrate-catalog-pets.sql` untuk membuat katalog contoh hewan peliharaan global, memindahkan data contoh lama dari masing-masing akun, dan menerapkan Row Level Security (RLS).
4. Jalankan `supabase/migrate-admin-reminders.sql` untuk menambahkan direktori hewan peliharaan Admin Global yang terlindungi, pengingat umum, kebijakan target penerima, dan antrean pengiriman notifikasi.
5. Jalankan aplikasi menggunakan Expo Go dengan perintah `npx expo start --go`.

Aplikasi ini mendukung fitur pendaftaran dan login menggunakan email, pemulihan sesi login secara otomatis, logout, protected routes, serta operasi tambah, baca, ubah, dan hapus (CRUD) data hewan peliharaan pribadi.

RLS membatasi setiap pengguna agar hanya dapat mengakses data hewan peliharaan miliknya sendiri. Pengguna yang sudah login dapat membaca katalog contoh hewan peliharaan bersama, sedangkan hanya pengguna dengan role `admin` yang dapat mengubah data katalog tersebut.

Fitur push notification dan demonstrasi SecureStore tersedia melalui halaman Profile.

Data profil hewan peliharaan dan foto yang diunggah disimpan di Supabase. Foto juga disimpan dalam cache lokal perangkat.

Pengingat perawatan pribadi disimpan secara lokal di masing-masing perangkat. Sementara itu, pengingat Admin Global disimpan secara terpisah di Supabase dan hanya dapat dilihat oleh pemilik hewan peliharaan yang dipilih sebagai penerima, atau pemilik hewan peliharaan yang terdaftar jika pengingat ditujukan untuk semua hewan peliharaan.

## Katalog Hewan Peliharaan Global dan Role Pengguna

Migrasi ini memindahkan data contoh Milo, Luna, dan Oyen yang sebelumnya tersimpan sebagai data pribadi di tabel `pets` ke tabel bersama `pet_catalog`.

Setelah itu, migrasi hanya menghapus data yang memiliki nilai `legacy_catalog_id` tidak kosong. Data hewan peliharaan pribadi milik pengguna tetap dipertahankan.

Migrasi ini aman untuk dijalankan kembali tanpa menyebabkan duplikasi atau menghapus data pribadi.

Setiap akun baru secara otomatis mendapatkan role `user`.

Untuk memberikan hak akses Global Admin kepada akun yang sudah terdaftar, jalankan perintah SQL berikut melalui Supabase SQL Editor. Ganti alamat email contoh dengan email akun yang sudah terdaftar:

```sql
UPDATE public.user_roles AS roles
SET role = 'admin'
FROM auth.users AS account
WHERE roles.user_id = account.id
  AND account.email = 'admin@example.com';
```

Global Admin memiliki hak untuk mengelola data pada tabel `pet_catalog`, tetapi tidak dapat membaca atau mengubah data pribadi milik pengguna lain pada tabel `pets` melalui API tabel biasa.

RPC `admin_list_pets()` hanya menyediakan akses ke direktori hewan peliharaan bagi akun yang telah diverifikasi sebagai Admin Global. RPC ini tidak memberikan hak akses tulis Admin terhadap tabel `pets`.

Jangan pernah memberikan Supabase service-role key atau secret API key kepada aplikasi mobile.

Untuk memeriksa data katalog dan role pengguna, jalankan perintah berikut:

```sql
SELECT id, name, type, age
FROM public.pet_catalog
ORDER BY name;

SELECT account.email, roles.role
FROM public.user_roles AS roles
JOIN auth.users AS account ON account.id = roles.user_id
ORDER BY account.email;
```

## Konfigurasi Supabase

1. Buat proyek baru di Supabase.
2. Salin Project URL dan publishable/anon key dari pengaturan API proyek Supabase.
3. Masukkan kedua nilai tersebut ke dalam file `.env`.
4. Jangan membagikan atau mengunggah file `.env` ke repository Git.

Setelah mengubah environment variables, jalankan ulang Expo dengan membersihkan cache menggunakan perintah:

```bash
npx expo start --go --clear
```

Pada pengaturan Supabase Authentication, sesuaikan konfigurasi konfirmasi email dengan kebutuhan proyek.

Jika fitur konfirmasi email diaktifkan, pengguna harus melakukan konfirmasi email terlebih dahulu sebelum dapat login ke aplikasi.

## Halaman Admin Global dan Pengingat Umum

Halaman utama Admin Global mengambil data hewan peliharaan pribadi yang telah terdaftar melalui RPC `admin_list_pets()`.

RPC tersebut memverifikasi role pengguna melalui tabel `user_roles` dan mengambil metadata `full_name` pemilik akun jika tersedia.

Operasi CRUD untuk katalog global tetap menggunakan tabel `pet_catalog`, sedangkan data hewan peliharaan pribadi tetap disimpan di tabel `pets`.

### Mengaktifkan Push Notification Terjadwal untuk Pengingat Umum

Untuk mengaktifkan pengiriman push notification otomatis pada pengingat umum, ikuti langkah-langkah berikut:

**1. Jalankan migrasi database**

Jalankan file `supabase/migrate-admin-reminders.sql` melalui Supabase SQL Editor.

File ini akan menambahkan:

- Tabel `admin_reminders`.
- Tabel `admin_reminder_targets`.
- Kebijakan pembacaan data untuk pengguna yang menjadi target pengingat.
- RPC untuk membuat, mengambil, dan menyelesaikan pengingat.

Migrasi ini tidak mengubah kebijakan CRUD hewan peliharaan pribadi maupun pengingat lokal pribadi.

**2. Deploy dispatcher**

Jalankan perintah berikut dari direktori utama repository:

```bash
supabase functions deploy dispatch-admin-reminders --no-verify-jwt --project-ref <project-ref>
```

Function ini menggunakan default **Secret API key** milik proyek untuk autentikasi komunikasi antarservice melalui handler `auth: "secret"` dari Supabase.

Key tersebut tidak disimpan di aplikasi mobile.

**3. Aktifkan ekstensi database**

Aktifkan `pg_cron` dan `pg_net` melalui menu:

**Supabase Dashboard > Database > Extensions**

Selanjutnya, buka file:

`supabase/schedule-admin-reminders.sql`

Ganti nilai berikut:

- `<project-ref>` dengan project reference Supabase.
- `<default-secret-api-key>` dengan default Secret API key dari menu **Supabase Settings > API Keys**.

Setelah itu, jalankan SQL tersebut satu kali melalui SQL Editor.

Konfigurasi ini akan menyimpan kedua nilai tersebut di Supabase Vault dan menjadwalkan dispatcher agar berjalan setiap satu menit.

**4. Daftarkan Expo Push Token**

Daftarkan Expo Push Token untuk setiap perangkat penerima melalui menu:

**Profile > Pengaturan Notifikasi**

Push notification jarak jauh memerlukan perangkat fisik serta development build atau production build.

Expo Go tidak mendukung pengiriman Android remote push notification.

### Cara Kerja Dispatcher Pengingat

Dispatcher akan melakukan beberapa proses berikut:

1. Mencari pengingat Admin yang sudah memasuki waktu pengiriman.
2. Menentukan pemilik hewan peliharaan berdasarkan data pada tabel `pets`.
3. Mengambil token notifikasi dari tabel `push_tokens`.
4. Mengirimkan notifikasi secara berkelompok melalui Expo Push Service.

Pengingat akan tetap muncul di aplikasi meskipun penerima tidak memiliki token notifikasi atau Expo menolak pengiriman push notification.

Status `sent` menunjukkan bahwa Expo telah menerima ticket pengiriman notifikasi. Status tersebut tidak menjamin bahwa sistem operasi berhasil menampilkan notifikasi pada setiap perangkat.

### Pengujian Push Notification

Halaman Push menyediakan fitur pengujian notifikasi dengan jeda waktu tertentu melalui function `send-push-test` yang telah diautentikasi.

Function ini hanya membaca token milik pengguna yang sedang login dan mengirimkan notifikasi ke Expo.

Pastikan default Secret API key terbaru yang digunakan sudah tersedia pada Edge Function melalui environment variable:

`SUPABASE_SECRET_KEY`

Jangan pernah menyimpan key tersebut di aplikasi mobile maupun repository Git.

Deploy function menggunakan perintah berikut dari direktori utama repository:

```bash
supabase functions deploy send-push-test --project-ref <project-ref>
```

Jika Expo menerima permintaan pengiriman notifikasi, aplikasi akan menampilkan Expo ticket ID.

Namun, ticket ID bukan bukti bahwa notifikasi sudah berhasil diterima oleh perangkat.

Untuk memastikan status pengiriman, periksa push receipt dan lihat apakah terdapat error dari penyedia layanan pengiriman notifikasi.
