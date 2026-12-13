const $=id=>document.getElementById(id);let T=localStorage.cgt||"",mode="login",seen=null,sound=false,timer;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(b){const r=await fetch(window.CG_API,{method:"POST",headers:{"content-type":"application/json","x-cg-token":T},body:JSON.stringify(b)});
 const j=await r.json().catch(()=>({error:"خطأ"}));if(r.status===401&&T&&b.action!=="login"){logout(true);}if(!r.ok)throw new Error(j.error||"خطأ");return j}
function show(a){$("auth").classList.toggle("hide",a);$("app").classList.toggle("hide",!a);$("out").classList.toggle("hide",!a);$("snd").classList.toggle("hide",!a);}
function logout(local){if(!local&&T)api({action:"logout"}).catch(()=>{});T="";localStorage.removeItem("cgt");clearInterval(timer);seen=null;show(false)}
$("out").onclick=()=>logout();
$("sw").onclick=()=>{mode=mode==="login"?"signup":"login";$("at").textContent=mode==="login"?"تسجيل الدخول":"حساب جديد";$("go").textContent=mode==="login"?"دخول":"إنشاء";$("sw").textContent=mode==="login"?"حساب جديد":"لدي حساب";$("invr").classList.toggle("hide",mode==="login")};
$("go").onclick=async()=>{$("ae").textContent="";try{const j=await api({action:mode,email:$("em").value,password:$("pw").value,invite:$("inv").value});T=j.token;localStorage.cgt=T;$("pw").value="";start()}catch(e){$("ae").textContent=e.message}};
$("snd").onclick=async()=>{sound=true;if("Notification"in window)Notification.requestPermission();beep();$("snd").textContent="🔔 مفعّل"};
function beep(){try{const c=new AudioContext(),o=c.createOscillator();o.frequency.value=880;o.connect(c.destination);o.start();setTimeout(()=>o.stop(),600)}catch{}}
async function sites(){const {sites}=await api({action:"sites"});
 $("sites").innerHTML=sites.map(s=>`<div class="row"><span>${esc(s.name)} <span class="muted">(${s.alerts} إنذار • ${s.last_seen?"آخر اتصال "+new Date(s.last_seen).toLocaleString("ar"):"لم يتصل بعد"})</span></span><button class="s d" data-del="${esc(s.id)}">حذف</button></div>`).join("")||'<div class="muted">لا مواقع بعد</div>';
 const cur=$("flt").value;$("flt").innerHTML='<option value="">كل المواقع</option>'+sites.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");$("flt").value=cur;
 document.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("حذف الموقع وكل إنذاراته؟")){await api({action:"site_delete",id:b.dataset.del});sites_();alerts()}})}
const sites_=()=>sites().catch(()=>{});
$("sc").onclick=async()=>{try{const j=await api({action:"site_create",name:$("sn").value});$("sn").value="";
 $("sk").innerHTML=`<div class="muted">انسخ هذا المفتاح الآن (لن يظهر ثانيةً) وضعه في إعدادات الوكيل المحلي:</div><code>${esc(j.key)}</code><div class="muted">الرابط: <span dir="ltr">${esc(window.CG_API)}</span></div>`;sites_()}catch(e){alert(e.message)}};
$("flt").onchange=()=>alerts();
async function alerts(){try{const j=await api({action:"alerts",site_id:$("flt").value||undefined});
 $("st").textContent=`الكل ${j.stats.total} • حقيقي ${j.stats.real} • خاطئ ${j.stats.false}`;
 if(seen!==null&&j.items.length&&!seen.has(j.items[0].id)&&j.items[0].label==null){if(sound){beep();if(Notification.permission==="granted")new Notification("🚨 إنذار",{body:j.items[0].camera+" - "+j.items[0].site_name})}}
 seen=new Set(j.items.map(i=>i.id));
 $("list").innerHTML=j.items.map(a=>`<div class="card alert">${a.image_url?`<a href="${esc(a.image_url)}" target="_blank" rel="noopener"><img src="${esc(a.image_url)}" loading="lazy"></a>`:""}<div><b>${esc(a.camera)}</b> <span class="muted">${esc(a.site_name)}</span><div class="muted">${new Date(a.created_at).toLocaleString("ar")}</div>${a.label?`<span class="tag ${a.label}">${a.label==="real"?"حقيقي":"إنذار خاطئ"}</span>`:""}<div class="row"><button class="s" data-l="real" data-id="${esc(a.id)}">حقيقي</button><button class="s" data-l="false" data-id="${esc(a.id)}">خاطئ</button><button class="s d" data-x="${esc(a.id)}">حذف</button></div></div></div>`).join("")||'<div class="muted">لا إنذارات</div>';
 document.querySelectorAll("[data-l]").forEach(b=>b.onclick=async()=>{await api({action:"alert_label",id:b.dataset.id,label:b.dataset.l});alerts()});
 document.querySelectorAll("[data-x]").forEach(b=>b.onclick=async()=>{await api({action:"alert_delete",id:b.dataset.x});alerts()})}catch{}}
function start(){show(true);sites_();alerts();clearInterval(timer);timer=setInterval(alerts,5000)}
T?start():show(false);
