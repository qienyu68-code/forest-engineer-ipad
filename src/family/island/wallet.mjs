import {totals,price,freshIsland} from './rules.mjs'

// A session revision advances for charges, undos and redos. World versions
// independently prevent an old tab overwriting terrain. Never put funds in a
// world header, a "world only" file, the material bag or a copied building.
export class Wallet{
  constructor(owner,client){
    this.owner=owner
    this.client=client
    this.before=null
  }
  price(type){return price(type)}
  get balance(){return Math.max(0,(this.owner.ledger?.()??totals(this.owner.island)).balance)}
  canPay(type){return this.balance>=price(type)}
  shortage(type){return '需要 '+price(type)+' 颗建造星，点「学单词」赚星吧！'}
  charge(delta){
    const a=this.owner.island
    const [rev,net]=a.bills[this.client]||[0,0]
    if((delta>0&&this.balance<delta)||net+delta<0)throw Error('请检查建造星余额。')
    if(this.owner.lib.db)this.before??=[rev,net]
    a.bills[this.client]=[rev+1,net+delta]
  }
  stage(){
    const from=this.before
    if(!from)return
    this.before=null
    const key=this.client,to=[...this.owner.island.bills[key]]
    return (meta,slot,fail)=>{
      const active=meta.get('active')
      meta.get('shelf').onsuccess=e=>{
        try{
          const p=e.target.result,a=p.island??=freshIsland(),bill=a.bills[key]||[0,0]
          if(active.result!==slot||bill[0]!==from[0]||bill[1]!==from[1])throw Error('另一个窗口已修改存档，请重新打开书屋。')
          if(to[1]>from[1]&&(this.owner.ledger?.(p)??totals(a)).balance<to[1]-from[1])throw Error('另一个窗口已使用建造星，请重新打开。')
          a.bills[key]=to
          meta.put(p,'shelf')
        }catch(err){fail(err)}
      }
    }
  }
}
