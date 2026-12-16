import { Service, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';

// struktur satu penjualan (dipakai oleh data transaksi lokal lama/UTS di memori), tetap aktif sampai kasir mengonfirmasinya
interface Transactions {
  // id unik, bertambah satu untuk setiap transaksi baru
  id: number;

  // tanggal transaksi dibuat
  tanggal: Date;

  // jumlah semua subtotal, baru terisi saat transaksi dikonfirmasi
  totalTransaksi: number;

  // false berarti ini keranjang yang sedang aktif
  isCompleted: boolean;

  // daftar barang yang dibeli dalam transaksi ini (bentuk awal yang dikomentari sebelum dipisah ke interface Product)
  // items: [
  //     {
  //         id: number,
  //         quantity: number,
  //         subtotal: number,
  //     }
  // ];
  items: Product[];
}

// struktur satu baris barang di dalam sebuah transaksi lokal
interface Product {
  // id produk, mengacu ke data pada ProductService
  id: number;

  // harga beli yang dibayar toko, dipakai untuk menghitung keuntungan
  purchasePrice: number;

  // harga jual yang dibayar pelanggan
  sellingPrice: number;

  // jumlah barang yang dibeli
  quantity: number;

  // harga jual dikali jumlah
  subtotal: number;
}

// satu instance dipakai bersama oleh semua halaman; menyediakan endpoint PHP API (UAS), keranjang aktif (cart + localStorage), serta data/method transaksi lokal lama (UTS)
@Service()
export class TransactionService {
  // instance HttpClient untuk memanggil endpoint transaksi dan ringkasan dashboard di PHP API (UAS)
  private http = inject(HttpClient);

  // objek keranjang belanja aktif saat ini (bisa disimpan dan dimuat ulang melalui localStorage lewat saveCart/loadCart)
  cart: any = {
    tanggal: new Date(),
    totalTransaksi: 0,
    isCompleted: false,
    items: [],
  };
  // data dummy/contoh transaksi lokal lama (UTS) di memori; hilang saat reload dan masih dipakai oleh method lokal lama di bawah
  transactions: Transactions[] = [
    {
      // Tahun lalu
      id: 1,
      tanggal: new Date('2025-08-17T07:15:00'),
      totalTransaksi: 24500,
      isCompleted: true,
      items: [
        {
          id: 1, // Indomie
          purchasePrice: 2800,
          sellingPrice: 3500,
          quantity: 5,
          subtotal: 17500,
        },
        {
          id: 4, // Aqua 600ml
          purchasePrice: 2500,
          sellingPrice: 3500,
          quantity: 2,
          subtotal: 7000,
        },
      ],
    },
    {
      id: 2,
      tanggal: new Date('2025-10-25T09:30:00'),
      totalTransaksi: 21000,
      isCompleted: true,
      items: [
        {
          id: 2, // Roti Aoka
          purchasePrice: 2200,
          sellingPrice: 3000,
          quantity: 3,
          subtotal: 9000,
        },
        {
          id: 5, // Teh Pucuk
          purchasePrice: 3200,
          sellingPrice: 4000,
          quantity: 3,
          subtotal: 12000,
        },
      ],
    },
    {
      id: 3,
      tanggal: new Date('2025-10-29T12:45:00'),
      totalTransaksi: 15000,
      isCompleted: true,
      items: [
        {
          id: 6, // Kopi Kapal Api
          purchasePrice: 1100,
          sellingPrice: 1500,
          quantity: 10,
          subtotal: 15000,
        },
      ],
    },
    {
      id: 4,
      tanggal: new Date('2025-11-11T15:20:00'),
      totalTransaksi: 46500,
      isCompleted: true,
      items: [
        {
          id: 3, // Roma Kelapa
          purchasePrice: 10500,
          sellingPrice: 12000,
          quantity: 2,
          subtotal: 24000,
        },
        {
          id: 13, // Tolak Angin
          purchasePrice: 3800,
          sellingPrice: 4500,
          quantity: 5,
          subtotal: 22500,
        },
      ],
    },
    // Bulan lalu
    {
      id: 5,
      tanggal: new Date('2026-09-07T08:10:00'),
      totalTransaksi: 67000,
      isCompleted: true,
      items: [
        {
          id: 8, // Lampu Philips
          purchasePrice: 30000,
          sellingPrice: 35000,
          quantity: 1,
          subtotal: 35000,
        },
        {
          id: 7, // Baterai ABC
          purchasePrice: 13000,
          sellingPrice: 16000,
          quantity: 2,
          subtotal: 32000,
        },
      ],
    },
    {
      id: 6,
      tanggal: new Date('2026-09-13T11:00:00'),
      totalTransaksi: 45000,
      isCompleted: true,
      items: [
        {
          id: 9, // Laci Plastik
          purchasePrice: 35000,
          sellingPrice: 45000,
          quantity: 1,
          subtotal: 45000,
        },
      ],
    },
    {
      id: 7,
      tanggal: new Date('2026-09-13T14:30:00'),
      totalTransaksi: 23500,
      isCompleted: true,
      items: [
        {
          id: 10, // Sapu Ijuk
          purchasePrice: 15000,
          sellingPrice: 20000,
          quantity: 1,
          subtotal: 20000,
        },
        {
          id: 4, // Aqua
          purchasePrice: 2500,
          sellingPrice: 3500,
          quantity: 1,
          subtotal: 3500,
        },
      ],
    },
    {
      id: 8,
      tanggal: new Date('2026-09-17T16:45:00'),
      totalTransaksi: 32500,
      isCompleted: true,
      items: [
        {
          id: 11, // Buku Tulis
          purchasePrice: 3500,
          sellingPrice: 4500,
          quantity: 5,
          subtotal: 22500,
        },
        {
          id: 12, // Pulpen
          purchasePrice: 1200,
          sellingPrice: 2000,
          quantity: 5,
          subtotal: 10000,
        },
      ],
    },
    // Bulan ini
    {
      id: 9,
      tanggal: new Date('2026-10-01T19:15:00'), // Malam hari
      totalTransaksi: 13000,
      isCompleted: true,
      items: [
        {
          id: 14, // Paramex
          purchasePrice: 2200,
          sellingPrice: 3000,
          quantity: 2,
          subtotal: 6000,
        },
        {
          id: 4, // Aqua
          purchasePrice: 2500,
          sellingPrice: 3500,
          quantity: 2,
          subtotal: 7000,
        },
      ],
    },
    {
      id: 10,
      tanggal: new Date('2026-10-01T06:30:00'),
      totalTransaksi: 57500,
      isCompleted: true,
      items: [
        {
          id: 1, // Indomie
          purchasePrice: 2800,
          sellingPrice: 3500,
          quantity: 10,
          subtotal: 35000,
        },
        {
          id: 6, // Kapal Api
          purchasePrice: 1100,
          sellingPrice: 1500,
          quantity: 5,
          subtotal: 7500,
        },
        {
          id: 2, // Roti Aoka
          purchasePrice: 2200,
          sellingPrice: 3000,
          quantity: 5,
          subtotal: 15000,
        },
      ],
    },
    {
      id: 11,
      tanggal: new Date('2026-10-02T09:10:00'),
      totalTransaksi: 8000,
      isCompleted: true,
      items: [
        {
          id: 5, // Teh Pucuk
          purchasePrice: 3200,
          sellingPrice: 4000,
          quantity: 2,
          subtotal: 8000,
        },
      ],
    },
    {
      id: 12,
      tanggal: new Date('2026-10-03T10:45:00'),
      totalTransaksi: 16000,
      isCompleted: true,
      items: [
        {
          id: 7, // Baterai ABC
          purchasePrice: 13000,
          sellingPrice: 16000,
          quantity: 1,
          subtotal: 16000,
        },
      ],
    },
    // Hari ini (ubah ke tanggal hari ini untuk testing dashboard dan daftar riwayat hari ini)
    {
      id: 13,
      tanggal: new Date('2026-10-08T12:00:00'),
      totalTransaksi: 45000,
      isCompleted: true,
      items: [
        {
          id: 11, // Buku Tulis
          purchasePrice: 3500,
          sellingPrice: 4500,
          quantity: 10,
          subtotal: 45000,
        },
      ],
    },
    {
      id: 14,
      tanggal: new Date('2026-10-08T13:20:00'),
      totalTransaksi: 15500,
      isCompleted: true,
      items: [
        {
          id: 13, // Tolak Angin
          purchasePrice: 3800,
          sellingPrice: 4500,
          quantity: 2,
          subtotal: 9000,
        },
        {
          id: 14, // Paramex
          purchasePrice: 2200,
          sellingPrice: 3000,
          quantity: 1,
          subtotal: 3000,
        },
        {
          id: 4, // Aqua
          purchasePrice: 2500,
          sellingPrice: 3500,
          quantity: 1,
          subtotal: 3500,
        },
      ],
    },
    {
      id: 15,
      tanggal: new Date('2026-10-08T15:05:00'),
      totalTransaksi: 16000,
      isCompleted: true,
      items: [
        {
          id: 3, // Roma Kelapa
          purchasePrice: 10500,
          sellingPrice: 12000,
          quantity: 1,
          subtotal: 12000,
        },
        {
          id: 5, // Teh Pucuk
          purchasePrice: 3200,
          sellingPrice: 4000,
          quantity: 1,
          subtotal: 4000,
        },
      ],
    },
  ];
  // === BAGIAN API UAS (PHP BACKEND) ===

  // [API UAS] mengambil seluruh daftar transaksi dari server melalui get_transaction.php
  getAllTransactions(): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_transaction.php',
    );
  }

  // [API UAS] mengirim transaksi baru ke server melalui add_transaction.php dengan user_id dan daftar items (string JSON)
  addTransaction(p_userId: string, p_items: string): Observable<any> {
    // susun header dan body form-urlencoded
    const headers = new HttpHeaders({
      'Content-Type': 'application/x-www-form-urlencoded',
    });
    const body = new URLSearchParams();

    body.set('user_id', p_userId);
    body.set('items', p_items);
    return this.http.post(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/add_transaction.php',
      body.toString(),
      { headers },
    );
  }

  // [API UAS] mengambil daftar transaksi yang terjadi hari ini dari server (parameter today=1)
  getTransactionToday(): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_transaction.php?today=1',
    );
  }

  // [API UAS] mengambil daftar transaksi dari server yang difilter berdasarkan bulan (month) dan tahun (year)
  getTransactionFiltered(
    filterMonth: number,
    filterYear: number,
  ): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_transaction.php?month=' +
        filterMonth +
        '&year=' +
        filterYear,
    );
  }

  // [API UAS] mengambil detail satu transaksi dari server berdasarkan id melalui get_transaction.php?id=...
  getTransactionByIdAPI(id: number): Observable<any> {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_transaction.php?id=' +
        id,
    );
  }

  // [LAMA / MEMORI LOKAL] mencari satu transaksi berdasarkan id pada array this.transactions (versi API ada di getTransactionByIdAPI)
  getTransactionById(id: number) {
    // memakai perbandingan longgar, jadi id berupa string dari route tetap cocok dengan id berupa angka
    for (let i in this.transactions) {
      if (this.transactions[i].id == id) {
        return this.transactions[i];
      }
    }

    // tidak ada transaksi dengan id ini, jadi pemanggil harus siap menerima null
    return null;
  }

  // [API UAS] mengambil ringkasan data dashboard (omzet, jumlah transaksi, produk terlaris, dll.) dari get_dashboard.php
  getDashboardSummary() {
    return this.http.get(
      'https://itsmebenn.indonesiacentral.cloudapp.azure.com/simobile/get_dashboard.php',
    );
  }

  // === BAGIAN METHOD LOKAL LAMA (UTS / MEMORI) ===

  // [LAMA / MEMORI LOKAL] mencari produk terlaris dari array this.transactions (isAllTime = true untuk sepanjang waktu, false untuk hari ini); mengembalikan { productId, totalQty } atau null jika tidak ada penjualan
  getBestSellingProduct(isAllTime: boolean) {
    // rekap per produk, setiap entri berisi id produk dan total jumlah yang terjual
    let recapProductQty: any[] = [];
    let product; // barang yang sedang diperiksa di dalam perulangan

    // true kalau produk ini sudah punya entri di rekap
    let isFound: boolean = false;

    // perulangan berlapis: transaksi, lalu barang, lalu rekap, menambah entri yang sudah ada atau membuat entri baru
    if (isAllTime) {
      for (let i in this.transactions) {
        // ambil hanya transaksi yang sudah selesai (bukan keranjang aktif)
        if (this.transactions[i].isCompleted) {
          // periksa setiap barang di dalam transaksi
          for (let j in this.transactions[i].items) {
            product = this.transactions[i].items[j];
            isFound = false;

            // cari apakah produk ini sudah ada di rekap
            for (let k in recapProductQty) {
              if (recapProductQty[k].id == product.id) {
                // produk sudah ada di rekap, jadi tambahkan jumlahnya
                recapProductQty[k].qty += product.quantity;
                isFound = true;

                // continue hanya lanjut ke entri berikutnya, perulangan tetap berjalan sampai habis
                continue;
              }
            }

            // produk ini muncul pertama kali, jadi buat entrinya
            if (!isFound) {
              recapProductQty.push({
                id: product.id,
                qty: product.quantity,
              });
            }
          }
        }
      }
    }
    // cabang else untuk mencari produk terlaris khusus hari ini
    else {
      const today = new Date(); // tanggal dan waktu saat ini, dipakai sebagai pembanding
      for (let i in this.transactions) {
        // ambil hanya transaksi yang sudah selesai (bukan keranjang aktif)
        if (this.transactions[i].isCompleted) {
          let date = this.transactions[i].tanggal;

          // hanya transaksi dengan tanggal, bulan, dan tahun yang sama dengan hari ini yang dihitung
          if (
            date.getDate() == today.getDate() &&
            date.getMonth() == today.getMonth() &&
            date.getFullYear() == today.getFullYear()
          ) {
            // periksa setiap barang di dalam transaksi
            for (let j in this.transactions[i].items) {
              product = this.transactions[i].items[j];
              isFound = false;

              // cari apakah produk ini sudah ada di rekap
              for (let k in recapProductQty) {
                if (recapProductQty[k].id == product.id) {
                  recapProductQty[k].qty += product.quantity;
                  isFound = true;

                  // continue hanya lanjut ke entri berikutnya, perulangan tetap berjalan sampai habis
                  continue;
                }
              }

              // produk ini muncul pertama kali, jadi buat entrinya
              if (!isFound) {
                recapProductQty.push({
                  id: product.id,
                  qty: product.quantity,
                });
              }
            }
          }
        }
      }
    }

    // tidak ada yang terjual pada periode ini, jadi pemanggil harus menangani null
    if (recapProductQty.length == 0) {
      return null;
    } else {
      // cari entri dengan jumlah terjual paling besar
      let max = recapProductQty[0]; // dimulai dari entri pertama
      for (let i = 1; i < recapProductQty.length; i++) {
        if (recapProductQty[i].qty > max.qty) {
          max = recapProductQty[i];
        }
      }

      // yang dikembalikan hanya id produk dan total jumlah terjualnya, bukan namanya
      let result = {
        productId: max.id,
        totalQty: max.qty,
      };
      return result;
    }
  }

  // [LAMA / MEMORI LOKAL] menambahkan barang ke transaksi aktif (isCompleted == false) pada array this.transactions; kalau barang sudah ada maka jumlah dan subtotalnya ditambah
  addToProduct(
    p_id: number,
    p_purchasePrice: number,
    p_sellingPrice: number,
    p_quantity: number,
    p_subtotal: number,
  ) {
    // true kalau barang sudah ada di transaksi aktif
    let productAdded = false;

    // cari transaksi aktif (yang belum selesai) lalu ubah hanya transaksi tersebut
    for (let i = 0; i < this.transactions.length; i++) {
      if (this.transactions[i].isCompleted == false) {
        // cek apakah barang sudah ada di daftar items transaksi aktif
        for (let j = 0; j < this.transactions[i].items.length; j++) {
          if (this.transactions[i].items[j].id == p_id) {
            // barang sudah ada, jadi naikkan jumlah dan subtotalnya tanpa menambah baris baru
            productAdded = true;
            this.transactions[i].items[j].quantity += p_quantity;
            this.transactions[i].items[j].subtotal += p_subtotal;
            break;
          }
        }

        // barang belum ada di transaksi aktif, jadi tambahkan sebagai baris baru
        if (!productAdded) {
          this.transactions[i].items.push({
            id: p_id,
            purchasePrice: p_purchasePrice,
            sellingPrice: p_sellingPrice,
            quantity: p_quantity,
            subtotal: p_subtotal,
          });
        }

        // hanya untuk debug: mencetak transaksi aktif dan daftar itemnya ke konsol
        console.log(this.transactions[i]);
        console.log(this.transactions[i].items);

        // hanya ada satu transaksi aktif, jadi berhenti setelah menemukannya
        break;
      }
    }
  }

  // [LAMA / MEMORI LOKAL] membuat keranjang transaksi kosong baru di array this.transactions jika belum ada transaksi aktif
  initializeTransaction() {
    // cari id tertinggi dari seluruh transaksi di array lokal agar id baru menjadi lastId + 1
    let lastId = this.transactions.reduce((max, t) => Math.max(max, t.id), 0);
    let isTransaksiActive = false; // true kalau sudah ada transaksi yang belum selesai

    // periksa apakah sudah ada transaksi yang belum selesai
    for (let i = 0; i < this.transactions.length; i++) {
      if (this.transactions[i].isCompleted == false) {
        isTransaksiActive = true;
        break;
      }
    }

    // belum ada keranjang aktif, jadi buat transaksi kosong baru dengan tanggal saat ini
    if (!isTransaksiActive) {
      this.transactions.push({
        id: lastId + 1,
        tanggal: new Date(),
        totalTransaksi: 0,
        isCompleted: false,
        items: [],
      });
    }
  }

  // menghapus satu barang dari keranjang aktif (this.cart.items) berdasarkan id produk
  deleteitems(id: number) {
    // logika lama (memori lokal): menghapus barang dari transaksi tertentu di this.transactions
    // let transaksi = this.getTransactionById(idTransaksi); // transaksi yang keranjangnya sedang diedit, bisa null

    // // hanya lanjut kalau transaksinya ditemukan
    // if(transaksi != null){
    //     // cari baris items dengan id yang sama di dalam transaksi ini
    //     for (let i = 0; i < transaksi.items.length; i++) {
    //         if(transaksi.items[i].id == id){
    //             // hapus baris items tersebut dari daftar
    //             transaksi.items.splice(i,1);

    //             // berhenti setelah items ditemukan dan dihapus
    //             break;
    //         }
    // }
    //}
    // cari barang dengan id yang cocok di this.cart.items lalu hapus 1 elemen tersebut
    for (let i = 0; i < this.cart.items.length; i++) {
      if (this.cart.items[i].id == id) {
        this.cart.items.splice(i, 1);
        break;
      }
    }
    // pemberitahuan ke pengguna bahwa data sudah dihapus
    // alert('Data Berhasil Dihapus!');
  }

  // [LAMA / MEMORI LOKAL] mengonfirmasi transaksi aktif pada this.transactions: menjumlahkan semua subtotal lalu menandainya selesai
  confirmTransaction(p_transactionId: number, p_items: any[]) {
    let activeTransaksi = this.getTransactionById(p_transactionId); // transaksi aktif yang dicari dari id, bisa null
    let length = p_items.length; // jumlah baris items di keranjang

    // hanya lanjut kalau transaksinya ditemukan
    if (activeTransaksi != null) {
      // jumlahkan subtotal setiap baris items ke total transaksi
      for (let i = 0; i < length; i++) {
        //activeTransaksi.items.push(p_items[i]);
        activeTransaksi.totalTransaksi += p_items[i].subtotal;
      }

      // tandai selesai, jadi bukan keranjang aktif lagi dan halaman order perlu membuka transaksi baru sebelum penambahan berikutnya
      activeTransaksi.isCompleted = true;
    }
  }

  // === BAGIAN PENYIMPANAN KERANJANG (LOCALSTORAGE) ===

  // menyimpan isi keranjang aktif (this.cart) ke localStorage dalam format JSON
  saveCart() {
    localStorage.setItem('cart', JSON.stringify(this.cart));
  }
  
  // memuat kembali isi keranjang dari localStorage jika tersedia, lalu mengubah properti tanggal kembali menjadi objek Date
  loadCart() {
    let data = localStorage.getItem('cart');

    if (data != null) {
      this.cart = JSON.parse(data);

      // mengonversi kembali nilai tanggal hasil JSON.parse (string) menjadi objek Date
      for (let i = 0; i < this.transactions.length; i++) {
        this.cart.tanggal = new Date(this.cart.tanggal);
      }
    }
  }
}
