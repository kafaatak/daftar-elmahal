(function(){
'use strict';
var KEY='daftar_v1';
var db=load();
var tab='sell';
var cart=[];       // sell cart [{pid,qty}]
var bcart=[];      // buy cart [{pid,qty,cost}]
var bsupplier='';
var q={sell:'',products:'',customers:''};

function load(){
  try{var s=localStorage.getItem(KEY);if(s){var d=JSON.parse(s);if(d&&d.products)return d;}}catch(e){}
  return {shop:{name:'',phone:''},products:[],customers:[],sales:[],purchases:[],payments:[],seq:1,pseq:1};
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(db));}catch(e){toast('تعذر الحفظ: مساحة التخزين ممتلئة');}}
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
function noteStrip(){return '<div class="note"><span>بياناتك محفوظة على هذا الجهاز فقط (مفيش مزامنة تلقائية)</span><button data-act="dataNote">التفاصيل</button></div>';}
var TITLES={sell:'بيع جديد',products:'المنتجات والمخزن',buy:'شراء من مورد',customers:'العملاء والديون',report:'التقرير'};
var UNITS=['قطعة','كيلو','جرام','لتر','علبة','كرتونة','دستة','متر','شريط','زجاجة'];

function render(){
  $('#shopTitle').textContent=db.shop.name||'دفتر المحل';
  $('#screenTitle').textContent=TITLES[tab];
  [].forEach.call(document.querySelectorAll('#tabs button'),function(b){b.classList.toggle('on',b.dataset.tab===tab);});
  var f={sell:vSell,products:vProducts,buy:vBuy,customers:vCustomers,report:vReport}[tab];
  $('#app').innerHTML=noteStrip()+f();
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
  save();closeSheet();render();toast('تم الحفظ');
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
function checkoutSheet(){
  var t=cartTotal();
  return '<h2>إتمام البيع</h2><div class="total"><span>الإجمالي</span><span>'+money(t)+'</span></div>'+
   '<label>العميل</label><select id="cCust" data-chg="cCust"><option value="">عميل نقدي (بدون اسم)</option>'+db.customers.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>';}).join('')+'</select>'+
   '<label>المبلغ المدفوع الآن (جنيه)</label><input id="cPaid" inputmode="decimal" value="'+t+'">'+
   '<div class="mut" id="cNote">لو دفع أقل من الإجمالي، الباقي يتسجل دين على العميل.</div>'+
   '<div style="height:14px"></div><button class="btn" data-act="confirmSale">تأكيد وإصدار الفاتورة</button>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">رجوع</button>';
}
function confirmSale(){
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
  if(c&&due>0)c.balance=r2(c.balance+due);
  db.sales.push(s);save();cart=[];render();showInvoice(s.id);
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
  save();bcart=[];bsupplier='';render();toast('تم تسجيل الشراء وزاد المخزن');
}

/* ---------- Customers ---------- */
function custList(){
  var s=q.customers.trim();
  if(!db.customers.length)return '<div class="empty">لسه مفيش عملاء.</div>';
  var l=db.customers.filter(function(c){return !s||c.name.indexOf(s)>-1||(c.phone||'').indexOf(s)>-1;});
  return l.map(function(c){return '<div class="item" data-act="custMenu" data-id="'+c.id+'"><div class="row sp"><div class="nm">'+esc(c.name)+'</div>'+(c.balance>0?'<span class="badge debt">عليه '+money(c.balance)+'</span>':'<span class="badge">مسدد</span>')+'</div><div class="mut">'+esc(c.phone||'بدون رقم')+'</div></div>';}).join('')||'<div class="empty">مفيش نتيجة</div>';
}
function vCustomers(){
  var tot=db.customers.reduce(function(s,c){return s+c.balance;},0);
  return '<div class="stat wide neg" style="margin-bottom:12px"><span class="mut">إجمالي الديون عند العملاء</span><b>'+money(tot)+'</b></div>'+
   '<button class="btn" data-act="newCust">+ إضافة عميل</button><div style="height:12px"></div>'+
   (db.customers.length?'<input class="search" id="sCust" placeholder="ابحث بالاسم أو الرقم" value="'+esc(q.customers)+'">':'')+'<div id="clist">'+custList()+'</div>';
}
function custForm(c){
  var n=!c;c=c||{name:'',phone:'',balance:0};
  return '<h2>'+(n?'عميل جديد':'تعديل العميل')+'</h2><label>الاسم</label><input id="cName" value="'+esc(c.name)+'">'+
   '<label>رقم الموبايل</label><input id="cPhone" inputmode="tel" value="'+esc(c.phone)+'" placeholder="01xxxxxxxxx">'+
   '<label>'+(n?'دين قديم عليه (لو فيه)':'المبلغ المستحق عليه')+'</label><input id="cBal" inputmode="decimal" value="'+c.balance+'">'+
   '<div style="height:14px"></div><button class="btn" data-act="saveCust" data-id="'+(c.id||'')+'">حفظ</button>'+
   (n?'':'<div style="height:10px"></div><button class="btn red" data-act="delCust" data-id="'+c.id+'">حذف العميل</button>')+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إلغاء</button>';
}
function custMenu(id){
  var c=cust(id);
  var phone=(c.phone||'').replace(/\D/g,'');
  var wa=phone?('https://wa.me/'+(phone.charAt(0)==='0'?'2'+phone:phone)+'?text='+encodeURIComponent('أهلاً '+c.name+'، المبلغ المستحق عليك لدى '+(db.shop.name||'المحل')+' هو '+fmt(c.balance)+' جنيه. شكراً لك.')):'';
  var pay=db.payments.filter(function(p){return p.customerId===id;}).slice(-4).reverse();
  return '<h2>'+esc(c.name)+'</h2><div class="mut">'+esc(c.phone||'بدون رقم')+'</div><div class="total"><span>المستحق عليه</span><span>'+money(c.balance)+'</span></div>'+
   '<label>تسجيل دفعة (جنيه)</label><input id="payAmt" inputmode="decimal" placeholder="المبلغ المدفوع">'+
   '<div style="height:10px"></div><button class="btn" data-act="doPay" data-id="'+id+'">تسجيل الدفعة</button>'+
   (pay.length?'<div class="sep"></div><div class="mut">آخر الدفعات</div>'+pay.map(function(p){return '<div class="row sp mut"><span>'+dstr(p.ts)+'</span><b>'+money(p.amount)+'</b></div>';}).join(''):'')+
   '<div style="height:10px"></div><div class="grid2">'+(wa&&c.balance>0?'<a class="btn sec" style="text-decoration:none;text-align:center" target="_blank" href="'+wa+'">تذكير واتساب</a>':'<span></span>')+'<button class="btn sec" data-act="editCust" data-id="'+id+'">تعديل البيانات</button></div>'+
   '<div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>';
}
function doPay(id){
  var c=cust(id),a=r2(num(val('payAmt')));
  if(a<=0){toast('اكتب المبلغ');return;}
  if(a>c.balance){toast('المبلغ أكبر من المستحق ('+fmt(c.balance)+')');return;}
  c.balance=r2(c.balance-a);db.payments.push({id:uid(),ts:Date.now(),customerId:id,amount:a});
  save();closeSheet();render();toast('تم تسجيل الدفعة');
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
  h+='<div class="card"><h2>نسخة احتياطية</h2><div class="mut">بياناتك محفوظة على هذا الجهاز وهذا المتصفح فقط، ومفيش مزامنة تلقائية. لنقلها لموبايل أو كمبيوتر تاني: اضغط «حفظ نسخة»، ابعت الملف للجهاز التاني، وهناك اضغط «استرجاع نسخة».</div><div style="height:10px"></div><div class="grid2"><button class="btn sec" data-act="backup">حفظ نسخة</button><button class="btn sec" data-act="restore">استرجاع نسخة</button></div><input type="file" id="rfile" accept=".json,application/json" style="display:none"></div>';
  h+='</div>';
  return h;
}
function backup(){
  var b=new Blob([JSON.stringify(db)],{type:'application/json'});var a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='daftar-backup-'+new Date().toISOString().slice(0,10)+'.json';document.body.appendChild(a);a.click();a.remove();
}

/* ---------- Sheet ---------- */
function openSheet(h){$('#sheetBody').innerHTML=h;$('#sheet').classList.remove('hidden');$('#sheetBody').scrollTop=0;}
function closeSheet(){$('#sheet').classList.add('hidden');$('#sheetBody').innerHTML='';}

/* ---------- Events ---------- */
document.addEventListener('click',function(e){
  var t=e.target.closest('[data-tab],[data-act]');if(!t)return;
  if(t.dataset.tab){tab=t.dataset.tab;render();window.scrollTo(0,0);return;}
  var a=t.dataset.act,id=t.dataset.id;
  switch(a){
    case 'closeSheet':closeSheet();break;
    case 'dataNote':openSheet('<h2>أين بياناتك؟</h2><div style="line-height:1.9">بياناتك (المنتجات والفواتير والعملاء) محفوظة <b>على هذا الجهاز وهذا المتصفح فقط</b>. مفيش سيرفر ومفيش مزامنة تلقائية.<br><br>لو غيّرت الموبايل أو مسحت بيانات المتصفح، البيانات بتضيع إلا لو حفظت نسخة احتياطية.<br><br><b>لنقل بياناتك لجهاز تاني (موبايل أو كمبيوتر):</b><br>١. من شاشة التقرير اضغط «حفظ نسخة».<br>٢. ابعت الملف للجهاز التاني (واتساب مثلاً).<br>٣. هناك افتح التطبيق واضغط «استرجاع نسخة» واختار الملف.</div><div style="height:14px"></div><button class="btn" data-act="goBackup">فتح النسخة الاحتياطية</button><div style="height:8px"></div><button class="btn sec" data-act="closeSheet">إغلاق</button>');break;
    case 'goBackup':closeSheet();tab='report';render();window.scrollTo(0,0);break;
    case 'newProd':openSheet(prodForm());break;
    case 'editProd':openSheet(prodForm(prod(id)));break;
    case 'saveProd':saveProd(id);break;
    case 'delProd':if(confirm('حذف هذا المنتج؟')){db.products=db.products.filter(function(p){return p.id!==id;});cart=cart.filter(function(l){return l.pid!==id;});bcart=bcart.filter(function(l){return l.pid!==id;});save();closeSheet();render();}break;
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
    case 'confirmBuy':confirmBuy();break;
    case 'newCust':openSheet(custForm());break;
    case 'editCust':openSheet(custForm(cust(id)));break;
    case 'custMenu':openSheet(custMenu(id));break;
    case 'saveCust':
      var nm=val('cName').trim();if(!nm){toast('اكتب الاسم');return;}
      var o={name:nm,phone:val('cPhone').trim(),balance:Math.max(0,r2(num(val('cBal'))))};
      if(id){var c=cust(id);c.name=o.name;c.phone=o.phone;c.balance=o.balance;}else{o.id=uid();db.customers.push(o);}
      save();closeSheet();render();toast('تم الحفظ');break;
    case 'delCust':if(confirm('حذف هذا العميل؟')){db.customers=db.customers.filter(function(c){return c.id!==id;});save();closeSheet();render();}break;
    case 'doPay':doPay(id);break;
    case 'saveShop':db.shop.name=val('shopName').trim();db.shop.phone=val('shopPhone').trim();save();render();toast('تم الحفظ');break;
    case 'backup':backup();break;
    case 'restore':$('#rfile').click();break;
  }
});
document.addEventListener('change',function(e){
  var t=e.target;
  if(t.id==='rfile'){var f=t.files[0];if(!f)return;var r=new FileReader();r.onload=function(){try{var d=JSON.parse(r.result);if(!d.products||!d.sales)throw 0;if(confirm('استرجاع النسخة هيمسح البيانات الحالية. متأكد؟')){db=d;save();render();toast('تم الاسترجاع');}}catch(x){toast('الملف غير صالح');}};r.readAsText(f);return;}
  var c=t.dataset.chg;if(!c)return;
  if(c==='cq')setQty(t.dataset.id,r2(num(t.value)));
  else if(c==='bPick'){if(t.value){bsupplier=val('bSup')||bsupplier;var p=prod(t.value);var ex=bcart.filter(function(l){return l.pid===p.id;})[0];if(!ex)bcart.push({pid:p.id,qty:1,cost:p.buy});render();}}
  else if(c==='bq'){bsupplier=val('bSup')||bsupplier;bcart[+t.dataset.i].qty=r2(num(t.value));render();}
  else if(c==='bc'){bsupplier=val('bSup')||bsupplier;bcart[+t.dataset.i].cost=r2(num(t.value));render();}
});
document.addEventListener('input',function(e){
  var t=e.target;
  if(t.id==='sProd'){q.products=t.value;$('#plist').innerHTML=prodList();}
  else if(t.id==='sSell'){q.sell=t.value;$('#slist').innerHTML=sellList();}
  else if(t.id==='sCust'){q.customers=t.value;$('#clist').innerHTML=custList();}
  else if(t.id==='bSup'){bsupplier=t.value;}
});
if(MQ.addEventListener)MQ.addEventListener('change',function(){render();});
render();
})();
