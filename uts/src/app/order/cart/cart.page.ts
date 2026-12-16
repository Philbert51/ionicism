import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ProductService } from '../../product-service';
import { TransactionService } from '../../transaction-service';
import {Router} from '@angular/router';

// halaman keranjang, menampilkan isi satu transaksi yang belum selesai
@Component({
  selector: 'app-cart',
  templateUrl: './cart.page.html',
  styleUrls: ['./cart.page.scss'],
  standalone: false,
})
export class CartPage implements OnInit {

  // id transaksi dari route, datang sebagai string meskipun tipenya angka
  id: number | any = null; // comes from the route as a string, even though it is typed as a number

  // semua items dari product service
  products: any[] = []; // all products from the product service

  // array yang sama dengan milik service, bukan salinan
  transactions: any[] = []; // same array object as the service, not a copy

  listOfProducts: any[] = []; // baris items di transaksi ini, array yang sama dengan milik transaksi
  detailProducts: any[] = []; // detail items untuk setiap baris, urutannya sama dengan listofproducts karena template membacanya berdasarkan posisi
  total: number = 0; // total harga semua baris, dihitung ulang oleh refreshcart

  cart: any;
  cartProducts: any[] = [];
  // route untuk membaca id dari alamat, dua service untuk data items dan transaksi
  constructor(private route: ActivatedRoute,
    private productService: ProductService,
    private transactionService: TransactionService,
    private cdr: ChangeDetectorRef,
    private router: Router
  ) { }

  // dijalankan sekali saat halaman dibuat, dan ionic menyimpan halaman di cache, jadi nilai yang dihitung di sini bisa menjadi usang
  // runs once when the page is created and ionic keeps visited pages cached, so values worked out here can go stale
  ngOnInit() {
    // membaca id transaksi dari route, datang sebagai string
    // reads the transaction id from the route, it arrives as a string
    // this.route.params.subscribe(params => {
    //   this.id = params['id'];
    // });

    // console.log(this.id)
    // // id 0 berarti tidak ada keranjang aktif, jadi beri tahu pengguna
    // if (this.id == 0) {
    //   alert("Keranjang masih kosong!");

    // }

    const userId = localStorage.getItem('loggedInUserId') ?? ''
    console.log(userId)
    // ini referensi ke data service yang dipakai bersama, bukan salinan
    // these are references to the shared service data, not copies
    this.transactions = this.transactionService.transactions;
    this.products = this.productService.product;

    // finds this cart by its id, nothing is found when the id is 0

    // mencari keranjang ini dari id nya, tidak ketemu kalau id nya 0
    //let t = this.transactionService.getTransactionById(this.id);


    // same array as the transaction, so an item removed in the service also leaves this list

    // array yang sama dengan milik transaksi, jadi barang yang dihapus di service ikut hilang dari daftar ini
    // if (t != null) {
    //   this.listOfProducts = t.items;
    //   console.log(this.listOfProducts);
    // }


    // fills in the product details and the total for the items found above

    // mengisi detail items dan total dari barang yang ditemukan di atas
    // this.refreshCart();
    //   this.loadCart();
    this.transactionService.loadCart();

    this.cart = this.transactionService.cart;
    this.cartProducts = this.cart.items;

    this.listOfProducts = this.cart.items;

    this.refreshCart();
  }
  ionViewWillEnter() {
    this.cdr.markForCheck();
  }
  // rebuilds the product details and the total from the items in the cart
  // the details are filled in the same order as the items, the template reads them by position

  // menyusun ulang detail items dan total dari isi keranjang
  // detail diisi dengan urutan yang sama dengan barangnya karena template membacanya berdasarkan posisi
  refreshCart() {
    // kosongkan dulu supaya tidak menumpuk dengan hasil sebelumnya
    this.detailProducts = [];
    this.total = 0;

    // untuk setiap baris, ambil detail itemsnya dan tambahkan subtotalnya ke total
    for (let i = 0; i < this.transactionService.cart.items.length; i++) {
      let product = this.productService.getProductById(this.transactionService.cart.items[i].id);
      this.detailProducts.push(product);
      this.total += this.transactionService.cart.items[i].subtotal;
    }
  }


  // mengambil jumlah items ini di keranjang, 0 kalau tidak ada
  quantity(p_productId: number): number {
    for (let i = 0; i < this.cartProducts.length; i++) {
      if (p_productId == this.cartProducts[i].id) {
        return this.cartProducts[i].quantity;
      }
    }
    return 0;
  }

  // true kalau jumlah items di keranjang tinggal satu atau kurang, tombol kurang dinonaktifkan dengan ini
  isOne(p_productId: number): Boolean {
    let items = this.productService.getProductById(p_productId);
    let is1 = false; // hasil pemeriksaan, false sampai terbukti jumlahnya satu atau kurang
    if (items != null) {
      for (let i = 0; i < this.cartProducts.length; i++) {
        if (this.cartProducts[i].id == p_productId) {
          if (this.cartProducts[i].quantity <= 1) {
            is1 = true;
            break;
          }
        }
      }
    }
    return is1;
  }

  // true kalau stok items sudah habis, tombol tambah dinonaktifkan dengan ini
  isMaxed(p_productId: number): Boolean {
    let items = this.productService.getProductById(p_productId);
    let qty = this.quantity(p_productId);
    if (items != null) {
      if (qty < items.stock) {
        return false;
      }
      else{
        return true;
      }
    }
   return false;
  }

  // menaikkan jumlah items di keranjang satu dan mengurangi stoknya satu
  plus(p_productId: number) {
    let item = this.productService.getProductById(p_productId);
     let qty = this.quantity(p_productId)

    if (qty >= item.stock) return;

    let isInCart = false;
    for(let i = 0; i < this.transactionService.cart.items.length; i++){
      if(p_productId == this.transactionService.cart.items[i].id){
        this.transactionService.cart.items[i].quantity++;
          this.transactionService.cart.items[i].subtotal =
            this.transactionService.cart.items[i].quantity * this.transactionService.cart.items[i].sellingPrice
        
        isInCart = true;
        break
      }
    }
    if(isInCart == false){
      this.transactionService.cart.items.push({
        id: p_productId,
        purchasePrice: item.purchasePrice,
        sellingPrice: item.sellingPrice,
        quantity: 1,
        subtotal: item.sellingPrice
      })
    }
    this.refreshCart();
    this.transactionService.saveCart();
  }

  // menurunkan jumlah items di keranjang satu dan mengembalikan stoknya satu
  min(p_productId: number) {
    let items = this.productService.getProductById(p_productId);
    if (items != null) {
      // cari baris items yang sama
      for (let i = 0; i < this.cartProducts.length; i++) {
        if (this.cartProducts[i].id == p_productId) {
          // jumlah hanya turun kalau masih di atas satu, untuk menghapus baris dipakai tombol remove
          if (this.cartProducts[i].quantity > 1) {
            this.cartProducts[i].quantity--;
            this.cartProducts[i].subtotal = this.cartProducts[i].quantity * this.cartProducts[i].sellingPrice;

          }
          else{
            this.cartProducts.splice(i,1);
          }
          break;
        }
      }
      // refreshes the total and the details after the quantity changed

      // hitung ulang total dan detail setelah jumlah berubah
      this.refreshCart();
      this.transactionService.saveCart();
    }
  }

  // mengembalikan jumlah items ini yang sudah ada di keranjang, 0 kalau tidak ada
  // returns the quantity of this product already in the cart, 0 when it is not there
  checking(p_productId: number): number {
    // let items = this.productService.getProductById(p_productId); // not used in this method
    let itemsQtyInTransaction = 0; // jumlah di keranjang, mulai dari nol
    let transaksi = this.transactionService.getTransactionById(this.id);
    if (transaksi != null) {
      for (let i = 0; i < transaksi.items.length; i++) {
        if (transaksi.items[i].id == p_productId) {
          itemsQtyInTransaction = transaksi.items[i].quantity;
        }
      }
    }
    return itemsQtyInTransaction;
  }

  // mengeluarkan items dari keranjang dan mengembalikan jumlahnya ke stok
  // penghapusan sebenarnya dilakukan di transaction service, hanya pada transaksi ini
  // takes a product out of the cart and gives its quantity back to the stock
  // the real removal happens in the transaction service
  removeProduk(p_productId: number) {
    let items = this.productService.getProductById(p_productId);
    this.transactionService.saveCart();

    // hanya lanjut kalau items dan transaksinya ada
    if (items != null) {
      // cari baris items yang akan dihapus
      for (let i = 0; i < this.cartProducts.length; i++) {
        // service hanya dipanggil kalau itemsnya benar benar ada di keranjang ini
        // only call the service when the product really is in this cart
        if (this.cartProducts[i].id == p_productId) {
          this.transactionService.deleteitems(p_productId);
          this.transactionService.saveCart();
        }

      }

      // refreshes the total and the details, the list is now one item shorter

      // hitung ulang total dan detail karena daftar sekarang kurang satu
      this.refreshCart();

      // hanya untuk debug
      console.log(this.cart); // debug output only
    }
  }

  // mengonfirmasi keranjang ini kalau ada isinya, kalau kosong hanya menampilkan peringatan
  confirmTransaction() {
    // let t = this.transactionService.getTransactionById(this.id) // transaksi keranjang ini, bisa null
    // if (t != null) {
    //   // hanya bisa dikonfirmasi kalau keranjang punya isi
    //   if (t.items.length != 0) {
    //     // service menjumlahkan subtotal dan menandai transaksi selesai
    //     this.transactionService.confirmTransaction(this.id, this.listOfProducts);
    //     alert("Berhasil menambahkan transaksi");
    //   }
    //   else {
    //     alert("Keranjang masih kosong!");
    //   }
    // }
    if(this.cartProducts.length == 0){
      alert("Keranjang masih kosong");
      return;
    }

    let items = []

    for (let i = 0; i < this.cartProducts.length; i++) {
      items.push({
        product_id: this.cartProducts[i].id,
        quantity: this.cartProducts[i].quantity
      })
    }

    const itemsInString = JSON.stringify(items);
    const userId = localStorage.getItem('loggedInUserId') ?? ''
    this.transactionService.addTransaction(userId, itemsInString).subscribe(
      (response) => {
        alert("Transaksi berhasil ditambah");

        // for (let i = 0; i < this.cartProducts.length; i++) {
        //   let p = this.productService.getProductById(this.cartProducts[i].id)
        //   const newStock = p.stock - this.cartProducts[i].quantity;
        //   this.productService.updateProduct(
        //     this.cartProducts[i].id,
        //     p.name,
        //     p.description,
        //     newStock,
        //     this.cartProducts[i].sellingPrice,
        //     this.cartProducts[i].purchasePrice,
        //     p.imageUrl,
        //     p.kategori,
        //     p.urlType).subscribe(response => {
        //       alert("Product berhasil diupdate");
        //     })
        // }
        
        localStorage.removeItem('cart');

         this.transactionService.cart = {
            tanggal: new Date(),
            totalTransaksi: 0,
            items: []
        };

        this.cartProducts = [];
        this.refreshCart();
        this.cdr.detectChanges();
        // arahin ke halaman history transaksi
        this.router.navigate(['/transactionhistory']);
      }, error =>{
        alert("Tambah transaksi gagal");
        console.log(error);
      }
      
    )


  }
}
