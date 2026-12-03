<?php
class ImagePathResolver {
    private const BASE_PREFIX = 'simobile';
    private const ALLOWED_TYPES = ['profile', 'product'];
    private const MAX_FILE_SIZE = 5242880; // 5 MB

    /**
     * Mengembalikan path folder fisik, path file fisik, dan path database
     * untuk tipe gambar 'profile' atau 'product'.
     *
     * Contoh hasil (type = 'profile', id = 1):
     * - disk_dir  : <__DIR__>/assets/profile
     * - disk_path : <__DIR__>/assets/profile/1.jpg
     * - db_path   : simobile/assets/profile/1.jpg
     *
     * Contoh hasil (type = 'product', id = 1):
     * - disk_dir  : <__DIR__>/assets/product
     * - disk_path : <__DIR__>/assets/product/1.jpg
     * - db_path   : simobile/assets/product/1.jpg
     */
    public static function getPaths(string $type, int $id): array {
        if (!in_array($type, self::ALLOWED_TYPES, true)) {
            throw new InvalidArgumentException("Tipe gambar tidak didukung: $type");
        }
        if ($id <= 0) {
            throw new InvalidArgumentException("ID gambar harus berupa angka bulat positif");
        }

        $relativeAssetPath = "assets/{$type}/{$id}.jpg";

        return [
            "disk_dir" => __DIR__ . "/assets/{$type}",
            "disk_path" => __DIR__ . "/{$relativeAssetPath}",
            "db_path" => self::BASE_PREFIX . "/{$relativeAssetPath}"
        ];
    }

    public static function getProfilePaths(int $userId): array {
        return self::getPaths('profile', $userId);
    }

    public static function getProductPaths(int $productId): array {
        return self::getPaths('product', $productId);
    }

    /**
     * Mendekode gambar base64 (dengan atau tanpa prefix data:image/...;base64,)
     * lalu menyimpannya ke simobile/assets/{type}/{id}.jpg.
     */
    public static function saveBase64Image(string $base64Input, string $type, int $id): array {
        $raw = trim($base64Input);
        if ($raw === '') {
            return ["error" => "Data base_64 tidak boleh kosong", "status" => 400];
        }

        // Hapus prefix data URI jika ada (misal data:image/png;base64, atau data:image/jpeg;base64,)
        if (preg_match('/^data:image\/[a-zA-Z0-9.+-]+;base64,(.*)$/s', $raw, $matches)) {
            $raw = $matches[1];
        }

        // Pulihkan spasi menjadi '+' (antisipasi jika x-www-form-urlencoded tidak meng-encode '+')
        $cleanBase64 = preg_replace('/\r|\n/', '', $raw);
        $cleanBase64 = str_replace(' ', '+', $cleanBase64);

        $binary = base64_decode($cleanBase64, true);
        if ($binary === false || $binary === '') {
            return ["error" => "Format base_64 tidak valid", "status" => 400];
        }

        if (strlen($binary) > self::MAX_FILE_SIZE) {
            return ["error" => "Ukuran gambar melebihi batas maksimal 5 MB", "status" => 400];
        }

        // Validasi bahwa hasil decode benar-benar file gambar yang valid
        if (@getimagesizefromstring($binary) === false) {
            return ["error" => "Data base_64 bukan gambar yang valid", "status" => 400];
        }

        $paths = self::getPaths($type, $id);

        if (!is_dir($paths['disk_dir'])) {
            if (!@mkdir($paths['disk_dir'], 0755, true) && !is_dir($paths['disk_dir'])) {
                return ["error" => "Gagal membuat direktori penyimpanan gambar", "status" => 500];
            }
        }

        $saved = false;

        // Jika ekstensi GD tersedia, konversi rapi ke format JPEG (.jpg)
        if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
            $srcImg = @imagecreatefromstring($binary);
            if ($srcImg !== false) {
                $width = imagesx($srcImg);
                $height = imagesy($srcImg);
                $jpgImg = imagecreatetruecolor($width, $height);
                // Isi latar putih untuk gambar transparan (PNG/WebP) sebelum disimpan sebagai JPG
                $white = imagecolorallocate($jpgImg, 255, 255, 255);
                imagefill($jpgImg, 0, 0, $white);
                imagecopy($jpgImg, $srcImg, 0, 0, 0, 0, $width, $height);

                $saved = @imagejpeg($jpgImg, $paths['disk_path'], 85);
                unset($jpgImg, $srcImg);
            }
        }

        // Fallback jika GD tidak terpasang: tulis byte gambar langsung ke file
        if (!$saved) {
            $written = @file_put_contents($paths['disk_path'], $binary);
            $saved = ($written !== false);
        }

        if (!$saved) {
            return ["error" => "Gagal menyimpan file gambar ke server (periksa permission folder assets)", "status" => 500];
        }

        return [
            "db_path" => $paths['db_path'],
            "disk_path" => $paths['disk_path'],
            "url" => self::resolveUrl($paths['db_path'], 'local')
        ];
    }

    /**
     * Mengubah path gambar dari database menjadi URL penuh yang siap dipakai di frontend.
     * - url_type = 'external' -> dikembalikan apa adanya
     * - url_type = 'local'    -> diubah menjadi http(s)://<HOST>/simobile/assets/...
     */
    public static function resolveUrl(?string $storedPath, string $urlType = 'external'): string {
        $path = trim((string) $storedPath);
        if ($path === '') {
            return '';
        }

        if ($urlType === 'external' || preg_match('/^(https?:\/\/|data:)/i', $path)) {
            return $path;
        }

        $normalized = ltrim($path, '/');

        // Buang query string lama (misal ?v=...) agar tidak dobel
        $queryPos = strpos($normalized, '?');
        if ($queryPos !== false) {
            $normalized = substr($normalized, 0, $queryPos);
        }

        // Jika path belum diawali 'simobile/', tambahkan prefix 'simobile/'
        if (strpos($normalized, self::BASE_PREFIX . '/') !== 0) {
            $normalized = self::BASE_PREFIX . '/' . $normalized;
        }

        // Cache busting otomatis berdasarkan waktu modifikasi file terakhir di disk (?v=<filemtime>)
        $relativePath = substr($normalized, strlen(self::BASE_PREFIX) + 1);
        $diskPath = __DIR__ . '/' . $relativePath;
        $cacheBuster = '';
        clearstatcache(true, $diskPath);
        if (is_file($diskPath)) {
            $mtime = @filemtime($diskPath);
            if ($mtime !== false) {
                $cacheBuster = '?v=' . $mtime;
            }
        }

        if (!empty($_SERVER['HTTP_HOST'])) {
            $isHttps = (
                (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
                (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https') ||
                (isset($_SERVER['SERVER_PORT']) && (int) $_SERVER['SERVER_PORT'] === 443)
            );
            $scheme = $isHttps ? 'https' : 'http';
            return "{$scheme}://{$_SERVER['HTTP_HOST']}/{$normalized}{$cacheBuster}";
        }

        return "/{$normalized}{$cacheBuster}";
    }

    public static function resolveProfileUrl(?string $storedPath, string $urlType = 'external', ?int $userId = null): string {
        $path = trim((string) $storedPath);
        if ($urlType === 'local' && $path === '' && $userId !== null && $userId > 0) {
            $path = self::getProfilePaths($userId)['db_path'];
        }
        return self::resolveUrl($path, $urlType);
    }

    public static function resolveProductUrl(?string $storedPath, string $urlType = 'external', ?int $productId = null): string {
        $path = trim((string) $storedPath);
        if ($urlType === 'local' && $path === '' && $productId !== null && $productId > 0) {
            $path = self::getProductPaths($productId)['db_path'];
        }
        return self::resolveUrl($path, $urlType);
    }

    /**
     * Menormalisasi path sebelum disimpan ke database:
     * Jika url_type = 'local' dan frontend mengirim ulang full URL (http://host/simobile/assets/...),
     * strip scheme+host agar kolom DB tetap bersih berformat 'simobile/assets/...'.
     */
    public static function normalizeToDbPath(?string $inputPath, string $urlType = 'external'): string {
        $path = trim((string) $inputPath);
        if ($path === '' || $urlType !== 'local') {
            return $path;
        }

        if (preg_match('#^https?://[^/]+/(.*)$#i', $path, $matches)) {
            $path = $matches[1];
        }

        // Hapus query string cache-busting (?v=...) sebelum disimpan ke database
        $queryPos = strpos($path, '?');
        if ($queryPos !== false) {
            $path = substr($path, 0, $queryPos);
        }

        $path = ltrim($path, '/');
        if (strpos($path, self::BASE_PREFIX . '/') !== 0) {
            $path = self::BASE_PREFIX . '/' . $path;
        }

        return $path;
    }
}
?>
