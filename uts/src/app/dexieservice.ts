import { Service } from '@angular/core';
import Dexie from 'dexie';

// struktur data satu produk yang disimpan pada tabel IndexedDB lokal untuk kebutuhan cache offline
export interface myProduct{
    id: number, // id unik produk
    name: string, // nama produk
    description: string, // deskripsi singkat produk
    stock: number, // jumlah stok tersedia
    sellingPrice: number, // harga jual ke pelanggan
    purchasePrice: number, // harga beli / modal
    imageUrl: string, // alamat gambar atau path foto lokal produk
    kategori: number, // id kategori produk
    urlType: string, // jenis sumber gambar ('local' atau 'external')

    isDeleted: boolean // penanda apakah produk sudah dihapus (soft delete)

}

// service penyimpanan lokal berbasis IndexedDB (Dexie) untuk menyimpan cache daftar produk saat offline
@Service()
export class Dexieservice extends Dexie{
    // referensi tabel IndexedDB 'myProducts' dengan tipe entitas myProduct dan primary key bertipe number
    myProducts: Dexie.Table<myProduct, number>;

    // menginisialisasi database IndexedDB bernama 'myDatabase' beserta skema tabelnya
    constructor(){
        super("myDatabase");
        // mendefinisikan skema versi 1 dengan tabel myProducts (id auto-increment dan indeks kolom name)
        this.version(1).stores({
            myProducts: '++id, name',
        });
        // menghubungkan properti myProducts ke tabel 'myProducts' pada database
        this.myProducts = this.table("myProducts");
    }

    // mengganti seluruh cache produk di IndexedDB dengan daftar produk terbaru dari server
    async saveProduct(products: any[]): Promise<void>{
        // kosongkan seluruh isi tabel terlebih dahulu agar tidak terjadi duplikasi data lama
        await this.myProducts.clear()
        // masukkan setiap produk satu per satu ke tabel myProducts
        for(let i = 0; i < products.length; i++){
            const id = products[i].id
            const name = products[i].name
            const description = products[i].description
            const stock = products[i].stock
            const sellingPrice = products[i].sellingPrice
            const purchasePrice = products[i].purchasePrice
            const imageUrl = products[i].imageUrl
            const kategori = products[i].kategori
            const urlType = products[i].urlType
            const isDeleted = products[i].isDeleted

           await this.myProducts.add({
                id, name, 
                description, stock, 
                sellingPrice, purchasePrice, 
                imageUrl, kategori, urlType,
                isDeleted

            });
        }
       
    }

    // mengambil seluruh daftar produk yang tersimpan di cache IndexedDB sebagai array
    async getAllProducts(): Promise<any[]>{
        return this.myProducts.toArray()
    }
}
