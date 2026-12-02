import type { CartItem } from '@/pages/Home';
import type { B3WebSession } from './web-commerce-client';
export type CartDraft={items:CartItem[];settled:string[]};
/** One-time reconciliation, using only the confirmed purchase snapshot.
 * Legacy sessions have no cart keys; only clear an exact matching basket. */
export function reconcilePurchasedCart(draft:CartDraft,order:B3WebSession):CartDraft{
 const id=order.interactionId;
 if(!id||order.kind!=='immediate'||!order.paymentFormSent||!order.cartSettlementPending||
    !['CONFIRMED','DELIVERED'].includes(order.stage)||draft.settled.includes(id))return draft;
 let items=draft.items;
 if(order.cartSnapshot){
  items=items.map(item=>{
   const purchased=order.cartSnapshot?.find(p=>p.key===item.key&&p.productId===item.productId&&Math.round(p.unit*100)===Math.round(item.unit*100));
   return purchased?{...item,qty:Math.max(0,item.qty-purchased.qty)}:item;
  }).filter(item=>item.qty>0);
 }else if(items.length===order.items.length&&items.every(item=>order.items.some(p=>p.productId===item.productId&&p.quantity===item.qty&&p.line===Math.round(item.unit*100)*item.qty))){
  items=[];
 }
 return {items,settled:[...draft.settled,id]};
}
