import { Service } from '@angular/core';

// menyimpan pilihan tema, dipakai bersama oleh halaman pengaturan dan komponen utama
@Service()
export class Theme {
    // status mode gelap yang dibaca dari localStorage; bernilai true (default gelap) selama nilai 'isDark' bukan 'false'
    public isDark : boolean = 'false' !== localStorage.getItem("isDark");;
}
