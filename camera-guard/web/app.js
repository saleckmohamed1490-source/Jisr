const $=id=>document.getElementById(id);let ITEMS={},T=localStorage.cgt||"",mode="login",seen=null,sound=false,timer;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(b){const r=await fetch(window.CG_API,{method:"POST",headers:{"content-type":"application/json","x-cg-token":T},body:JSON.stringify(b)});
 const j=await r.json().catch(()=>({error:"خطأ"}));if(r.status===401&&T&&b.action!=="login"){logout(true);}if(!r.ok)throw new Error(j.error||"خطأ");return j}
function show(a){$("auth").classList.toggle("hide",a);$("app").classList.toggle("hide",!a)}
function logout(local){if(!local&&T)api({action:"logout"}).catch(()=>{});T="";localStorage.removeItem("cgt");clearInterval(timer);seen=null;show(false)}
$("out").onclick=()=>logout();
$("sw").onclick=()=>{mode=mode==="login"?"signup":"login";const l=mode==="login";$("ttl").textContent=l?"مرحبًا بعودتك":"إنشاء حساب جديد";$("sub").textContent=l?"سجّل الدخول لمتابعة إنذارات مجمّعك":"أنشئ حسابك برمز الدعوة";$("go").textContent=l?"دخول":"إنشاء الحساب";$("sw").textContent=l?"إنشاء حساب":"تسجيل الدخول";$("swt").textContent=l?"ليس لديك حساب؟":"لديك حساب؟";$("invr").classList.toggle("hide",l);$("ae").textContent=""};
const toast=m=>{const e=$("toast");e.textContent=m;e.classList.remove("hide");setTimeout(()=>e.classList.add("hide"),2500)};
["em","pw","inv"].forEach(i=>$(i).addEventListener("keydown",e=>{if(e.key==="Enter")$("go").click()}));
$("go").onclick=async()=>{$("ae").textContent="";$("go").disabled=true;try{const j=await api({action:mode,email:$("em").value,password:$("pw").value,invite:$("inv").value});T=j.token;localStorage.cgt=T;$("pw").value="";start()}catch(e){$("ae").textContent=e.message}$("go").disabled=false};
$("snd").onclick=async()=>{sound=true;if("Notification"in window)Notification.requestPermission();beep();$("snd").textContent="🔔 مفعّل";toast("تم تفعيل التنبيه الصوتي")};
function beep(){try{const c=new AudioContext(),o=c.createOscillator();o.frequency.value=880;o.connect(c.destination);o.start();setTimeout(()=>o.stop(),600)}catch{}}
async function sites(){const {sites}=await api({action:"sites"});
 const on=s=>s.last_seen&&Date.now()-new Date(s.last_seen)<180000;
 $("sites").innerHTML=sites.map(s=>`<div class="site"><b>${esc(s.name)}</b><span class="badge ${on(s)?"on":""}">${on(s)?"متصل":s.last_seen?"غير متصل • "+new Date(s.last_seen).toLocaleString("ar"):"لم يتصل بعد"}</span><span class="mut">${s.alerts} إنذار</span><div class="acts"><button class="d sm" data-del="${esc(s.id)}">حذف الموقع</button></div></div>`).join("")||'<div class="empty">لا توجد مواقع بعد. أضف موقعك الأول من الأسفل.</div>';
 const cur=$("flt").value;$("flt").innerHTML='<option value="">كل المواقع</option>'+sites.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");$("flt").value=cur;
 document.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("حذف الموقع وكل إنذاراته؟")){await api({action:"site_delete",id:b.dataset.del});sites_();alerts()}})}
const sites_=()=>sites().catch(()=>{});
$("sc").onclick=async()=>{try{const j=await api({action:"site_create",name:$("sn").value});$("sn").value="";
 $("sk").innerHTML=`<div class="keybox"><b>مفتاح الموقع</b> <span class="mut">— انسخه الآن، لن يظهر مرة أخرى. ضعه في إعدادات الوكيل المحلي.</span><code>${esc(j.key)}</code><div class="mut">رابط السحابة:</div><code>${esc(window.CG_API)}</code></div>`;sites_()}catch(e){alert(e.message)}};
$("flt").onchange=()=>alerts();
async function alerts(){try{const j=await api({action:"alerts",limit:200,site_id:$("flt").value||undefined});
 $("n_t").textContent=j.stats.total;$("n_r").textContent=j.stats.real;$("n_f").textContent=j.stats.false;
 if(seen!==null&&j.items.length&&!seen.has(j.items[0].id)&&j.items[0].label==null){if(sound){beep();if(Notification.permission==="granted")new Notification("🚨 إنذار",{body:j.items[0].camera+" - "+j.items[0].site_name})}}
 ITEMS=Object.fromEntries(j.items.map(i=>[i.id,i]));chart(j.items);
 seen=new Set(j.items.map(i=>i.id));
 $("list").innerHTML=j.items.map(a=>`<div class="al"><div class="im">${a.image_url?`<img src="${esc(a.image_url)}" loading="lazy" data-o="${esc(a.id)}" style="cursor:zoom-in">`:"لا توجد صورة"}</div><div class="bd"><div class="hd"><b>${esc(a.camera)}</b><span class="tag ${a.label||"new"}">${a.label==="real"?"حقيقي":a.label==="false"?"إنذار خاطئ":"جديد"}</span></div><span class="mut">${esc(a.site_name)} • ${new Date(a.created_at).toLocaleString("ar")}</span><div class="acts"><button class="s sm" data-l="real" data-id="${esc(a.id)}">حقيقي</button><button class="s sm" data-l="false" data-id="${esc(a.id)}">خاطئ</button><button class="d sm" data-x="${esc(a.id)}">حذف</button></div></div></div>`).join("")||'<div class="empty" style="grid-column:1/-1">لا توجد إنذارات. عندما يرصد الوكيل حالة ستظهر هنا فورًا.</div>';
 document.querySelectorAll("[data-o]").forEach(b=>b.onclick=()=>openM(b.dataset.o));
 document.querySelectorAll("[data-l]").forEach(b=>b.onclick=async()=>{await api({action:"alert_label",id:b.dataset.id,label:b.dataset.l});alerts()});
 document.querySelectorAll("[data-x]").forEach(b=>b.onclick=async()=>{await api({action:"alert_delete",id:b.dataset.x});alerts()})}catch{}}
function chart(items){const days=[];for(let i=6;i>=0;i--){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-i);days.push({d,n:0})}
 items.forEach(a=>{const t=new Date(a.created_at);t.setHours(0,0,0,0);const x=days.find(k=>k.d.getTime()===t.getTime());if(x)x.n++});
 const mx=Math.max(1,...days.map(k=>k.n));
 $("chart").innerHTML='<div class="bars">'+days.map(k=>`<div class="bar"><span class="v">${k.n}</span><i style="height:${Math.round(k.n/mx*100)}%"></i><span class="l">${k.d.toLocaleDateString("ar",{weekday:"short"})}</span></div>`).join("")+"</div>"}
function openM(id){const a=ITEMS[id];if(!a)return;const t=new Date(a.created_at);
 $("mb").innerHTML=`<div class="mim">${a.image_url?`<img src="${esc(a.image_url)}">`:""}</div><div class="mi"><div class="hd"><b>${esc(a.camera)}</b><span class="tag ${a.label||"new"}">${a.label==="real"?"حقيقي":a.label==="false"?"إنذار خاطئ":"جديد"}</span></div>
 <div class="tl"><div><span class="mut">الموقع</span><b>${esc(a.site_name)}</b></div><div><span class="mut">التاريخ</span><b>${t.toLocaleDateString("ar")}</b></div><div><span class="mut">الوقت</span><b>${t.toLocaleTimeString("ar")}</b></div></div>
 <div class="acts"><button class="sm" data-ml="real">تأكيد: حقيقي</button><button class="s sm" data-ml="false">إنذار خاطئ</button><button class="d sm" data-md="1">حذف</button></div></div>`;
 $("modal").classList.remove("hide");
 $("mb").querySelectorAll("[data-ml]").forEach(b=>b.onclick=async()=>{await api({action:"alert_label",id,label:b.dataset.ml});closeM();alerts();toast("تم الحفظ")});
 $("mb").querySelector("[data-md]").onclick=async()=>{if(confirm("حذف هذا الإنذار؟")){await api({action:"alert_delete",id});closeM();alerts()}}}
function closeM(){$("modal").classList.add("hide")}
$("mx").onclick=closeM;$("modal").onclick=e=>{if(e.target===$("modal"))closeM()};document.addEventListener("keydown",e=>{if(e.key==="Escape")closeM()});
function start(){show(true);sites_();alerts();clearInterval(timer);timer=setInterval(alerts,5000)}
T?start():show(false);
