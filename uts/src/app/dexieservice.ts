import { Service } from '@angular/core';
import Dexie from 'dexie';

export interface myProduct{
    id: number,
    name: string,
    description: string,
    stock: number,
    sellingPrice: number,
    purchasePrice: number,
    imageUrl: string,
    kategori: number,
    urlType: string,

    isDeleted: boolean

}

@Service()
export class Dexieservice extends Dexie{
    myProducts: Dexie.Table<myProduct, number>;

    constructor(){
        super("myDatabase");
        this.version(1).stores({
            myProducts: '++id, name',
        });
        this.myProducts = this.table("myProducts");
    }

    async saveProduct(products: any[]): Promise<void>{
        await this.myProducts.clear()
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
    async getAllProducts(): Promise<any[]>{
        return this.myProducts.toArray()
    }
}
