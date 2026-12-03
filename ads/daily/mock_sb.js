// Demo-only stand-in for supabase-js so the REAL Minassa app UI renders with sample data (no network, no real accounts).
(function(){
const U='demo-user';const now=Date.now();const ago=m=>new Date(now-m*60000).toISOString();
const Q=new URLSearchParams(location.search);const RATES=JSON.parse(Q.get('rates')||'{"XOF":13.33333333,"SLE":0.535}');
const DB={
 config:[{id:1,rates:RATES,rates_at:Q.get('rates_at')||'',pay:{Bankily:{num:'— — — —',holder:'Minassa'},Sedad:{num:'— — — —',holder:'Minassa'},Masrvi:{num:'— — — —',holder:'Minassa'}},logos:{},fee_pct:'0.001',min_amt:'250',max_amt:'50000',usdt_rates:{},usdt_rates_at:'',active:['XOF','SLE'],methods:{XOF:['Wave'],SLE:['Orange money']},recv:[],shop_rate:'52',auto_usdt:false,bank_mode:'off',usdt_auto:{},pay_asset:{}}],
 profiles:[{id:U,name:Q.get('me')||'Ahmed',phone:'+222 22 00 00 00',country:'MR',kyc_status:'verified',pin_set:true,account_type:'client',created_at:ago(60*24*40)}],
 transfers:JSON.parse(Q.get('tx')||'null')||[
  {id:'t1',created_at:ago(3),dest:'SLE',method:'Orange money',wallet:'Orange money',name:'Ibrahim Kamara',phone:'+232 76 000 000',amt:25000,rate:0.535,got:13375,status:'diffuse',user_id:U},
  {id:'t2',created_at:ago(60*26),dest:'XOF',method:'Wave',wallet:'Wave',name:'Fatou Diop',phone:'+221 77 000 00 00',amt:10000,rate:13.3333,got:133333,status:'recu',user_id:U,paid_at:ago(60*25)},
  {id:'t3',created_at:ago(60*24*4),dest:'XOF',method:'Wave',wallet:'Wave',name:'Amadou Sow',phone:'+221 78 000 00 00',amt:5000,rate:13.3333,got:66667,status:'recu',user_id:U,paid_at:ago(60*24*4-9)}],
 notifications:[],admins:[],ads:[],shop_orders:[],withdrawals:[],shop_products:[],purchases:[],usdt_payments:[]
};
function qb(t){let rows=(DB[t]||[]).slice(),single=0;const o={
 select(){return o},eq(k,v){rows=rows.filter(r=>r[k]===v);return o},neq(){return o},in(){return o},gte(){return o},lte(){return o},is(){return o},or(){return o},
 order(){return o},limit(){return o},range(){return o},
 maybeSingle(){single=1;return o},single(){single=2;return o},
 insert(x){return o},update(x){return o},upsert(x){return o},delete(){return o},
 then(res,rej){const d=single?(rows[0]||null):rows;return Promise.resolve({data:d,error:(single===2&&!rows[0])?{message:'none'}:null}).then(res,rej)}};return o}
const session={access_token:'demo',user:{id:U}};
const client={from:qb,rpc:async()=>({data:[],error:null}),
 auth:{getSession:async()=>({data:{session}}),onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}}),signOut:async()=>({}),setSession:async()=>({})},
 storage:{from:()=>({createSignedUrl:async()=>({data:{signedUrl:''}}),getPublicUrl:()=>({data:{publicUrl:''}}),upload:async()=>({data:{},error:null})})},
 channel(){const c={on(){return c},subscribe(){return c}};return c},removeChannel(){}};
window.supabase={createClient:()=>client};
})();
