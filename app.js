(function(){
'use strict';
var KEY='daftar_v1';
var db=load();
var rawSnap='';      // آخر نص اتقرا أو اتكتب في التخزين — بنقارن بيه قبل أي حفظ
var staleAlert=false;
var tab='sell';
var cart=[];       // sell cart [{pid,qty}]
var bcart=[];      // buy cart [{pid,qty,cost}]
var bsupplier='';
var q={sell:'',products:'',customers:''};

function load(){
  var d=null;
  try{var s=localStorage.getItem(KEY);if(s){var p=JSON.parse(s);if(p&&p.products)d=p;}}catch(e){}
  if(!d)d={shop:{name:'',phone:''},products:[],customers:[],sales:[],purchases:[],payments:[],seq:1,pseq:1};
  migrate(d);return d;
}
function creditDelta(d,cid){var x=0;d.sales.forEach(function(s){if(s.customerId===cid&&s.due>0)x+=s.due;});d.payments.forEach(function(p){if(p.customerId===cid)x-=p.amount;});(d.settlements||[]).forEach(function(s){if(s.customerId===cid)x-=s.before;});(d.carryovers||[]).forEach(function(z){if(z.customerId===cid)x+=z.amount;});return r2(x);}
function migrate(d){
  d.products=d.products||[];d.customers=d.customers||[];d.sales=d.sales||[];d.purchases=d.purchases||[];d.payments=d.payments||[];d.settlements=d.settlements||[];d.carryovers=d.carryovers||[];
  d.customers.forEach(function(c){
    if(typeof c.openBal!=='number'){c.openBal=r2(c.balance-creditDelta(d,c.id));c.openDate=null;}
  });
  return d;
}
function recalcAll(){db.customers.forEach(function(c){c.balance=r2((c.openBal||0)+creditDelta(db,c.id));});}
var META_KEY='daftar_meta_v1';
function rawNow(){try{return localStorage.getItem(KEY)||'';}catch(e){return '';}}
function isStale(){return rawNow()!==rawSnap;}
function save(){
  if(isStale()){conflict();return false;}
  recalcAll();
  var raw;
  try{raw=JSON.stringify(db);localStorage.setItem(KEY,raw);rawSnap=raw;}catch(e){toast('تعذر الحفظ: مساحة التخزين ممتلئة');return false;}
  if(hasData()){var m=getMeta();if(!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}}
  return true;
}
function writeGuard(){if(isStale()){conflict();return false;}return true;}
function adoptFresh(){
  rawSnap=rawNow();
  db=load();
  cart=cart.filter(function(l){return !!prod(l.pid);});
  bcart=bcart.filter(function(l){return !!prod(l.pid);});
  staleAlert=false;
  render();
}
function conflictSheet(){
  return '<h2>البيانات اتغيرت في تاب تاني</h2>'+
   '<div class="note warn" style="display:block;line-height:1.9">فيه تاب أو نافذة تانية على نفس الجهاز سجّلت بيانات أحدث من اللي على الشاشة دي. عشان ما نضيّعش أي حركة اتسجلت هناك، <b>الحفظ اتوقف</b> والعملية اللي كنت بتعملها ما اتسجلتش.</div>'+
   '<div class="mut" style="line-height:1.8">اضغط «تحديث البيانات» عشان تشوف آخر حاجة اتسجلت، وبعدها كرر العملية. والأفضل تفتح البرنامج في تاب واحد بس.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="reloadFresh">تحديث البيانات</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
function conflict(){
  staleAlert=true;closeSheet();render();openSheet(conflictSheet());
}
function staleBanner(){
  if(!isStale())return '';
  return '<div class="note warn"><span>البيانات اتغيرت في تاب أو نافذة تانية — الحفظ متوقف لحد ما تحدّث</span><button data-act="reloadFresh">تحديث</button></div>';
}
function getMeta(){try{var s=localStorage.getItem(META_KEY);if(s){var m=JSON.parse(s);if(m&&typeof m==='object')return m;}}catch(e){}return {};}
function saveMeta(m){try{localStorage.setItem(META_KEY,JSON.stringify(m));}catch(e){}}
function hasData(){return !!(db.products.length||db.sales.length||db.customers.length||db.purchases.length||db.payments.length);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){
  if(typeof v==='number')return v;
  var s=String(v==null?'':v).replace(/[٠-٩]/g,function(d){return d.charCodeAt(0)-1632;}).replace(/[۰-۹]/g,function(d){return d.charCodeAt(0)-1776;}).replace(/[٫،,]/g,'.').replace(/[^0-9.\-]/g,'');
  var n=parseFloat(s);return isNaN(n)?0:n;
}
function r2(n){return Math.round(n*100)/100;}
function fmt(n){return r2(n).toLocaleString('ar-EG',{maximumFractionDigits:2});}
function money(n){return fmt(n)+' جنيه';}
function dstr(ts){var d=new Date(ts);return d.toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'})+' - '+d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});}
function prod(id){return db.products.filter(function(p){return p.id===id;})[0];}
function cust(id){return db.customers.filter(function(c){return c.id===id;})[0];}
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.add('hidden');},2400);}
function $(s){return document.querySelector(s);}
function val(id){var e=document.getElementById(id);return e?e.value:'';}

var MQ=window.matchMedia('(min-width:900px)');
function desk(){return MQ.matches;}
var DAY=86400000,REMIND_DAYS=7;
function daysSince(ts){return ts?Math.floor((Date.now()-ts)/DAY):0;}
function agoTxt(ts){var d=daysSince(ts);if(d<=0)return 'النهاردة';if(d===1)return 'امبارح';return 'من '+fmt(d)+' يوم';}
function noteStrip(){
  var m=getMeta(),last=m.lastBackupAt||0;
  if(hasData()&&!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}
  if(!hasData())return '<div class="note"><span>البيانات بتتحفظ على الجهاز ده بس (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
  if(!last&&daysSince(m.firstDataAt||Date.now())>=1)return '<div class="note warn"><span>لسه ما حفظتش نسخة من بياناتك</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last&&daysSince(last)>=REMIND_DAYS)return '<div class="note warn"><span>آخر تصدير كان '+agoTxt(last)+' — الأفضل تحفظ واحدة</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last)return '<div class="note"><span>آخر تصدير للنسخة: '+agoTxt(last)+'</span><button data-act="goBackup">نسخة</button></div>';
  return '<div class="note"><span>بياناتك محفوظة على هذا الجهاز فقط (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
}
var TITLES={sell:'بيع جديد',products:'المنتجات والمخزن',buy:'شراء من مورد',customers:'العملاء والديون',report:'التقرير'};
var UNITS=['قطعة','كيلو','جرام','لتر','علبة','كرتونة','دستة','متر','شريط','زجاجة'];

function render(){
  $('#shopTitle').textContent=db.shop.name||'دفتر المحل';
  $('#screenTitle').textContent=TITLES[tab];
  [].forEach.call(document.querySelectorAll('#tabs button'),function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  var f={sell:vSell,products:vProducts,buy:vBuy,customers:vCustomers,report:vReport}[tab];
  $('#app').innerHTML=staleBanner()+noteStrip()+f();
}

/* ---------- Products ---------- */
function stockBadge(p){
  if(p.qty<=0)return '<span class="badge out">خلصان</span>';
  if(p.qty<=p.min)return '<span class="badge low">قليل</span>';
  return '';
}
function prodList(){
  var s=q.products.trim();
  var l=db.products.filter(function(p){return !s||p.name.indexOf(s)>-1;});
  if(!db.products.length)return '<div class="empty">لسه مفيش منتجات.<br>اضغط «إضافة منتج» وابدأ.</div>';
  if(!l.length)return '<div class="empty">مفيش نتيجة</div>';
  if(desk())return '<table class="tbl"><thead><tr><th>المنتج</th><th>سعر الشراء</th><th>سعر البيع</th><th>المخزون</th><th>الوحدة</th><th>حد التنبيه</th><th>الحالة</th></tr></thead><tbody>'+l.map(function(p){return '<tr data-act="editProd" data-id="'+p.id+'"><td><b>'+esc(p.name)+'</b></td><td>'+fmt(p.buy)+' ج</td><td>'+fmt(p.sell)+' ج</td><td><b>'+fmt(p.qty)+'</b></td><td>'+esc(p.unit)+'</td><td>'+fmt(p.min)+'</td><td>'+(stockBadge(p)||'<span class="badge">متوفر</span>')+'</td></tr>';}).join('')+'</tbody></table>';
  return l.map(function(p){return '<div class="item" data-act="editProd" data-id="'+p.id+'"><div class="row sp"><div class="nm">'+esc(p.name)+'</div>'+stockBadge(p)+'</div>'+
   '<div class="row sp mut"><span>شراء: '+fmt(p.buy)+' ج</span><span>بيع: <b style="color:#1b2a24">'+fmt(p.sell)+' ج</b></span><span>المخزون: <b style="color:#1b2a24">'+fmt(p.qty)+' '+esc(p.unit)+'</b></span></div></div>';}).join('');
}
function vProducts(){
  return '<button class="btn" data-act="newProd">+ إضافة منتج</button><div style="height:12px"></div>'+
   (db.products.length?'<input class="search" id="sProd" placeholder="ابحث عن منتج" value="'+esc(q.products)+'">':'')+'<div id="plist">'+prodList()+'</div>';
}
function prodForm(p){
  var n=!p;p=p||{name:'',buy:'',sell:'',qty:'',unit:'قطعة',min:5};
  return '<h2>'+(n?'منتج جديد':'تعديل المنتج')+'</h2>'+
   '<label>اسم المنتج</label><input id="fName" value="'+esc(p.name)+'" placeholder="مثال: سكر ١ كيلو">'+
   '<div class="grid2"><div><label>سعر الشراء (جنيه)</label><input id="fBuy" inputmode="decimal" value="'+(p.buy===''?'':p.buy)+'"></div>'+
   '<div><label>سعر البيع (جنيه)</label><input id="fSell" inputmode="decimal" value="'+(p.sell===''?'':p.sell)+'"></div></div>'+
   '<div class="grid2"><div><label>الكمية في المخزن</label><input id="fQty" inputmode="decimal" value="'+(p.qty===''?'':p.qty)+'"></div>'+
   '<div><label>الوحدة</label><select id="fUnit">'+UNITS.map(function(u){return '<option'+(u===p.unit?' selected':'')+'>'+u+'</option>';}).join('')+'</select></div></div>'+
   '<label>نبهني لما الكمية توصل لـ</label><input id="fMin" inputmode="decimal" value="'+p.min+'">'+
   '<div style="height:14px"></div><button class="btn" data-act="saveProd" data-id="'+(p.id||'')+'">حفظ</button>'+
   (n?'':'<div style="height:10px"></div><button class="btn red" data-act="delProd" data-id="'+p.id+'">حذف المنتج</button>')+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}
function saveProd(id){
  var name=val('fName').trim();if(!name){toast('اكتب اسم المنتج');return;}
  var sell=num(val('fSell'));if(sell<=0){toast('اكتب سعر البيع');return;}
  var o={name:name,buy:num(val('fBuy')),sell:sell,qty:num(val('fQty')),unit:val('fUnit'),min:num(val('fMin'))};
  if(o.qty<0){toast('الكمية لا تكون بالسالب');return;}
  if(id){var p=prod(id);for(var k in o)p[k]=o[k];}
  else{o.id=uid();db.products.push(o);}
  if(!save())return;closeSheet();render();toast('تم الحفظ');
}

/* ---------- Sell ---------- */
function cartTotal(){return cart.reduce(function(s,l){var p=prod(l.pid);return s+(p?p.sell*l.qty:0);},0);}
function sellList(){
  var s=q.sell.trim();
  if(!db.products.length)return '<div class="empty">ضيف منتجاتك الأول من تبويب «المنتجات».</div>';
  var l=db.products.filter(function(p){return !s||p.name.indexOf(s)>-1;});
  if(!l.length)return '<div class="empty">مفيش نتيجة</div>';
  return l.map(function(p){return '<div class="item pick"><div class="grow"><div class="nm">'+esc(p.name)+'</div><div class="mut">'+fmt(p.sell)+' ج · متاح '+fmt(p.qty)+' '+esc(p.unit)+'</div></div>'+
   (p.qty>0?'<button class="btn sm" data-act="addCart" data-id="'+p.id+'">+ أضف</button>':'<span class="badge out">خلصان</span>')+'</div>';}).join('');
}
function cartHtml(){
  if(!cart.length)return desk()?'<div class="card empty">الفاتورة فاضية.<br>اختار أصناف من القائمة علشان تبدأ بيع.</div>':'';
  return '<div class="card"><h2>الفاتورة الحالية</h2>'+cart.map(function(l){var p=prod(l.pid);
   return '<div class="row" style="margin-bottom:10px"><div class="grow"><div class="nm">'+esc(p.name)+'</div><div class="mut">'+fmt(p.sell)+' × '+fmt(l.qty)+' = <b>'+fmt(p.sell*l.qty)+'</b> ج</div></div>'+
   '<div class="qty"><button data-act="qm" data-id="'+l.pid+'">−</button><input data-chg="cq" data-id="'+l.pid+'" inputmode="decimal" value="'+l.qty+'"><button data-act="qp" data-id="'+l.pid+'">+</button></div></div>';}).join('')+
   '<div class="total"><span>الإجمالي</span><span>'+money(cartTotal())+'</span></div>'+
   '<div class="row"><button class="btn" data-act="checkout">إتمام البيع</button><button class="btn red sm" data-act="clearCart">مسح</button></div></div>';
}
function vSell(){
  var h='<div class="sg"><div class="sg-cart">'+cartHtml()+'</div><div class="sg-list"><input class="search" id="sSell" placeholder="ابحث عن منتج" value="'+esc(q.sell)+'"><div id="slist">'+sellList()+'</div></div></div>';
  h+=salesHistory();
  return h;
}
function salesHistory(){
  if(!db.sales.length)return '';
  var l=db.sales.slice(-8).reverse();
  return '<h2 style="margin-top:20px">آخر الفواتير</h2>'+l.map(function(s){return '<div class="item" data-act="showInv" data-id="'+s.id+'"><div class="row sp"><b>فاتورة رقم '+fmt(s.no)+'</b><b>'+money(s.total)+'</b></div><div class="mut">'+esc(s.customerName||'عميل نقدي')+' · '+dstr(s.ts)+(s.due>0?' · <span class="badge debt">آجل '+fmt(s.due)+'</span>':'')+'</div></div>';}).join('');
}
function addCart(id){
  var p=prod(id);if(!p)return;
  var l=cart.filter(function(x){return x.pid===id;})[0];
  if(l){if(l.qty+1>p.qty){toast('المتاح '+fmt(p.qty)+' فقط');return;}l.qty=r2(l.qty+1);}
  else cart.push({pid:id,qty:1});
  render();
}
function setQty(id,v){
  var p=prod(id),l=cart.filter(function(x){return x.pid===id;})[0];if(!l)return;
  if(v<=0){cart=cart.filter(function(x){return x!==l;});}
  else if(v>p.qty){toast('المتاح '+fmt(p.qty)+' فقط');l.qty=p.qty;}
  else l.qty=v;
  render();
}
var saleDraft=null;   // مسودة شاشة البيع: العميل والمبلغ المدفوع لما نفتح شاشة فرعية ونرجع
function custBalHtml(cid,paidRaw){
  var c=cid?cust(cid):null;
  if(!c)return '<div class="note" id="cCustBal" style="display:block;line-height:1.8">عميل نقدي — مفيش رصيد مسجل عليه.</div>';
  var t=r2(cartTotal());
  var paid=paidRaw===undefined?t:Math.min(Math.max(r2(num(paidRaw)),0),t);
  var due=r2(t-paid),after=r2(c.balance+due);
  return '<div class="note'+(c.balance>0?' warn':'')+'" id="cCustBal" style="display:block;line-height:1.8">'+
   'الرصيد اللي عليه دلوقتي: <b>'+money(c.balance)+'</b>'+
   (due>0?'<br>بعد الفاتورة دي (آجل '+money(due)+'): <b>'+money(after)+'</b>':'<br>الفاتورة دي مدفوعة بالكامل — رصيده ما بيتغيرش')+
   '</div>';
}
function checkoutSheet(){
  var t=cartTotal(),d=saleDraft||{};
  var cid=d.cid||'';
  var paid=(d.paid===undefined||d.paid===null||d.paid==='')?t:d.paid;
  return '<h2>إتمام البيع</h2><div class="total"><span>الإجمالي</span><span>'+money(t)+'</span></div>'+
   '<label>العميل</label><div class="row"><select id="cCust" data-chg="cCust" style="flex:1;min-width:0"><option value="">عميل نقدي (بدون اسم)</option>'+db.customers.map(function(c){return '<option value="'+c.id+'"'+(c.id===cid?' selected':'')+'>'+esc(c.name)+'</option>';}).join('')+'</select>'+
   '<button class="btn sec sm" data-act="saleNewCust" style="flex:none">+ عميل جديد</button></div>'+
   custBalHtml(cid,paid)+
   '<label>المبلغ المدفوع الآن (جنيه)</label><input id="cPaid" inputmode="decimal" value="'+paid+'">'+
   '<div class="mut" id="cNote">لو دفع أقل من الإجمالي، الباقي يتسجل دين على العميل.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="confirmSale">تأكيد وإصدار الفاتورة</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">رجوع</button>';
}
function saleCustForm(){
  return '<h2>عميل جديد</h2><div class="mut">هيتضاف للعملاء ونرجع نكمّل نفس الفاتورة، من غير ما تعيد بناء السلة.</div>'+
   '<label>الاسم</label><input id="nName" placeholder="مثال: عم صابر">'+
   '<label>رقم الموبايل (لو عايز)</label><input id="nPhone" inputmode="tel" placeholder="01xxxxxxxxx">'+
   '<div class="grid2"><div><label>دين قديم من النوته (لو فيه)</label><input id="nBal" inputmode="decimal" placeholder="0"></div><div><label>تاريخ الدين القديم</label><input id="nDate" type="date" value="'+dateInput()+'" max="'+dateInput()+'"></div></div>'+
   '<div style="height:14px"></div><button class="btn" data-act="saveSaleCust">حفظ وكمّل البيع</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="backToCheckout">رجوع للفاتورة</button>';
}
function saveSaleCust(){
  var nm=val('nName').trim();if(!nm){toast('اكتب اسم العميل');return;}
  var bal=Math.max(0,r2(num(val('nBal'))));
  var dt=parseDate(val('nDate'));
  if(bal>0&&!dt){toast('اختار تاريخ صحيح للدين القديم');return;}
  var dup=db.customers.filter(function(c){return c.name.trim()===nm;})[0];
  if(dup&&!confirm('فيه عميل بنفس الاسم ('+nm+'). تضيف عميل تاني بنفس الاسم؟'))return;
  var o={id:uid(),name:nm,phone:val('nPhone').trim(),openBal:bal,openDate:bal>0?dt:null,balance:bal};
  db.customers.push(o);
  if(!save()){db.customers=db.customers.filter(function(c){return c.id!==o.id;});return;}
  saleDraft=saleDraft||{};saleDraft.cid=o.id;
  openSheet(checkoutSheet());render();
  toast('اتضاف '+nm+' — كمّل البيع');
}
function confirmSale(){
  if(!writeGuard())return;
  var t=r2(cartTotal()),paid=r2(num(val('cPaid'))),cid=val('cCust');
  if(!cart.length)return;
  if(paid<0){toast('المبلغ غير صحيح');return;}
  if(paid>t)paid=t;
  var due=r2(t-paid);
  if(due>0&&!cid){toast('اختار عميل علشان نسجل الباقي دين عليه');return;}
  for(var i=0;i<cart.length;i++){var p=prod(cart[i].pid);if(!p||cart[i].qty>p.qty){toast('الكمية غير كافية: '+(p?p.name:''));return;}}
  var items=cart.map(function(l){var p=prod(l.pid);p.qty=r2(p.qty-l.qty);return {pid:p.id,name:p.name,unit:p.unit,qty:l.qty,price:p.sell,cost:p.buy};});
  var c=cid?cust(cid):null;
  var s={id:uid(),no:db.seq++,ts:Date.now(),customerId:cid||null,customerName:c?c.name:'',items:items,total:t,paid:paid,due:due};
  db.sales.push(s);if(!save())return;saleDraft=null;cart=[];render();showInvoice(s.id);
}
function invoiceHtml(s){
  var shop=db.shop.name||'المحل';
  return '<div class="inv" id="invoice"><h3>'+esc(shop)+'</h3>'+(db.shop.phone?'<div style="text-align:center">'+esc(db.shop.phone)+'</div>':'')+
   '<div style="text-align:center" class="mut">فاتورة رقم '+fmt(s.no)+'<br>'+dstr(s.ts)+'</div>'+
   '<div>العميل: <b>'+esc(s.customerName||'عميل نقدي')+'</b></div>'+
   '<table><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>'+
   s.items.map(function(i){return '<tr><td>'+esc(i.name)+'</td><td>'+fmt(i.qty)+' '+esc(i.unit)+'</td><td>'+fmt(i.price)+'</td><td>'+fmt(i.price*i.qty)+'</td></tr>';}).join('')+'</table>'+
   '<div class="row sp t"><span>الإجمالي</span><span>'+money(s.total)+'</span></div>'+
   '<div class="row sp"><span>المدفوع</span><span>'+money(s.paid)+'</span></div>'+
   (s.due>0?'<div class="row sp" style="color:#c62828"><span>المتبقي (آجل)</span><b>'+money(s.due)+'</b></div>':'')+
   '<div style="text-align:center;margin-top:14px" class="mut">شكراً لتعاملكم معنا</div></div>';
}
function invText(s){
  var t=(db.shop.name||'المحل')+'\nفاتورة رقم '+fmt(s.no)+' - '+dstr(s.ts)+'\n';
  if(s.customerName)t+='العميل: '+s.customerName+'\n';
  t+='-----------\n';
  s.items.forEach(function(i){t+=i.name+' × '+fmt(i.qty)+' = '+fmt(i.price*i.qty)+' جنيه\n';});
  t+='-----------\nالإجمالي: '+fmt(s.total)+' جنيه\nالمدفوع: '+fmt(s.paid)+' جنيه\n';
  if(s.due>0)t+='المتبقي: '+fmt(s.due)+' جنيه\n';
  return t+'شكراً لتعاملكم معنا';
}
function showInvoice(id){
  var s=db.sales.filter(function(x){return x.id===id;})[0];if(!s)return;
  openSheet(invoiceHtml(s)+'<div class="noprint"><div style="height:14px"></div><div class="grid2"><button class="btn" data-act="printInv">طباعة</button><button class="btn" data-act="shareInv" data-id="'+s.id+'">مشاركة</button></div><div style="height:8px"></div><button class="btn sec" data-act="closeSheet">تم</button></div>');
}
function shareInv(id){
  var s=db.sales.filter(function(x){return x.id===id;})[0];if(!s)return;
  var t=invText(s);
  if(navigator.share){navigator.share({text:t}).catch(function(){});}
  else{window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank');}
}

/* ---------- Buy ---------- */
function bTotal(){return bcart.reduce(function(s,l){return s+l.qty*l.cost;},0);}
function vBuy(){return '<div class="narrow">'+vBuy0()+'</div>';}
function vBuy0(){
  if(!db.products.length)return '<div class="empty">ضيف منتجاتك الأول من تبويب «المنتجات».</div>';
  var h='<div class="card"><label style="margin-top:0">اسم المورد</label><input id="bSup" placeholder="مثال: شركة النور" value="'+esc(bsupplier)+'"></div>';
  h+='<div class="card"><label style="margin-top:0">أضف صنف وارد</label><select id="bPick" data-chg="bPick"><option value="">اختار المنتج</option>'+db.products.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+'</option>';}).join('')+'</select></div>';
  if(bcart.length){
   h+='<div class="card"><h2>الأصناف الواردة</h2>'+bcart.map(function(l,i){var p=prod(l.pid);
    return '<div style="margin-bottom:12px"><div class="row sp"><b>'+esc(p.name)+'</b><button class="btn red sm" data-act="bdel" data-i="'+i+'">حذف</button></div>'+
'use strict';
var KEY='daftar_v1';
var db=load();
var rawSnap='';      // آخر نص اتقرا أو اتكتب في التخزين — بنقارن بيه قبل أي حفظ
var staleAlert=false;
var tab='sell';
var cart=[];       // sell cart [{pid,qty}]
var bcart=[];      // buy cart [{pid,qty,cost}]
var bsupplier='';
var q={sell:'',products:'',customers:''};

function load(){
  var d=null;
  try{var s=localStorage.getItem(KEY);if(s){var p=JSON.parse(s);if(p&&p.products)d=p;}}catch(e){}
  if(!d)d={shop:{name:'',phone:''},products:[],customers:[],sales:[],purchases:[],payments:[],seq:1,pseq:1};
  migrate(d);return d;
}
function creditDelta(d,cid){var x=0;d.sales.forEach(function(s){if(s.customerId===cid&&s.due>0)x+=s.due;});d.payments.forEach(function(p){if(p.customerId===cid)x-=p.amount;});(d.settlements||[]).forEach(function(s){if(s.customerId===cid)x-=s.before;});(d.carryovers||[]).forEach(function(z){if(z.customerId===cid)x+=z.amount;});return r2(x);}
function migrate(d){
  d.products=d.products||[];d.customers=d.customers||[];d.sales=d.sales||[];d.purchases=d.purchases||[];d.payments=d.payments||[];d.settlements=d.settlements||[];d.carryovers=d.carryovers||[];
  d.customers.forEach(function(c){
    if(typeof c.openBal!=='number'){c.openBal=r2(c.balance-creditDelta(d,c.id));c.openDate=null;}
  });
  return d;
}
function recalcAll(){db.customers.forEach(function(c){c.balance=r2((c.openBal||0)+creditDelta(db,c.id));});}
var META_KEY='daftar_meta_v1';
function rawNow(){try{return localStorage.getItem(KEY)||'';}catch(e){return '';}}
function isStale(){return rawNow()!==rawSnap;}
function save(){
  if(isStale()){conflict();return false;}
  recalcAll();
  var raw;
  try{raw=JSON.stringify(db);localStorage.setItem(KEY,raw);rawSnap=raw;}catch(e){toast('تعذر الحفظ: مساحة التخزين ممتلئة');return false;}
  if(hasData()){var m=getMeta();if(!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}}
  return true;
}
function writeGuard(){if(isStale()){conflict();return false;}return true;}
function adoptFresh(){
  rawSnap=rawNow();
  db=load();
  cart=cart.filter(function(l){return !!prod(l.pid);});
  bcart=bcart.filter(function(l){return !!prod(l.pid);});
  staleAlert=false;
  render();
}
function conflictSheet(){
  return '<h2>البيانات اتغيرت في تاب تاني</h2>'+
   '<div class="note warn" style="display:block;line-height:1.9">فيه تاب أو نافذة تانية على نفس الجهاز سجّلت بيانات أحدث من اللي على الشاشة دي. عشان ما نضيّعش أي حركة اتسجلت هناك، <b>الحفظ اتوقف</b> والعملية اللي كنت بتعملها ما اتسجلتش.</div>'+
   '<div class="mut" style="line-height:1.8">اضغط «تحديث البيانات» عشان تشوف آخر حاجة اتسجلت، وبعدها كرر العملية. والأفضل تفتح البرنامج في تاب واحد بس.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="reloadFresh">تحديث البيانات</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
function conflict(){
  staleAlert=true;closeSheet();render();openSheet(conflictSheet());
}
function staleBanner(){
  if(!isStale())return '';
  return '<div class="note warn"><span>البيانات اتغيرت في تاب أو نافذة تانية — الحفظ متوقف لحد ما تحدّث</span><button data-act="reloadFresh">تحديث</button></div>';
}
function getMeta(){try{var s=localStorage.getItem(META_KEY);if(s){var m=JSON.parse(s);if(m&&typeof m==='object')return m;}}catch(e){}return {};}
function saveMeta(m){try{localStorage.setItem(META_KEY,JSON.stringify(m));}catch(e){}}
function hasData(){return !!(db.products.length||db.sales.length||db.customers.length||db.purchases.length||db.payments.length);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){
  if(typeof v==='number')return v;
  var s=String(v==null?'':v).replace(/[٠-٩]/g,function(d){return d.charCodeAt(0)-1632;}).replace(/[۰-۹]/g,function(d){return d.charCodeAt(0)-1776;}).replace(/[٫،,]/g,'.').replace(/[^0-9.\-]/g,'');
  var n=parseFloat(s);return isNaN(n)?0:n;
}
function r2(n){return Math.round(n*100)/100;}
function fmt(n){return r2(n).toLocaleString('ar-EG',{maximumFractionDigits:2});}
function money(n){return fmt(n)+' جنيه';}
function dstr(ts){var d=new Date(ts);return d.toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'})+' - '+d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});}
function prod(id){return db.products.filter(function(p){return p.id===id;})[0];}
function cust(id){return db.customers.filter(function(c){return c.id===id;})[0];}
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.add('hidden');},2400);}
function $(s){return document.querySelector(s);}
function val(id){var e=document.getElementById(id);return e?e.value:'';}

var MQ=window.matchMedia('(min-width:900px)');
function desk(){return MQ.matches;}
var DAY=86400000,REMIND_DAYS=7;
function daysSince(ts){return ts?Math.floor((Date.now()-ts)/DAY):0;}
function agoTxt(ts){var d=daysSince(ts);if(d<=0)return 'النهاردة';if(d===1)return 'امبارح';return 'من '+fmt(d)+' يوم';}
function noteStrip(){
  var m=getMeta(),last=m.lastBackupAt||0;
  if(hasData()&&!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}
  if(!hasData())return '<div class="note"><span>البيانات بتتحفظ على الجهاز ده بس (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
  if(!last&&daysSince(m.firstDataAt||Date.now())>=1)return '<div class="note warn"><span>لسه ما حفظتش نسخة من بياناتك</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last&&daysSince(last)>=REMIND_DAYS)return '<div class="note warn"><span>آخر تصدير كان '+agoTxt(last)+' — الأفضل تحفظ واحدة</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last)return '<div class="note"><span>آخر تصدير للنسخة: '+agoTxt(last)+'</span><button data-act="goBackup">نسخة</button></div>';
  return '<div class="note"><span>بياناتك محفوظة على هذا الجهاز فقط (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
}
var TITLES={sell:'بيع جديد',products:'المنتجات والمخزن',buy:'شراء من مورد',customers:'العملاء والديون',report:'التقرير'};
var UNITS=['قطعة','كيلو','جرام','لتر','علبة','كرتونة','دستة','متر','شريط','زجاجة'];

function render(){
  $('#shopTitle').textContent=db.shop.name||'دفتر المحل';
  $('#screenTitle').textContent=TITLES[tab];
  [].forEach.call(document.querySelectorAll('#tabs button'),function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  var f={sell:vSell,products:vProducts,buy:vBuy,customers:vCustomers,report:vReport}[tab];
  $('#app').innerHTML=staleBanner()+noteStrip()+f();
}

/* ---------- Products ---------- */
function stockBadge(p){
  if(p.qty<=0)return '<span class="badge out">خلصان</span>';
  if(p.qty<=p.min)return '<span class="badge low">قليل</span>';
  return '';
}
function prodList(){
  var s=q.products.trim();
  var l=db.products.filter(function(p){return !s||p.name.indexOf(s)>-1;});
  if(!db.products.length)return '<div class="empty">لسه مفيش منتجات.<br>اضغط «إضافة منتج» وابدأ.</div>';
  if(!l.length)return '<div class="empty">مفيش نتيجة</div>';
  if(desk())return '<table class="tbl"><thead><tr><th>المنتج</th><th>سعر الشراء</th><th>سعر البيع</th><th>المخزون</th><th>الوحدة</th><th>حد التنبيه</th><th>الحالة</th></tr></thead><tbody>'+l.map(function(p){return '<tr data-act="editProd" data-id="'+p.id+'"><td><b>'+esc(p.name)+'</b></td><td>'+fmt(p.buy)+' ج</td><td>'+fmt(p.sell)+' ج</td><td><b>'+fmt(p.qty)+'</b></td><td>'+esc(p.unit)+'</td><td>'+fmt(p.min)+'</td><td>'+(stockBadge(p)||'<span class="badge">متوفر</span>')+'</td></tr>';}).join('')+'</tbody></table>';
  return l.map(function(p){return '<div class="item" data-act="editProd" data-id="'+p.id+'"><div class="row sp"><div class="nm">'+esc(p.name)+'</div>'+stockBadge(p)+'</div>'+
   '<div class="row sp mut"><span>شراء: '+fmt(p.buy)+' ج</span><span>بيع: <b style="color:#1b2a24">'+fmt(p.sell)+' ج</b></span><span>المخزون: <b style="color:#1b2a24">'+fmt(p.qty)+' '+esc(p.unit)+'</b></span></div></div>';}).join('');
}
function vProducts(){
  return '<button class="btn" data-act="newProd">+ إضافة منتج</button><div style="height:12px"></div>'+
   (db.products.length?'<input class="search" id="sProd" placeholder="ابحث عن منتج" value="'+esc(q.products)+'">':'')+'<div id="plist">'+prodList()+'</div>';
}
function prodForm(p){
  var n=!p;p=p||{name:'',buy:'',sell:'',qty:'',unit:'قطعة',min:5};
  return '<h2>'+(n?'منتج جديد':'تعديل المنتج')+'</h2>'+
   '<label>اسم المنتج</label><input id="fName" value="'+esc(p.name)+'" placeholder="مثال: سكر ١ كيلو">'+
   '<div class="grid2"><div><label>سعر الشراء (جنيه)</label><input id="fBuy" inputmode="decimal" value="'+(p.buy===''?'':p.buy)+'"></div>'+
   '<div><label>سعر البيع (جنيه)</label><input id="fSell" inputmode="decimal" value="'+(p.sell===''?'':p.sell)+'"></div></div>'+
   '<div class="grid2"><div><label>الكمية في المخزن</label><input id="fQty" inputmode="decimal" value="'+(p.qty===''?'':p.qty)+'"></div>'+
   '<div><label>الوحدة</label><select id="fUnit">'+UNITS.map(function(u){return '<option'+(u===p.unit?' selected':'')+'>'+u+'</option>';}).join('')+'</select></div></div>'+
   '<label>نبهني لما الكمية توصل لـ</label><input id="fMin" inputmode="decimal" value="'+p.min+'">'+
   '<div style="height:14px"></div><button class="btn" data-act="saveProd" data-id="'+(p.id||'')+'">حفظ</button>'+
   (n?'':'<div style="height:10px"></div><button class="btn red" data-act="delProd" data-id="'+p.id+'">حذف المنتج</button>')+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}
function saveProd(id){
  var name=val('fName').trim();if(!name){toast('اكتب اسم المنتج');return;}
  var sell=num(val('fSell'));if(sell<=0){toast('اكتب سعر البيع');return;}
  var o={name:name,buy:num(val('fBuy')),sell:sell,qty:num(val('fQty')),unit:val('fUnit'),min:num(val('fMin'))};
  if(o.qty<0){toast('الكمية لا تكون بالسالب');return;}
  if(id){var p=prod(id);for(var k in o)p[k]=o[k];}
  else{o.id=uid();db.products.push(o);}
  if(!save())return;closeSheet();render();toast('تم الحفظ');
}
'use strict';
var KEY='daftar_v1';
var db=load();
var rawSnap='';      // آخر نص اتقرا أو اتكتب في التخزين — بنقارن بيه قبل أي حفظ
var staleAlert=false;
var tab='sell';
var cart=[];       // sell cart [{pid,qty}]
var bcart=[];      // buy cart [{pid,qty,cost}]
var bsupplier='';
var q={sell:'',products:'',customers:''};

function load(){
  var d=null;
  try{var s=localStorage.getItem(KEY);if(s){var p=JSON.parse(s);if(p&&p.products)d=p;}}catch(e){}
  if(!d)d={shop:{name:'',phone:''},products:[],customers:[],sales:[],purchases:[],payments:[],seq:1,pseq:1};
  migrate(d);return d;
}
function creditDelta(d,cid){var x=0;d.sales.forEach(function(s){if(s.customerId===cid&&s.due>0)x+=s.due;});d.payments.forEach(function(p){if(p.customerId===cid)x-=p.amount;});(d.settlements||[]).forEach(function(s){if(s.customerId===cid)x-=s.before;});(d.carryovers||[]).forEach(function(z){if(z.customerId===cid)x+=z.amount;});return r2(x);}
function migrate(d){
  d.products=d.products||[];d.customers=d.customers||[];d.sales=d.sales||[];d.purchases=d.purchases||[];d.payments=d.payments||[];d.settlements=d.settlements||[];d.carryovers=d.carryovers||[];
  d.customers.forEach(function(c){
    if(typeof c.openBal!=='number'){c.openBal=r2(c.balance-creditDelta(d,c.id));c.openDate=null;}
  });
  return d;
}
function recalcAll(){db.customers.forEach(function(c){c.balance=r2((c.openBal||0)+creditDelta(db,c.id));});}
var META_KEY='daftar_meta_v1';
function rawNow(){try{return localStorage.getItem(KEY)||'';}catch(e){return '';}}
function isStale(){return rawNow()!==rawSnap;}
function save(){
  if(isStale()){conflict();return false;}
  recalcAll();
  var raw;
  try{raw=JSON.stringify(db);localStorage.setItem(KEY,raw);rawSnap=raw;}catch(e){toast('تعذر الحفظ: مساحة التخزين ممتلئة');return false;}
  if(hasData()){var m=getMeta();if(!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}}
  return true;
}
function writeGuard(){if(isStale()){conflict();return false;}return true;}
function adoptFresh(){
  rawSnap=rawNow();
  db=load();
  cart=cart.filter(function(l){return !!prod(l.pid);});
  bcart=bcart.filter(function(l){return !!prod(l.pid);});
  staleAlert=false;
  render();
}
function conflictSheet(){
  return '<h2>البيانات اتغيرت في تاب تاني</h2>'+
   '<div class="note warn" style="display:block;line-height:1.9">فيه تاب أو نافذة تانية على نفس الجهاز سجّلت بيانات أحدث من اللي على الشاشة دي. عشان ما نضيّعش أي حركة اتسجلت هناك، <b>الحفظ اتوقف</b> والعملية اللي كنت بتعملها ما اتسجلتش.</div>'+
   '<div class="mut" style="line-height:1.8">اضغط «تحديث البيانات» عشان تشوف آخر حاجة اتسجلت، وبعدها كرر العملية. والأفضل تفتح البرنامج في تاب واحد بس.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="reloadFresh">تحديث البيانات</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
function conflict(){
  staleAlert=true;closeSheet();render();openSheet(conflictSheet());
}
function staleBanner(){
  if(!isStale())return '';
  return '<div class="note warn"><span>البيانات اتغيرت في تاب أو نافذة تانية — الحفظ متوقف لحد ما تحدّث</span><button data-act="reloadFresh">تحديث</button></div>';
}
function getMeta(){try{var s=localStorage.getItem(META_KEY);if(s){var m=JSON.parse(s);if(m&&typeof m==='object')return m;}}catch(e){}return {};}
function saveMeta(m){try{localStorage.setItem(META_KEY,JSON.stringify(m));}catch(e){}}
function hasData(){return !!(db.products.length||db.sales.length||db.customers.length||db.purchases.length||db.payments.length);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){
  if(typeof v==='number')return v;
  var s=String(v==null?'':v).replace(/[٠-٩]/g,function(d){return d.charCodeAt(0)-1632;}).replace(/[۰-۹]/g,function(d){return d.charCodeAt(0)-1776;}).replace(/[٫،,]/g,'.').replace(/[^0-9.\-]/g,'');
  var n=parseFloat(s);return isNaN(n)?0:n;
}
function r2(n){return Math.round(n*100)/100;}
function fmt(n){return r2(n).toLocaleString('ar-EG',{maximumFractionDigits:2});}
function money(n){return fmt(n)+' جنيه';}
function dstr(ts){var d=new Date(ts);return d.toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'})+' - '+d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});}
function prod(id){return db.products.filter(function(p){return p.id===id;})[0];}
function cust(id){return db.customers.filter(function(c){return c.id===id;})[0];}
function toast(m){var t=document.getElementById('toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(toast.t);toast.t=setTimeout(function(){t.classList.add('hidden');},2400);}
function $(s){return document.querySelector(s);}
function val(id){var e=document.getElementById(id);return e?e.value:'';}

var MQ=window.matchMedia('(min-width:900px)');
function desk(){return MQ.matches;}
var DAY=86400000,REMIND_DAYS=7;
function daysSince(ts){return ts?Math.floor((Date.now()-ts)/DAY):0;}
function agoTxt(ts){var d=daysSince(ts);if(d<=0)return 'النهاردة';if(d===1)return 'امبارح';return 'من '+fmt(d)+' يوم';}
function noteStrip(){
  var m=getMeta(),last=m.lastBackupAt||0;
  if(hasData()&&!m.firstDataAt){m.firstDataAt=Date.now();saveMeta(m);}
  if(!hasData())return '<div class="note"><span>البيانات بتتحفظ على الجهاز ده بس (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
  if(!last&&daysSince(m.firstDataAt||Date.now())>=1)return '<div class="note warn"><span>لسه ما حفظتش نسخة من بياناتك</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last&&daysSince(last)>=REMIND_DAYS)return '<div class="note warn"><span>آخر تصدير كان '+agoTxt(last)+' — الأفضل تحفظ واحدة</span><button data-act="goBackup">احفظ نسخة</button></div>';
  if(last)return '<div class="note"><span>آخر تصدير للنسخة: '+agoTxt(last)+'</span><button data-act="goBackup">نسخة</button></div>';
  return '<div class="note"><span>بياناتك محفوظة على هذا الجهاز فقط (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';
}
var TITLES={sell:'بيع جديد',products:'المنتجات والمخزن',buy:'شراء من مورد',customers:'العملاء والديون',report:'التقرير'};
var UNITS=['قطعة','كيلو','جرام','لتر','علبة','كرتونة','دستة','متر','شريط','زجاجة'];

function render(){
  $('#shopTitle').textContent=db.shop.name||'دفتر المحل';
  $('#screenTitle').textContent=TITLES[tab];
  [].forEach.call(document.querySelectorAll('#tabs button'),function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  var f={sell:vSell,products:vProducts,buy:vBuy,customers:vCustomers,report:vReport}[tab];
  $('#app').innerHTML=staleBanner()+noteStrip()+f();
}

/* ---------- Products ---------- */
function stockBadge(p){
  if(p.qty<=0)return '<span class="badge out">خلصان</span>';
  if(p.qty<=p.min)return '<span class="badge low">قليل</span>';
  return '';
}
function prodList(){
  var s=q.products.trim();
  var l=db.products.filter(function(p){return !s||p.name.indexOf(s)>-1;});
  if(!db.products.length)return '<div class="empty">لسه مفيش منتجات.<br>اضغط «إضافة منتج» وابدأ.</div>';
  if(!l.length)return '<div class="empty">مفيش نتيجة</div>';
  if(desk())return '<table class="tbl"><thead><tr><th>المنتج</th><th>سعر الشراء</th><th>سعر البيع</th><th>المخزون</th><th>الوحدة</th><th>حد التنبيه</th><th>الحالة</th></tr></thead><tbody>'+l.map(function(p){return '<tr data-act="editProd" data-id="'+p.id+'"><td><b>'+esc(p.name)+'</b></td><td>'+fmt(p.buy)+' ج</td><td>'+fmt(p.sell)+' ج</td><td><b>'+fmt(p.qty)+'</b></td><td>'+esc(p.unit)+'</td><td>'+fmt(p.min)+'</td><td>'+(stockBadge(p)||'<span class="badge">متوفر</span>')+'</td></tr>';}).join('')+'</tbody></table>';
  return l.map(function(p){return '<div class="item" data-act="editProd" data-id="'+p.id+'"><div class="row sp"><div class="nm">'+esc(p.name)+'</div>'+stockBadge(p)+'</div>'+
   '<div class="row sp mut"><span>شراء: '+fmt(p.buy)+' ج</span><span>بيع: <b style="color:#1b2a24">'+fmt(p.sell)+' ج</b></span><span>المخزون: <b style="color:#1b2a24">'+fmt(p.qty)+' '+esc(p.unit)+'</b></span></div></div>';}).join('');
}
function vProducts(){
  return '<button class="btn" data-act="newProd">+ إضافة منتج</button><div style="height:12px"></div>'+
   (db.products.length?'<input class="search" id="sProd" placeholder="ابحث عن منتج" value="'+esc(q.products)+'">':'')+'<div id="plist">'+prodList()+'</div>';
}
function prodForm(p){
  var n=!p;p=p||{name:'',buy:'',sell:'',qty:'',unit:'قطعة',min:5};
  return '<h2>'+(n?'منتج جديد':'تعديل المنتج')+'</h2>'+
   '<label>اسم المنتج</label><input id="fName" value="'+esc(p.name)+'" placeholder="مثال: سكر ١ كيلو">'+
   '<div class="grid2"><div><label>سعر الشراء (جنيه)</label><input id="fBuy" inputmode="decimal" value="'+(p.buy===''?'':p.buy)+'"></div>'+
   '<div><label>سعر البيع (جنيه)</label><input id="fSell" inputmode="decimal" value="'+(p.sell===''?'':p.sell)+'"></div></div>'+
   '<div class="grid2"><div><label>الكمية في المخزن</label><input id="fQty" inputmode="decimal" value="'+(p.qty===''?'':p.qty)+'"></div>'+
   '<div><label>الوحدة</label><select id="fUnit">'+UNITS.map(function(u){return '<option'+(u===p.unit?' selected':'')+'>'+u+'</option>';}).join('')+'</select></div></div>'+
   '<label>نبهني لما الكمية توصل لـ</label><input id="fMin" inputmode="decimal" value="'+p.min+'">'+
   '<div style="height:14px"></div><button class="btn" data-act="saveProd" data-id="'+(p.id||'')+'">حفظ</button>'+
   (n?'':'<div style="height:10px"></div><button class="btn red" data-act="delProd" data-id="'+p.id+'">حذف المنتج</button>')+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}
function saveProd(id){
  var name=val('fName').trim();if(!name){toast('اكتب اسم المنتج');return;}
  var sell=num(val('fSell'));if(sell<=0){toast('اكتب سعر البيع');return;}
  var o={name:name,buy:num(val('fBuy')),sell:sell,qty:num(val('fQty')),unit:val('fUnit'),min:num(val('fMin'))};
  if(o.qty<0){toast('الكمية لا تكون بالسالب');return;}
  if(id){var p=prod(id);for(var k in o)p[k]=o[k];}
  else{o.id=uid();db.products.push(o);}
  if(!save())return;closeSheet();render();toast('تم الحفظ');
}

/* ---------- Sell ---------- */
function cartTotal(){return cart.reduce(function(s,l){var p=prod(l.pid);return s+(p?p.sell*l.qty:0);},0);}
function sellList(){
  var s=q.sell.trim();
  if(!db.products.length)return '<div class="empty">ضيف منتجاتك الأول من تبويب «المنتجات».</div>';
  var l=db.products.filter(function(p){return !s||p.name.indexOf(s)>-1;});
  if(!l.length)return '<div class="empty">مفيش نتيجة</div>';
  return l.map(function(p){return '<div class="item pick"><div class="grow"><div class="nm">'+esc(p.name)+'</div><div class="mut">'+fmt(p.sell)+' ج · متاح '+fmt(p.qty)+' '+esc(p.unit)+'</div></div>'+
   (p.qty>0?'<button class="btn sm" data-act="addCart" data-id="'+p.id+'">+ أضف</button>':'<span class="badge out">خلصان</span>')+'</div>';}).join('');
}
function cartHtml(){
  if(!cart.length)return desk()?'<div class="card empty">الفاتورة فاضية.<br>اختار أصناف من القائمة علشان تبدأ بيع.</div>':'';
  return '<div class="card"><h2>الفاتورة الحالية</h2>'+cart.map(function(l){var p=prod(l.pid);
   return '<div class="row" style="margin-bottom:10px"><div class="grow"><div class="nm">'+esc(p.name)+'</div><div class="mut">'+fmt(p.sell)+' × '+fmt(l.qty)+' = <b>'+fmt(p.sell*l.qty)+'</b> ج</div></div>'+
   '<div class="qty"><button data-act="qm" data-id="'+l.pid+'">−</button><input data-chg="cq" data-id="'+l.pid+'" inputmode="decimal" value="'+l.qty+'"><button data-act="qp" data-id="'+l.pid+'">+</button></div></div>';}).join('')+
   '<div class="total"><span>الإجمالي</span><span>'+money(cartTotal())+'</span></div>'+
   '<div class="row"><button class="btn" data-act="checkout">إتمام البيع</button><button class="btn red sm" data-act="clearCart">مسح</button></div></div>';
}
function vSell(){
  var h='<div class="sg"><div class="sg-cart">'+cartHtml()+'</div><div class="sg-list"><input class="search" id="sSell" placeholder="ابحث عن منتج" value="'+esc(q.sell)+'"><div id="slist">'+sellList()+'</div></div></div>';
  h+=salesHistory();
  return h;
}
function salesHistory(){
  if(!db.sales.length)return '';
  var l=db.sales.slice(-8).reverse();
  return '<h2 style="margin-top:20px">آخر الفواتير</h2>'+l.map(function(s){return '<div class="item" data-act="showInv" data-id="'+s.id+'"><div class="row sp"><b>فاتورة رقم '+fmt(s.no)+'</b><b>'+money(s.total)+'</b></div><div class="mut">'+esc(s.customerName||'عميل نقدي')+' · '+dstr(s.ts)+(s.due>0?' · <span class="badge debt">آجل '+fmt(s.due)+'</span>':'')+'</div></div>';}).join('');
}
function addCart(id){
  var p=prod(id);if(!p)return;
  var l=cart.filter(function(x){return x.pid===id;})[0];
  if(l){if(l.qty+1>p.qty){toast('المتاح '+fmt(p.qty)+' فقط');return;}l.qty=r2(l.qty+1);}
  else cart.push({pid:id,qty:1});
  render();
}
function setQty(id,v){
  var p=prod(id),l=cart.filter(function(x){return x.pid===id;})[0];if(!l)return;
  if(v<=0){cart=cart.filter(function(x){return x!==l;});}
  else if(v>p.qty){toast('المتاح '+fmt(p.qty)+' فقط');l.qty=p.qty;}
  else l.qty=v;
  render();
}
var saleDraft=null;   // مسودة شاشة البيع: العميل والمبلغ المدفوع لما نفتح شاشة فرعية ونرجع
function custBalHtml(cid,paidRaw){
  var c=cid?cust(cid):null;
  if(!c)return '<div class="note" id="cCustBal" style="display:block;line-height:1.8">عميل نقدي — مفيش رصيد مسجل عليه.</div>';
  var t=r2(cartTotal());
  var paid=paidRaw===undefined?t:Math.min(Math.max(r2(num(paidRaw)),0),t);
  var due=r2(t-paid),after=r2(c.balance+due);
  return '<div class="note'+(c.balance>0?' warn':'')+'" id="cCustBal" style="display:block;line-height:1.8">'+
   'الرصيد اللي عليه دلوقتي: <b>'+money(c.balance)+'</b>'+
   (due>0?'<br>بعد الفاتورة دي (آجل '+money(due)+'): <b>'+money(after)+'</b>':'<br>الفاتورة دي مدفوعة بالكامل — رصيده ما بيتغيرش')+
   '</div>';
}
function checkoutSheet(){
  var t=cartTotal(),d=saleDraft||{};
  var cid=d.cid||'';
  var paid=(d.paid===undefined||d.paid===null||d.paid==='')?t:d.paid;
  return '<h2>إتمام البيع</h2><div class="total"><span>الإجمالي</span><span>'+money(t)+'</span></div>'+
   '<label>العميل</label><div class="row"><select id="cCust" data-chg="cCust" style="flex:1;min-width:0"><option value="">عميل نقدي (بدون اسم)</option>'+db.customers.map(function(c){return '<option value="'+c.id+'"'+(c.id===cid?' selected':'')+'>'+esc(c.name)+'</option>';}).join('')+'</select>'+
   '<button class="btn sec sm" data-act="saleNewCust" style="flex:none">+ عميل جديد</button></div>'+
   custBalHtml(cid,paid)+
   '<label>المبلغ المدفوع الآن (جنيه)</label><input id="cPaid" inputmode="decimal" value="'+paid+'">'+
   '<div class="mut" id="cNote">لو دفع أقل من الإجمالي، الباقي يتسجل دين على العميل.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="confirmSale">تأكيد وإصدار الفاتورة</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">رجوع</button>';
}
function saleCustForm(){
  return '<h2>عميل جديد</h2><div class="mut">هيتضاف للعملاء ونرجع نكمّل نفس الفاتورة، من غير ما تعيد بناء السلة.</div>'+
   '<label>الاسم</label><input id="nName" placeholder="مثال: عم صابر">'+
   '<label>رقم الموبايل (لو عايز)</label><input id="nPhone" inputmode="tel" placeholder="01xxxxxxxxx">'+
   '<div class="grid2"><div><label>دين قديم من النوته (لو فيه)</label><input id="nBal" inputmode="decimal" placeholder="0"></div><div><label>تاريخ الدين القديم</label><input id="nDate" type="date" value="'+dateInput()+'" max="'+dateInput()+'"></div></div>'+
   '<div style="height:14px"></div><button class="btn" data-act="saveSaleCust">حفظ وكمّل البيع</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="backToCheckout">رجوع للفاتورة</button>';
}
function saveSaleCust(){
  var nm=val('nName').trim();if(!nm){toast('اكتب اسم العميل');return;}
  var bal=Math.max(0,r2(num(val('nBal'))));
  var dt=parseDate(val('nDate'));
  if(bal>0&&!dt){toast('اختار تاريخ صحيح للدين القديم');return;}
  var dup=db.customers.filter(function(c){return c.name.trim()===nm;})[0];
  if(dup&&!confirm('فيه عميل بنفس الاسم ('+nm+'). تضيف عميل تاني بنفس الاسم؟'))return;
  var o={id:uid(),name:nm,phone:val('nPhone').trim(),openBal:bal,openDate:bal>0?dt:null,balance:bal};
  db.customers.push(o);
  if(!save()){db.customers=db.customers.filter(function(c){return c.id!==o.id;});return;}
  saleDraft=saleDraft||{};saleDraft.cid=o.id;
  openSheet(checkoutSheet());render();
  toast('اتضاف '+nm+' — كمّل البيع');
}
function confirmSale(){
  if(!writeGuard())return;
  var t=r2(cartTotal()),paid=r2(num(val('cPaid'))),cid=val('cCust');
  if(!cart.length)return;
  if(paid<0){toast('المبلغ غير صحيح');return;}
  if(paid>t)paid=t;
  var due=r2(t-paid);
  if(due>0&&!cid){toast('اختار عميل علشان نسجل الباقي دين عليه');return;}
  for(var i=0;i<cart.length;i++){var p=prod(cart[i].pid);if(!p||cart[i].qty>p.qty){toast('الكمية غير كافية: '+(p?p.name:''));return;}}
  var items=cart.map(function(l){var p=prod(l.pid);p.qty=r2(p.qty-l.qty);return {pid:p.id,name:p.name,unit:p.unit,qty:l.qty,price:p.sell,cost:p.buy};});
  var c=cid?cust(cid):null;
  var s={id:uid(),no:db.seq++,ts:Date.now(),customerId:cid||null,customerName:c?c.name:'',items:items,total:t,paid:paid,due:due};
  db.sales.push(s);if(!save())return;saleDraft=null;cart=[];render();showInvoice(s.id);
}
function invoiceHtml(s){
  var shop=db.shop.name||'المحل';
  return '<div class="inv" id="invoice"><h3>'+esc(shop)+'</h3>'+(db.shop.phone?'<div style="text-align:center">'+esc(db.shop.phone)+'</div>':'')+
   '<div style="text-align:center" class="mut">فاتورة رقم '+fmt(s.no)+'<br>'+dstr(s.ts)+'</div>'+
   '<div>العميل: <b>'+esc(s.customerName||'عميل نقدي')+'</b></div>'+
   '<table><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>'+
   s.items.map(function(i){return '<tr><td>'+esc(i.name)+'</td><td>'+fmt(i.qty)+' '+esc(i.unit)+'</td><td>'+fmt(i.price)+'</td><td>'+fmt(i.price*i.qty)+'</td></tr>';}).join('')+'</table>'+
   '<div class="row sp t"><span>الإجمالي</span><span>'+money(s.total)+'</span></div>'+
   '<div class="row sp"><span>المدفوع</span><span>'+money(s.paid)+'</span></div>'+
   (s.due>0?'<div class="row sp" style="color:#c62828"><span>المتبقي (آجل)</span><b>'+money(s.due)+'</b></div>':'')+
   '<div style="text-align:center;margin-top:14px" class="mut">شكراً لتعاملكم معنا</div></div>';
}
function invText(s){
  var t=(db.shop.name||'المحل')+'\nفاتورة رقم '+fmt(s.no)+' - '+dstr(s.ts)+'\n';
  if(s.customerName)t+='العميل: '+s.customerName+'\n';
  t+='-----------\n';
  s.items.forEach(function(i){t+=i.name+' × '+fmt(i.qty)+' = '+fmt(i.price*i.qty)+' جنيه\n';});
  t+='-----------\nالإجمالي: '+fmt(s.total)+' جنيه\nالمدفوع: '+fmt(s.paid)+' جنيه\n';
  if(s.due>0)t+='المتبقي: '+fmt(s.due)+' جنيه\n';
  return t+'شكراً لتعاملكم معنا';
}
function showInvoice(id){
  var s=db.sales.filter(function(x){return x.id===id;})[0];if(!s)return;
  openSheet(invoiceHtml(s)+'<div class="noprint"><div style="height:14px"></div><div class="grid2"><button class="btn" data-act="printInv">طباعة</button><button class="btn" data-act="shareInv" data-id="'+s.id+'">مشاركة</button></div><div style="height:8px"></div><button class="btn sec" data-act="closeSheet">تم</button></div>');
}
function shareInv(id){
  var s=db.sales.filter(function(x){return x.id===id;})[0];if(!s)return;
  var t=invText(s);
  if(navigator.share){navigator.share({text:t}).catch(function(){});}
  else{window.open('https://wa.me/?text='+encodeURIComponent(t),'_blank');}
}

/* ---------- Buy ---------- */
function bTotal(){return bcart.reduce(function(s,l){return s+l.qty*l.cost;},0);}
function vBuy(){return '<div class="narrow">'+vBuy0()+'</div>';}
function vBuy0(){
  if(!db.products.length)return '<div class="empty">ضيف منتجاتك الأول من تبويب «المنتجات».</div>';
  var h='<div class="card"><label style="margin-top:0">اسم المورد</label><input id="bSup" placeholder="مثال: شركة النور" value="'+esc(bsupplier)+'"></div>';
  h+='<div class="card"><label style="margin-top:0">أضف صنف وارد</label><select id="bPick" data-chg="bPick"><option value="">اختار المنتج</option>'+db.products.map(function(p){return '<option value="'+p.id+'">'+esc(p.name)+'</option>';}).join('')+'</select></div>';
  if(bcart.length){
   h+='<div class="card"><h2>الأصناف الواردة</h2>'+bcart.map(function(l,i){var p=prod(l.pid);
    return '<div style="margin-bottom:12px"><div class="row sp"><b>'+esc(p.name)+'</b><button class="btn red sm" data-act="bdel" data-i="'+i+'">حذف</button></div>'+
    '<div class="grid2"><div><label>الكمية ('+esc(p.unit)+')</label><input data-chg="bq" data-i="'+i+'" inputmode="decimal" value="'+l.qty+'"></div><div><label>سعر الشراء للوحدة</label><input data-chg="bc" data-i="'+i+'" inputmode="decimal" value="'+l.cost+'"></div></div></div>';}).join('')+
    '<div class="total"><span>إجمالي التكلفة</span><span>'+money(bTotal())+'</span></div><button class="btn" data-act="confirmBuy">تسجيل الشراء وزيادة المخزن</button></div>';
  }
  if(db.purchases.length){
   h+='<h2 style="margin-top:20px">آخر المشتريات</h2>'+db.purchases.slice(-6).reverse().map(function(b){return '<div class="item"><div class="row sp"><b>'+esc(b.supplier||'مورد')+'</b><b>'+money(b.total)+'</b></div><div class="mut">'+b.items.map(function(i){return esc(i.name)+' ×'+fmt(i.qty);}).join('، ')+'<br>'+dstr(b.ts)+'</div></div>';}).join('');
  }
  return h;
}
function confirmBuy(){
  bsupplier=val('bSup')||bsupplier;
  if(!bcart.length)return;
  for(var i=0;i<bcart.length;i++){if(bcart[i].qty<=0){toast('اكتب كمية صحيحة');return;}}
  var items=bcart.map(function(l){var p=prod(l.pid);p.qty=r2(p.qty+l.qty);p.buy=l.cost;return {pid:p.id,name:p.name,qty:l.qty,cost:l.cost};});
  db.purchases.push({id:uid(),ts:Date.now(),supplier:bsupplier.trim(),items:items,total:r2(bTotal())});
  if(!save())return;bcart=[];bsupplier='';render();toast('تم تسجيل الشراء وزاد المخزن');
}

/* ---------- Statements / carry-over / settlements ---------- */
function dOnly(ts){return new Date(ts).toLocaleDateString('ar-EG',{year:'numeric',month:'long',day:'numeric'});}
function dateInput(ts){var d=new Date(ts==null?Date.now():ts);return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate());}
function parseDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v)||v>dateInput())return null;var d=new Date(v+'T00:00:00');return Number.isFinite(+d)&&dateInput(+d)===v?+d:null;}
function stmtEntries(c){
  var e=[];
  if(c.openBal!==0)e.push({ts:c.openDate||0,kind:'open',label:'رصيد قديم من النوته',amt:c.openBal});
  db.carryovers.forEach(function(z){if(z.customerId===c.id)e.push({ts:z.ts,kind:'open',amt:z.amount});});
  db.sales.forEach(function(s){if(s.customerId===c.id&&s.due>0)e.push({ts:s.ts,kind:'sale',no:s.no,items:s.items,total:s.total,paid:s.paid,amt:s.due});});
  db.payments.forEach(function(p){if(p.customerId===c.id)e.push({ts:p.ts,kind:'pay',label:'دفعة',amt:-p.amount});});
  (db.settlements||[]).forEach(function(x){if(x.customerId===c.id)e.push({ts:x.ts,kind:'settle',note:x.note,amt:-x.before,before:x.before,received:x.received,writtenOff:x.amount});});
  e.sort(function(a,b){return a.ts-b.ts;});
  var run=0;e.forEach(function(x){run=r2(run+x.amt);x.run=run;});
  return e;
}
function stmtHtml(c){
  var e=stmtEntries(c),h='<h2>كشف حساب</h2><div class="nm" style="font-size:20px">'+esc(c.name)+'</div>'+
   '<div class="total"><span>المستحق عليه</span><span>'+money(c.balance)+'</span></div>';
  if(!e.length)h+='<div class="empty">مفيش حركات على الحساب</div>';
  else h+=e.slice().reverse().map(function(x){
    var line;
    if(x.kind==='open')line='<div class="row sp"><b>'+(x.ts?'رصيد قديم (من النوته)':'فرق الرصيد من النسخة القديمة')+'</b><b style="color:#c62828">'+fmt(x.amt)+'</b></div>';
    else if(x.kind==='pay')line='<div class="row sp"><b>دفعة</b><b style="color:#0f6b4f">'+fmt(-x.amt)+'</b></div>';
    else if(x.kind==='settle')line='<div class="row sp"><b>تسوية'+(x.note?' · '+esc(x.note):'')+'</b><b style="color:#6b7a73">'+money(x.before)+'</b></div><div class="mut">اتحصّل '+money(x.received)+' · اتشطب '+money(x.writtenOff)+'</div>';
    else line='<div class="row sp"><b>فاتورة رقم '+fmt(x.no)+'</b><b style="color:#c62828">'+fmt(x.amt)+'</b></div><div class="mut">'+x.items.map(function(i){return esc(i.name)+' × '+fmt(i.qty);}).join('، ')+'<br>الإجمالي '+money(x.total)+' · المدفوع وقت البيع '+money(x.paid)+'</div>';
    return '<div class="item" style="box-shadow:none;border:1px solid var(--line)">'+line+'<div class="mut" style="margin-top:4px">'+(x.ts?dOnly(x.ts):'التاريخ غير مسجل')+' · الرصيد بعدها: <b>'+fmt(x.run)+'</b> ج</div></div>';
  }).join('');
  h+='<div style="height:12px"></div>';
  h+='<button class="btn sec" data-act="custMenu" data-id="'+c.id+'">رجوع للزبون</button><div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
  return h;
}
function settleSheet(c){
  return '<h2>تسوية دين</h2><div class="nm" style="font-size:19px">'+esc(c.name)+'</div>'+
   '<div class="total"><span>المستحق عليه</span><span>'+money(c.balance)+'</span></div>'+
   '<label>المبلغ اللي اتحصّل (جنيه)</label><input id="stAmt" inputmode="decimal" value="0">'+
   '<label>سبب التسوية</label><input id="stNote" placeholder="مثال: اتفاق مع الزبون">'+
   '<div class="note" style="display:block;line-height:1.8">التسوية بتقفل الرصيد الحالي. اللي استلمته بيتسجل كمبلغ محصّل، والباقي بيتشطب. المبلغ الأصلي والتاريخ والسبب بيفضلوا في كشف الحساب.</div>'+
   '<button class="btn" data-act="doSettle" data-id="'+c.id+'">تسجيل التسوية</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="custMenu" data-id="'+c.id+'">رجوع</button>';
}
var carry=[],carryDate=0;
function carrySheet(){
  var tot=carry.reduce(function(s,r){return s+r.amt;},0);
  var h='<h2>ترحيل ديون من النوته</h2><div class="mut">اكتب اسم الزبون والمبلغ اللي عليه في النوته واضغط «ضيف». كرر لكل اللي في النوته، وبعدين «حفظ الكل». الأرصدة بتتسجل بتاريخ النوته، ومفيش فواتير وهمية.</div>'+
   '<label>تاريخ النوته</label><input id="cvDate" type="date" value="'+dateInput(carryDate||Date.now())+'">'+
   '<div class="grid2"><div><label>اسم الزبون</label><input id="cvName" placeholder="مثال: عم صابر"></div><div><label>المبلغ عليه (جنيه)</label><input id="cvAmt" inputmode="decimal" placeholder="0"></div></div>'+
   '<div style="height:10px"></div><button class="btn" data-act="carryAdd">+ ضيف للقائمة</button>';
  if(carry.length){
    h+='<div class="sep"></div><div class="mut">'+fmt(carry.length)+' زبون · إجمالي '+money(tot)+'</div>';
    h+=carry.map(function(r,i){return '<div class="item" style="box-shadow:none;border:1px solid var(--line)"><div class="row sp"><div class="nm">'+esc(r.name)+'<div class="mut">'+dOnly(r.date)+'</div></div><div class="row"><b>'+fmt(r.amt)+' ج</b><button class="btn red sm" data-act="carryDel" data-i="'+i+'">حذف</button></div></div></div>';}).join('');
    h+='<div style="height:10px"></div><button class="btn" data-act="carrySave">حفظ الكل ('+fmt(carry.length)+')</button><div style="height:8px"></div>';
  }
  h+='<button class="btn sec" data-act="closeSheet">إغلاق</button>';
  return h;
}
function carryAdd(){
  var nm=val('cvName').trim(),a=r2(num(val('cvAmt')));
  carryDate=parseDate(val('cvDate'));
  if(!carryDate){toast('اختار تاريخ صحيح للدين');return;}
  if(!nm){toast('اكتب اسم الزبون');return;}
  if(a<=0){toast('اكتب المبلغ');return;}
  if(carry.some(function(r){return r.name===nm;})){toast('الاسم موجود في القائمة. راجع المبلغ قبل الحفظ');return;}
  var matches=db.customers.filter(function(c){return c.name.trim()===nm;});
  if(matches.length>1){toast('أكتر من عميل بنفس الاسم. ميّز الأسماء الأول');return;}
  if(matches.length===1&&!confirm('ضيف '+money(a)+' على حساب '+nm+' الموجود؟'))return;
  carry.push({name:nm,amt:a,date:carryDate,cid:matches.length?matches[0].id:null});
  openSheet(carrySheet());
  var n=document.getElementById('cvName');if(n)n.focus();
}
function carrySave(){
  if(!carry.length)return;
  if(carry.some(function(r){return r.cid?!cust(r.cid):db.customers.some(function(c){return c.name.trim()===r.name;});})){toast('قائمة العملاء اتغيرت. راجع السطور قبل الحفظ');return;}
  var added=0,merged=0;
  carry.forEach(function(r){
    var ex=r.cid?cust(r.cid):null;
    if(ex){db.carryovers.push({id:uid(),customerId:ex.id,ts:r.date,amount:r.amt});merged++;}
    else{db.customers.push({id:uid(),name:r.name,phone:'',openBal:r.amt,openDate:r.date,balance:r.amt});added++;}
  });
  carry=[];carryDate=0;save();closeSheet();render();
  toast('اترحل '+fmt(added+merged)+' زبون'+(merged?' (منهم '+fmt(merged)+' كان موجود)':''));
}

/* ---------- Customers ---------- */
function hasHistory(c){return !!c.openBal||stmtEntries(c).length>0||db.sales.some(function(x){return x.customerId===c.id;});}
function hasSettle(id){return (db.settlements||[]).some(function(x){return x.customerId===id;});}
function cBadge(c){
  if(c.balance>0)return '<span class="badge debt">عليه '+money(c.balance)+'</span>';
  if(hasSettle(c.id))return '<span class="badge set">مقفول بتسوية</span>';
  return '<span class="badge">مسدد</span>';
}
function custList(){
  var s=q.customers.trim();
  if(!db.customers.length)return '<div class="empty">لسه مفيش عملاء.</div>';
  var l=db.customers.filter(function(c){return !s||c.name.indexOf(s)>-1||(c.phone||'').indexOf(s)>-1;});
  return l.map(function(c){return '<div class="item" data-act="custMenu" data-id="'+c.id+'"><div class="row sp"><div class="nm">'+esc(c.name)+'</div>'+cBadge(c)+'</div><div class="mut">'+esc(c.phone||'بدون رقم')+(c.openBal>0?' · قديم '+fmt(c.openBal):'')+'</div></div>';}).join('')||'<div class="empty">مفيش نتيجة</div>';
}
function vCustomers(){
  var tot=db.customers.reduce(function(s,c){return s+c.balance;},0);
  return '<div class="stat wide neg" style="margin-bottom:12px"><span class="mut">إجمالي الديون عند العملاء</span><b>'+money(tot)+'</b></div>'+
   '<div class="grid2"><button class="btn" data-act="newCust">+ إضافة عميل</button><button class="btn sec" data-act="carry">ترحيل ديون من النوته</button></div><div style="height:12px"></div>'+
   (db.customers.length?'<input class="search" id="sCust" placeholder="ابحث بالاسم أو الرقم" value="'+esc(q.customers)+'">':'')+'<div id="clist">'+custList()+'</div>';
}
function custForm(c){
  var n=!c;c=c||{name:'',phone:'',openBal:'',openDate:Date.now()};
  return '<h2>'+(n?'عميل جديد':'تعديل العميل')+'</h2><label>الاسم</label><input id="cName" value="'+esc(c.name)+'">'+
   '<label>رقم الموبايل</label><input id="cPhone" inputmode="tel" value="'+esc(c.phone)+'" placeholder="01xxxxxxxxx">'+
   (n?'<label>دين قديم من النوتة (لو فيه)</label><input id="cBal" inputmode="decimal"><label>تاريخ الدين القديم</label><input id="cDate" type="date" value="'+dateInput()+'" max="'+dateInput()+'">':'')+
   (n?'':'<div class="mut" style="margin-top:8px">المستحق عليه دلوقتي: '+money(c.balance)+' = الدين القديم + الآجل − الدفعات − التسويات</div>')+
   '<div style="height:14px"></div><button class="btn" data-act="saveCust" data-id="'+(c.id||'')+'">حفظ</button>'+
   (n?'':'<div style="height:10px"></div><button class="btn red" data-act="delCust" data-id="'+c.id+'">حذف العميل</button>')+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}
function custMenu(id){
  var c=cust(id);
  var phone=(c.phone||'').replace(/\D/g,'');
  var wa=phone?('https://wa.me/'+(phone.charAt(0)==='0'?'2'+phone:phone)+'?text='+encodeURIComponent('أهلاً '+c.name+'، المبلغ المستحق عليك لدى '+(db.shop.name||'المحل')+' هو '+fmt(c.balance)+' جنيه. شكراً لك.')):'';
  var pay=db.payments.filter(function(p){return p.customerId===id;}).slice(-3).reverse();
  return '<h2>'+esc(c.name)+'</h2><div class="mut">'+esc(c.phone||'بدون رقم')+'</div><div class="total"><span>المستحق عليه</span><span>'+money(c.balance)+'</span></div>'+
   (c.openBal>0?'<div class="mut">منهم رصيد قديم من النوته: '+money(c.openBal)+' ('+(c.openDate?dOnly(c.openDate):'التاريخ غير مسجل')+')</div>':'')+
   (hasSettle(id)?'<div class="mut" style="color:#55607a">فيه تسوية على الحساب — التفاصيل في كشف الحساب</div>':'')+
   '<label>تسجيل دفعة (جنيه)</label><input id="payAmt" inputmode="decimal" placeholder="المبلغ المدفوع">'+
   '<div style="height:10px"></div><button class="btn" data-act="doPay" data-id="'+id+'">تسجيل الدفعة</button>'+
   (pay.length?'<div class="sep"></div><div class="mut">آخر الدفعات</div>'+pay.map(function(p){return '<div class="row sp mut"><span>'+dOnly(p.ts)+'</span><b>'+money(p.amount)+'</b></div>';}).join(''):'')+
   '<div style="height:10px"></div><button class="btn sec" data-act="stmt" data-id="'+id+'">كشف الحساب (كل الحركات)</button>'+
   (c.balance>0?'<div style="height:8px"></div><button class="btn sec" data-act="settle" data-id="'+id+'">تسوية الدين</button>':'')+
   '<div style="height:10px"></div><div class="grid2">'+(wa&&c.balance>0?'<a class="btn sec" style="text-decoration:none;text-align:center" target="_blank" href="'+wa+'">تذكير واتساب</a>':'<span></span>')+'<button class="btn sec" data-act="editCust" data-id="'+id+'">تعديل البيانات</button></div>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
function doPay(id){
  var c=cust(id),a=r2(num(val('payAmt')));
  if(a<=0){toast('اكتب المبلغ');return;}
  if(a>c.balance){toast('المبلغ أكبر من المستحق ('+fmt(c.balance)+')');return;}
  db.payments.push({id:uid(),ts:Date.now(),customerId:id,amount:a});
  if(!save())return;closeSheet();render();toast('تم تسجيل الدفعة');
}

/* ---------- Report ---------- */
function vReport(){
  var now=new Date(),d0=new Date(now.getFullYear(),now.getMonth(),now.getDate()).getTime(),m0=new Date(now.getFullYear(),now.getMonth(),1).getTime();
  var sd=0,sm=0,pm=0,cd=0,cm=0,cnt=0;
  db.sales.forEach(function(s){
    if(s.ts>=m0){sm+=s.total;cm++;s.items.forEach(function(i){pm+=(i.price-i.cost)*i.qty;});}
    if(s.ts>=d0){sd+=s.total;cd++;}
  });
  var low=db.products.filter(function(p){return p.qty<=p.min;}).sort(function(a,b){return a.qty-b.qty;});
  var stockVal=db.products.reduce(function(s,p){return s+p.qty*p.buy;},0);
  var debts=db.customers.reduce(function(s,c){return s+c.balance;},0);
  var h='<div class="stats"><div class="stat"><span class="mut">مبيعات اليوم</span><b id="rDay">'+money(sd)+'</b><span class="mut">'+fmt(cd)+' فاتورة</span></div>'+
   '<div class="stat"><span class="mut">مبيعات الشهر</span><b id="rMonth">'+money(sm)+'</b><span class="mut">'+fmt(cm)+' فاتورة</span></div>'+
   '<div class="stat wide"><span class="mut">ربح الشهر (البيع − تكلفة الشراء)</span><b id="rProfit">'+money(pm)+'</b></div>'+
   '<div class="stat"><span class="mut">قيمة المخزون (بسعر الشراء)</span><b style="font-size:20px">'+money(stockVal)+'</b></div>'+
   '<div class="stat neg"><span class="mut">ديون العملاء</span><b style="font-size:20px">'+money(debts)+'</b></div></div>';
  h+='<div class="rgrid">';
  h+='<div class="card"><h2>منتجات قربت تخلص</h2>'+(low.length?low.map(function(p){return '<div class="row sp" style="margin-bottom:8px"><span>'+esc(p.name)+'</span><span class="badge '+(p.qty<=0?'out':'low')+'">'+(p.qty<=0?'خلصان':'باقي '+fmt(p.qty)+' '+esc(p.unit))+'</span></div>';}).join(''):'<div class="mut">كل المنتجات كميتها كويسة</div>')+'</div>';
  h+='<div class="card"><h2>إعدادات المحل</h2><label style="margin-top:0">اسم المحل (يظهر في الفاتورة)</label><input id="shopName" value="'+esc(db.shop.name)+'">'+
   '<label>رقم تليفون المحل</label><input id="shopPhone" inputmode="tel" value="'+esc(db.shop.phone)+'"><div style="height:10px"></div><button class="btn" data-act="saveShop">حفظ</button></div>';
  h+='<div class="card"><h2>نسخة احتياطية</h2><div class="mut">بياناتك محفوظة على هذا الجهاز وهذا المتصفح فقط، ومفيش مزامنة تلقائية. النسخة ملف واحد فيه كل حاجة، تحفظه في درايف أو على الكمبيوتر، وترجع منه في أي وقت.</div><div class="total"><span>آخر تصدير</span><span>'+(getMeta().lastBackupAt?esc(dstr(getMeta().lastBackupAt)):'مفيش')+'</span></div><div class="grid2"><button class="btn sec" data-act="backup">حفظ نسخة</button><button class="btn sec" data-act="restore">استرجاع نسخة</button></div><input type="file" id="rfile" accept=".json,application/json" style="display:none"></div>';
  h+='</div>';
  return h;
}
function counts(d){return {products:d.products.length,sales:d.sales.length,customers:d.customers.length,purchases:d.purchases.length,payments:d.payments.length,settlements:(d.settlements||[]).length};}
function debtsTotal(d){return d.customers.reduce(function(s,c){return s+(c.balance||0);},0);}
function pad2(n){return (n<10?'0':'')+n;}
function stamp(){var d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())+'-'+pad2(d.getHours())+pad2(d.getMinutes());}
function backupName(){var nm=(db.shop.name||'').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,20);return 'daftar-elmahal'+(nm?'-'+nm:'')+'-backup-'+stamp()+'.json';}
function backupPayload(){return {app:'daftar-elmahal',format:1,exportedAt:Date.now(),shopName:db.shop.name||'',counts:counts(db),data:db};}
function backupText(){return JSON.stringify(backupPayload(),null,1);}
function markBackup(){var m=getMeta();m.lastBackupAt=Date.now();saveMeta(m);}
function shareOK(){try{var f=new File(['x'],'a.json',{type:'application/json'});return !!(navigator.canShare&&navigator.canShare({files:[f]}));}catch(e){return false;}}
function downloadBackup(){
  var txt=backupText(),name=backupName(),b=new Blob([txt],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},30000);
  markBackup();closeSheet();render();toast('بدأ تنزيل النسخة. راجع ملفات التنزيل');
}
function shareBackup(){
  var txt=backupText(),name=backupName();
  try{
    var f=new File([txt],name,{type:'application/json'});
    if(navigator.canShare&&navigator.canShare({files:[f]})){
      navigator.share({files:[f],title:'نسخة احتياطية - دفتر المحل'}).then(function(){markBackup();closeSheet();render();toast('تم تسليم الملف للمشاركة. تأكد من حفظه');}).catch(function(err){if(err&&err.name==='AbortError'){return;}downloadBackup();});
      return;
    }
  }catch(e){}
  downloadBackup();
}
function backupSheet(){
  var last=getMeta().lastBackupAt||0,c=counts(db);
  return '<h2>حفظ نسخة احتياطية</h2>'+
   '<div class="mut">النسخة فيها كل حاجة: المنتجات والمخزون، الفواتير، المشتريات، العملاء والديون والدفعات، وإعدادات المحل.</div>'+
   '<div class="total"><span>آخر تصدير</span><span>'+(last?esc(dstr(last)):'مفيش')+'</span></div>'+
   '<div class="mut">'+fmt(c.products)+' منتج · '+fmt(c.sales)+' فاتورة · '+fmt(c.customers)+' عميل · ديون '+money(debtsTotal(db))+'</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="doDownload">نزّل الملف على الموبايل</button>'+
   (shareOK()?'<div style="height:10px"></div><button class="btn sec" data-act="doShare">مشاركة ملف النسخة</button>':'')+
   '<div style="height:12px"></div><div class="mut" style="font-size:14px">اسم الملف:<br><bdi dir="ltr" style="display:inline-block;word-break:break-all">'+esc(backupName())+'</bdi><br>الملف فيه بيانات العملاء والديون من غير تشفير. ارفعه بنفسك على درايف خاص بيك أو احتفظ بيه على الكمبيوتر.</div>'+
   '<div style="height:10px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
var pending=null;
function validDb(d){
  var obj=function(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);};
  var str=function(v){return typeof v==='string';};
  var id=function(v){return str(v)&&/^[a-z0-9]{1,80}$/i.test(v);};
  var finite=function(v){return Number.isFinite(v)&&Math.abs(v)<=1e14;};
  var date=function(v){return Number.isSafeInteger(v)&&v>0&&v<8640000000000000;};
  var records=function(list,valid){
    var ids=new Set();return Array.isArray(list)&&list.every(function(r){if(!obj(r)||!id(r.id)||ids.has(r.id)||!valid(r))return false;ids.add(r.id);return true;});
  };
  var items=function(list,extra){return Array.isArray(list)&&list.every(function(i){return obj(i)&&id(i.pid)&&str(i.name)&&finite(i.qty)&&finite(i.cost)&&extra(i);});};
  return obj(d)&&obj(d.shop)&&str(d.shop.name)&&str(d.shop.phone)&&
   Number.isSafeInteger(d.seq)&&d.seq>0&&Number.isSafeInteger(d.pseq)&&d.pseq>0&&
   records(d.products,function(p){return str(p.name)&&str(p.unit)&&[p.qty,p.buy,p.sell,p.min].every(finite);})&&
   records(d.customers,function(c){return str(c.name)&&str(c.phone)&&finite(c.balance)&&c.balance>=0&&
     (!Object.prototype.hasOwnProperty.call(c,'openBal')||(finite(c.openBal)&&(c.openDate===null||date(c.openDate))));})&&
   records(d.sales,function(x){return Number.isSafeInteger(x.no)&&x.no>0&&x.no<d.seq&&date(x.ts)&&(x.customerId===null||id(x.customerId))&&str(x.customerName)&&[x.total,x.paid,x.due].every(finite)&&items(x.items,function(i){return str(i.unit)&&finite(i.price);});})&&
   records(d.purchases,function(x){return date(x.ts)&&str(x.supplier)&&finite(x.total)&&items(x.items,function(){return true;});})&&
   records(d.payments,function(x){return date(x.ts)&&id(x.customerId)&&finite(x.amount)&&x.amount>0;})&&
   (d.carryovers===undefined||records(d.carryovers,function(x){return date(x.ts)&&id(x.customerId)&&finite(x.amount)&&x.amount>0;}))&&
   (d.settlements===undefined||records(d.settlements,function(x){return date(x.ts)&&id(x.customerId)&&str(x.note)&&[x.before,x.received,x.amount].every(finite)&&x.received>=0&&x.amount>0&&x.before===r2(x.received+x.amount);}));
}
function parseBackup(txt){
  var o=JSON.parse(txt), wrapped=o&&Object.prototype.hasOwnProperty.call(o,'data');
  if(wrapped&&(o.app!=='daftar-elmahal'||o.format!==1))throw Error('unsupported format');
  var d=wrapped?o.data:o;
  if(!validDb(d))throw Error('invalid backup');
  migrate(d);
  if(!d.customers.every(function(c){return r2(c.openBal+creditDelta(d,c.id))===c.balance;}))throw Error('inconsistent balance');
  return d;
}
function restorePreview(d,fname){
  var c=counts(d),cur=counts(db);
  var more=function(n){return '<br>'+fmt(n.purchases)+' عملية شراء · '+fmt(n.payments)+' دفعة · '+fmt(n.settlements)+' تسوية';};
  return '<h2>استرجاع نسخة</h2><div class="mut">الملف:<br><bdi dir="ltr" class="backup-filename">'+esc(fname)+'</bdi></div>'+
   '<div class="card" style="box-shadow:none;border:1px solid var(--line);margin-top:10px"><b>اللي في الملف</b><div class="mut" style="margin-top:6px">'+fmt(c.products)+' منتج · '+fmt(c.sales)+' فاتورة · '+fmt(c.customers)+' عميل · ديون '+money(debtsTotal(d))+more(c)+'</div></div>'+
   '<div class="card" style="box-shadow:none;border:1px solid var(--line)"><b>اللي عندك دلوقتي (هيتشال)</b><div class="mut" style="margin-top:6px">'+fmt(cur.products)+' منتج · '+fmt(cur.sales)+' فاتورة · '+fmt(cur.customers)+' عميل · ديون '+money(debtsTotal(db))+more(cur)+'</div></div>'+
   '<div class="note warn" style="display:block;line-height:1.8"><b>تحذير:</b> الاسترجاع بيمسح كل البيانات اللي عندك حالياً ويحط مكانها اللي في الملف. احفظ نسخة من بياناتك الحالية قبل الاسترجاع لو محتاجها.</div>'+
   '<button class="btn red" data-act="doRestore">امسح الحالي واسترجع الملف</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}

/* ---------- Sheet ---------- */
function openSheet(h){$('#toast').classList.add('hidden');$('#sheetBody').innerHTML=h;$('#sheet').classList.remove('hidden');$('#sheetBody').scrollTop=0;}
function closeSheet(){$('#sheet').classList.add('hidden');$('#sheetBody').innerHTML='';}

/* ---------- Events ---------- */
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-tab],[data-act]');if(!t)return;
  if(t.dataset.tab){tab=t.dataset.tab;render();window.scrollTo(0,0);return;}
  var a=t.dataset.act,id=t.dataset.id;
  switch(a){
    case 'closeSheet':pending=null;saleDraft=null;closeSheet();break;
    case 'reloadFresh':adoptFresh();closeSheet();toast('اتحدثت البيانات — كرر العملية');break;
    case 'saleNewCust':saleDraft={cid:val('cCust')||'',paid:val('cPaid')};openSheet(saleCustForm());break;
    case 'backToCheckout':openSheet(checkoutSheet());break;
    case 'saveSaleCust':if(!writeGuard())break;saveSaleCust();break;
    case 'dataNote':openSheet('<h2>أين بياناتك؟</h2><div style="line-height:1.9">بياناتك (المنتجات والفواتير والعملاء والديون) محفوظة <b>على هذا الجهاز وهذا المتصفح فقط</b>. مفيش سيرفر ومفيش مزامنة تلقائية.<br><br>لو غيّرت الموبايل أو مسحت بيانات المتصفح، البيانات بتضيع إلا لو حفظت نسخة احتياطية.<br><br><b>النسخة الاحتياطية:</b> ملف واحد فيه كل حاجة. حفظه في درايف أو على الكمبيوتر، ويبقى معاك بره الموبايل.<br><br><b>ترجع بياناتك:</b><br>١. من شاشة التقرير اضغط «استرجاع نسخة».<br>٢. اختار الملف.<br>٣. راجع اللي في الملف واضغط تأكيد.<br><br>اعمل نسخة كل فترة قصيرة، مش لما الموبايل يضيع.</div><div style="height:14px"></div><button class="btn" data-act="goBackup">فتح النسخة الاحتياطية</button><div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>');break;
    case 'goBackup':closeSheet();openSheet(backupSheet());break;
    case 'newProd':openSheet(prodForm());break;
    case 'editProd':openSheet(prodForm(prod(id)));break;
    case 'saveProd':if(!writeGuard())break;saveProd(id);break;
    case 'delProd':if(!writeGuard())break;if(confirm('حذف هذا المنتج؟')){db.products=db.products.filter(function(p){return p.id!==id;});cart=cart.filter(function(l){return l.pid!==id;});bcart=bcart.filter(function(l){return l.pid!==id;});save();closeSheet();render();}break;
    case 'addCart':addCart(id);break;
    case 'qp':var l=cart.filter(function(x){return x.pid===id;})[0];if(l)setQty(id,r2(l.qty+1));break;
    case 'qm':var l2=cart.filter(function(x){return x.pid===id;})[0];if(l2)setQty(id,r2(l2.qty-1));break;
    case 'clearCart':cart=[];render();break;
    case 'checkout':openSheet(checkoutSheet());break;
    case 'confirmSale':confirmSale();break;
    case 'showInv':showInvoice(id);break;
    case 'printInv':window.print();break;
    case 'shareInv':shareInv(id);break;
    case 'bdel':bcart.splice(+t.dataset.i,1);render();break;
    case 'confirmBuy':if(!writeGuard())break;confirmBuy();break;
    case 'newCust':openSheet(custForm());break;
    case 'editCust':openSheet(custForm(cust(id)));break;
    case 'custMenu':openSheet(custMenu(id));break;
    case 'saveCust':
      if(!writeGuard())break;
      var nm=val('cName').trim();if(!nm){toast('اكتب الاسم');return;}
      var o={name:nm,phone:val('cPhone').trim(),openBal:Math.max(0,r2(num(val('cBal')))),openDate:parseDate(val('cDate'))};
      if(id){var c=cust(id);c.name=o.name;c.phone=o.phone;}
      else{if(o.openBal&&!o.openDate){toast('اختار تاريخ صحيح للدين');break;}o.id=uid();o.balance=o.openBal;db.customers.push(o);}
      if(!save())break;closeSheet();render();toast('تم الحفظ');break;
    case 'stmt':openSheet(stmtHtml(cust(id)));break;
    case 'settle':openSheet(settleSheet(cust(id)));break;
    case 'doSettle':
      if(!writeGuard())break;
      var cs=cust(id),raw=val('stAmt').trim(),amt=r2(num(raw)),nt=val('stNote').trim();
      if(!cs)break;
      if(!Number.isFinite(amt)||amt<0||!/^([0-9٠-٩۰-۹]+)([.,٫،][0-9٠-٩۰-۹]{1,2})?$/.test(raw)||!nt){toast('اكتب المبلغ المحصّل وسبب التسوية');break;}
      if(amt>cs.balance){toast('المبلغ أكبر من المستحق ('+fmt(cs.balance)+')');break;}
      var wo=r2(cs.balance-amt);
      if(wo<=0){toast('لو اتحصّل المبلغ كله، سجّله كدفعة');break;}
      if(!confirm('هيتقفل رصيد '+cs.name+' ('+money(cs.balance)+'). اتحصّل '+money(amt)+' وهيتشطب '+money(wo)+'. تأكد؟'))break;
      db.settlements.push({id:uid(),ts:Date.now(),customerId:id,before:cs.balance,received:amt,amount:wo,note:nt});
      if(!save())break;openSheet(custMenu(id));render();toast('اتسجلت التسوية');break;
    case 'carry':openSheet(carrySheet());break;
    case 'carryAdd':carryAdd();break;
    case 'carryDel':carry.splice(+t.dataset.i,1);openSheet(carrySheet());break;
    case 'carrySave':if(!writeGuard())break;carrySave();break;
    case 'delCust':
      if(!writeGuard())break;
      var dc=cust(id);
      if(dc&&dc.balance>0){toast('عليه '+fmt(dc.balance)+' جنيه — اعمل تسوية بدل الحذف');break;}
      if(dc&&hasHistory(dc)){toast('الحذف غير متاح لعميل له حركات مسجلة');break;}
      if(dc&&confirm('حذف هذا العميل؟')){db.customers=db.customers.filter(function(c){return c.id!==id;});save();closeSheet();render();}
      break;
    case 'doPay':if(!writeGuard())break;doPay(id);break;
    case 'saveShop':if(!writeGuard())break;db.shop.name=val('shopName').trim();db.shop.phone=val('shopPhone').trim();if(!save())break;render();toast('تم الحفظ');break;
    case 'backup':openSheet(backupSheet());break;
    case 'restore':if(cart.length||bcart.length||carry.length){if(!confirm('فيه شغل لسه ما اتحفظش. الاسترجاع هيلغيه. تكمّل؟'))break;}$('#rfile').click();break;
    case 'doDownload':downloadBackup();break;
    case 'doShare':shareBackup();break;
    case 'doRestore':
      if(!writeGuard())break;
      if(pending){
        try{localStorage.setItem(KEY,JSON.stringify(pending.d));}catch(e){toast('الاسترجاع ما تمش. بياناتك الحالية زي ما هي');break;}
        db=pending.d;pending=null;cart=[];bcart=[];bsupplier='';carry=[];carryDate=0;
        rawSnap=rawNow();
        saveMeta({firstDataAt:Date.now()});closeSheet();render();toast('تم استرجاع البيانات');
      }
      break;
  }
});
document.addEventListener('change',function(e){
  var t=e.target;
  if(t.id==='rfile'){var f=t.files[0];if(!f)return;t.value='';pending=null;if(f.size>12*1024*1024){toast('حجم الملف كبير جداً');return;}var r=new FileReader();r.onerror=function(){toast('الملف ما اتقراش');};r.onload=function(){try{var d=parseBackup(r.result);pending={d:d,name:f.name};openSheet(restorePreview(d,f.name));}catch(x){toast('الملف مش نسخة صالحة');}t.value='';};r.readAsText(f);return;}
  var c=t.dataset.chg;if(!c)return;
  if(c==='cCust'){var nb=document.getElementById('cCustBal');if(nb)nb.outerHTML=custBalHtml(t.value,val('cPaid'));return;}
  if(c==='cq')setQty(t.dataset.id,r2(num(t.value)));
  else if(c==='bPick'){if(t.value){bsupplier=val('bSup')||bsupplier;var p=prod(t.value);var ex=bcart.filter(function(l){return l.pid===p.id;})[0];if(!ex)bcart.push({pid:p.id,qty:1,cost:p.buy});render();}}
  else if(c==='bq'){bsupplier=val('bSup')||bsupplier;bcart[+t.dataset.i].qty=r2(num(t.value));render();}
  else if(c==='bc'){bsupplier=val('bSup')||bsupplier;bcart[+t.dataset.i].cost=r2(num(t.value));render();}
});
document.addEventListener('keydown',function(e){
  if(e.key!=='Enter')return;
  if(e.target.id==='cvName'){var a=document.getElementById('cvAmt');if(a){a.focus();e.preventDefault();}}
  else if(e.target.id==='cvAmt'){carryAdd();e.preventDefault();}
});
document.addEventListener('input',function(e){
  var t=e.target;
  if(t.id==='sProd'){q.products=t.value;$('#plist').innerHTML=prodList();}
  else if(t.id==='sSell'){q.sell=t.value;$('#slist').innerHTML=sellList();}
  else if(t.id==='sCust'){q.customers=t.value;$('#clist').innerHTML=custList();}
  else if(t.id==='bSup'){bsupplier=t.value;}
  else if(t.id==='cPaid'){var nb=document.getElementById('cCustBal');if(nb)nb.outerHTML=custBalHtml(val('cCust'),t.value);}
});
if(MQ.addEventListener)MQ.addEventListener('change',function(){render();});
window.addEventListener('storage',function(e){
  if(e.key!==null&&e.key!==KEY)return;
  if(!isStale())return;
  if($('#sheet').classList.contains('hidden')&&!carry.length){adoptFresh();toast('البيانات اتحدثت من تاب تاني');}
  else{staleAlert=true;render();}
});
rawSnap=rawNow();
render();
})();
