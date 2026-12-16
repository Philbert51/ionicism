import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, timeout } from 'rxjs';

// satu instance dipakai bersama oleh semua halaman, mengelola data produk dan kategori melalui backend PHP API
@Service()
export class ProductService {
  // instance HttpClient untuk memanggil endpoint produk, kategori, dan cek koneksi di PHP API
  private http = inject(HttpClient);
  // daftar kategori yang diambil dari server, dipakai untuk menampilkan nama kategori di daftar produk dan di form tambah/ubah produk
  kategori: any[] = [];
  // daftar produk yang diambil dari server, dipakai untuk menampilkan daftar produk di halaman produk
  product: any[] = [];

  // mengambil seluruh daftar kategori dari server melalui get_category.php
  getAllCategory(): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_category.php',
    );
  }

  // mengambil seluruh daftar produk dari server melalui get_product.php
  getAllProduct(): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_product.php',
    );
  }

  // mengecek ketersediaan koneksi ke server melalui cek_koneksi.php dengan batas waktu tunggu (timeout) 5 detik
  cekKoneksi(): Observable<any> {
    return this.http
      .get(
        'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/cek_koneksi.php',
      )
      .pipe(timeout(5000));
  }

  // // mengambil id produk terakhir, atau 0 kalau belum ada produk
  // getLastProductId(): number {
  //   if (this.product.length === 0) {
  //     return 0; // Jika tidak ada produk, kembalikan 0 sebagai ID terakhir
  //   }

  //   // produk terakhir punya id tertinggi karena produk hanya ditandai terhapus dan tidak dibuang dari daftar
  //   return this.product[this.product.length - 1].id;
  // }

  // menambahkan produk baru ke server melalui create_product.php
  addProduct(
    p_name: string,
    p_description: string,
    p_stock: number,
    p_sellingPrice: number,
    p_purchasePrice: number,
    p_imageUrl: string,
    p_kategori: number,
    p_urlType: string = 'external',
  ): Observable<any> {
    // siapkan header dan body form-urlencoded untuk request POST
    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    const body = new URLSearchParams();

    // bersihkan spasi berlebih pada input teks dan gambar
    const name = (p_name ?? '').trim();
    const description = (p_description ?? '').trim();
    const image = (p_imageUrl ?? '').trim();
    // Jika pilih 'local' (Camera) tapi tidak ada foto yang diambil, fallback ke 'external' (URL)
    const urlType =
      p_urlType === 'local' && image !== '' ? 'local' : 'external';

    body.set('name', name);
    body.set('description', description);
    body.set('stock', String(p_stock ?? 0));

    // hanya kirim field angka (harga jual, harga beli, kategori) jika nilainya valid (bukan null/undefined/NaN)
    if (
      p_sellingPrice !== null &&
      p_sellingPrice !== undefined &&
      !Number.isNaN(Number(p_sellingPrice))
    ) {
      body.set('sellingPrice', String(p_sellingPrice));
    }
    if (
      p_purchasePrice !== null &&
      p_purchasePrice !== undefined &&
      !Number.isNaN(Number(p_purchasePrice))
    ) {
      body.set('purchasePrice', String(p_purchasePrice));
    }
    if (
      p_kategori !== null &&
      p_kategori !== undefined &&
      !Number.isNaN(Number(p_kategori))
    ) {
      body.set('kategori', String(p_kategori));
    }

    body.set('urlType', urlType);

    // kirim data gambar sebagai base_64 jika dari kamera (local), atau sebagai imageUrl jika URL eksternal
    if (urlType === 'local') {
      body.set('base_64', image);
    } else {
      body.set('imageUrl', image);
    }

    // kirim data produk baru ke server
    return this.http.post(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/create_product.php',
      body.toString(),
      { headers },
    );
  }

  // menghitung produk yang belum ditandai terhapus
  getNotDeletedProductCount(): number {
    let count = 0; // jumlah produk yang masih aktif, mulai dari nol
    for (let i = 0; i < this.product.length; i++) {
      // hanya produk yang belum terhapus yang dihitung
      if (this.product[i].isDeleted === false) {
        count++;
      }
    }
    return count;
  }

  // getNotDeletedProductList(): any[] {
  //   let notDeletedProducts: any[] = [];
  //   for (let i = 0; i < this.product.length; i++) {
  //     if (this.product[i].isDeleted === false) {
  //       notDeletedProducts.push(this.product[i]);
  //     }
  //   }
  //   return notDeletedProducts;
  // }

  // mencari satu produk berdasarkan id dari daftar produk yang tersimpan di memori (this.product)
  getProductById(id: number) {
    for (let i in this.product) {
      // perbandingan longgar, jadi id berupa string dari route tetap cocok dengan id berupa angka
      if (this.product[i].id == id) {
        return this.product[i];
      }
    }
    //return this.http.get("https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_product.php?id="+id);

    // tidak ada produk dengan id ini, jadi pemanggil harus siap menerima null
    return null;
  }

  // mengubah data satu produk berdasarkan id ke server melalui update_product.php
  updateProduct(
    id: number,
    p_name: string,
    p_description: string,
    p_stock: number,
    p_sellingPrice: number,
    p_purchasePrice: number,
    p_imageUrl: string,
    p_kategori: number,
    p_urlType: string = 'external',
  ): Observable<any> {
    // logika lama (memori lokal): cari produk dengan id yang sama lalu ubah langsung di array
    // for (let i = 0; i < this.product.length; i++) {
    //   if (this.product[i].id == id) {
    //     // timpa setiap field produk dengan nilai baru dari form
    //     this.product[i].name = p_name;
    //     this.product[i].description = p_description;
    //     this.product[i].stock = p_stock;
    //     this.product[i].sellingPrice = p_sellingPrice;
    //     this.product[i].purchasePrice = p_purchasePrice;
    //     this.product[i].imageUrl = p_imageUrl;
    //     this.product[i].kategori = p_kategori;

    //     // berhenti setelah produk ditemukan dan diubah
    //     break;
    //   }
    // }
    // siapkan header dan body form-urlencoded untuk request POST
    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    const body = new URLSearchParams();

    // bersihkan spasi pada input teks dan deteksi apakah foto berupa upload Base64 baru atau foto lokal lama di server
    const name = (p_name ?? '').trim();
    const description = (p_description ?? '').trim();
    const image = (p_imageUrl ?? '').trim();
    const isBase64Upload =
      p_urlType === 'local' && image.startsWith('data:image/');
    const isExistingLocal =
      p_urlType === 'local' && !isBase64Upload && image !== '';
    // Jika pilih 'local' (Camera) tapi tidak ada foto baru maupun foto lokal lama, fallback ke 'external' (URL)
    const urlType =
      isBase64Upload || isExistingLocal ? 'local' : 'external';
    body.set('id', id.toString());
    body.set('name', name);
    body.set('description', description);
    body.set('stock', String(p_stock ?? 0));

    // hanya kirim field angka (harga jual, harga beli, kategori) jika nilainya valid (bukan null/undefined/NaN)
    if (
      p_sellingPrice !== null &&
      p_sellingPrice !== undefined &&
      !Number.isNaN(Number(p_sellingPrice))
    ) {
      body.set('sellingPrice', String(p_sellingPrice));
    }
    if (
      p_purchasePrice !== null &&
      p_purchasePrice !== undefined &&
      !Number.isNaN(Number(p_purchasePrice))
    ) {
      body.set('purchasePrice', String(p_purchasePrice));
    }
    if (
      p_kategori !== null &&
      p_kategori !== undefined &&
      !Number.isNaN(Number(p_kategori))
    ) {
      body.set('kategori', String(p_kategori));
    }

    body.set('urlType', urlType);

    // kirim base_64 jika ada upload foto kamera baru, selain itu kirim imageUrl
    if (isBase64Upload) {
      body.set('base_64', image);
    } else {
      // Untuk 'external' maupun mempertahankan foto 'local' yang sudah ada di server
      body.set('imageUrl', image);
    }

    console.log(body.toString()); // debug: cetak isi body ke konsol untuk memeriksa data yang dikirim

    // kirim pembaruan produk ke server
    return this.http.post(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/update_product.php',
      body.toString(),
      { headers },
    );
  }

  // mencari produk yang namanya cocok dengan teks pencarian, tanpa membedakan huruf besar dan kecil
  searchProduct(searchQuery: string): any[] {
    let tempProducts: any[] = []; // hasil pencarian, diisi produk yang cocok

    // peringatan: teks pencarian dibaca sebagai regex, jadi tanda khusus seperti kurung bisa menyebabkan error
    const regexCari = new RegExp(searchQuery, 'i');

    // periksa semua produk, termasuk yang sudah terhapus
    for (let product of this.product) {
      // ambil produk kalau namanya cocok

      if (regexCari.test(product.name)) {
        tempProducts.push(product);
      }
    }
    return tempProducts;
  }

  // menghapus produk (soft delete di server melalui delete_product.php) agar riwayat transaksi lama tetap bisa menampilkan produk ini
  deleteProduct(id: number) {
    // logika lama (memori lokal): hanya menandai isDeleted = true pada array lokal
    // for (let i = 0; i < this.product.length; i++) {
    //   if (this.product[i].id == id) {
    //     // hanya diberi tanda terhapus, produk tidak dibuang dari daftar
    //     this.product[i].isDeleted = true;
    //     break;
    //   }
    // }

    // susun header dan body form-urlencoded berisi id produk yang akan dihapus
    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    const body = new URLSearchParams();
    body.set('id', id.toString());
    const urlEncodedData = body.toString();

    return this.http.post(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/delete_product.php',
      urlEncodedData,
      { headers },
    );
  }

  // mengambil nama kategori dari id kategori, atau teks kosong kalau tidak ketemu
  getCategoryNameById(id: number): string {
    for (let i = 0; i < this.kategori.length; i++) {
      if (this.kategori[i].id == id) {
        return this.kategori[i].name;
      }
    }
    return '';
  }
}
