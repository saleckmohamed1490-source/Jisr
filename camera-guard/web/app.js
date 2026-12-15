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
$("snd").onclick=async()=>{sound=true;if("Notification"in window)Notification.requestPermission();beep();$("snd").querySelector("span").textContent="الصوت مفعّل";$("snd").classList.add("on");toast("تم تفعيل التنبيه الصوتي")};
function beep(){try{const c=new AudioContext(),o=c.createOscillator();o.frequency.value=880;o.connect(c.destination);o.start();setTimeout(()=>o.stop(),600)}catch{}}
async function sites(){const {sites}=await api({action:"sites"});
 const on=s=>s.last_seen&&Date.now()-new Date(s.last_seen)<180000;
 $("sites").innerHTML=sites.map(s=>`<div class="site"><b>${esc(s.name)}</b><span class="badge ${on(s)?"on":""}">${on(s)?"متصل":s.last_seen?"غير متصل • "+new Date(s.last_seen).toLocaleString("ar"):"لم يتصل بعد"}</span><span class="mut">${s.alerts} إنذار</span><div class="acts"><button class="sm" data-cam="${esc(s.id)}" data-n="${esc(s.name)}">📷 الكاميرات والبحث</button><button class="d sm" data-del="${esc(s.id)}">حذف الموقع</button></div></div>`).join("")||'<div class="empty">لا توجد مواقع بعد. أضف موقعك الأول من الأسفل.</div>';
 const cur=$("flt").value;$("flt").innerHTML='<option value="">كل المواقع</option>'+sites.map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join("");$("flt").value=cur;
 document.querySelectorAll("[data-cam]").forEach(b=>b.onclick=()=>openCams(b.dataset.cam,b.dataset.n));
 document.querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("حذف الموقع وكل إنذاراته؟")){await api({action:"site_delete",id:b.dataset.del});sites_();alerts()}})}
const sites_=()=>sites().catch(()=>{});
$("sc").onclick=async()=>{try{const j=await api({action:"site_create",name:$("sn").value});$("sn").value="";
 $("sk").innerHTML=`<div class="keybox"><b>مفتاح الموقع</b> <span class="mut">— انسخه الآن، لن يظهر مرة أخرى. ضعه في إعدادات الوكيل المحلي.</span><div class="cprow"><code>${esc(j.key)}</code><button class="cp" data-c="${esc(j.key)}">نسخ</button></div><div class="mut">رابط السحابة:</div><div class="cprow"><code>${esc(window.CG_API)}</code><button class="cp" data-c="${esc(window.CG_API)}">نسخ</button></div></div>`;document.querySelectorAll("#sk .cp").forEach(b=>b.onclick=()=>copyTxt(b));sites_()}catch(e){alert(e.message)}};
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

/* ===== الكاميرات والبحث عن الكاميرات (عبر الوكيل المحلي) ===== */
let CS={id:"",timer:null};
function closeCams(){clearInterval(CS.timer);$("cm").classList.add("hide")}
$("cx").onclick=closeCams;$("cm").onclick=e=>{if(e.target===$("cm"))closeCams()};
async function openCams(id,name){CS={id,name,timer:null,found:[]};$("cm").classList.remove("hide");
 $("cb").innerHTML=`<h2 style="margin:0">📷 كاميرات «${esc(name)}»</h2><div id="cstat" class="mut"></div><div id="clist"></div>
 <div class="keybox" style="margin:0"><b>📱 تطبيق الهاتف (Vigil.apk)</b><div class="mut">لربط هاتف بالموقع أو تشغيل الحارس الذاتي بدون حاسوب.</div><div class="cprow"><code>${esc(window.CG_APK)}</code><button class="cp" data-c="${esc(window.CG_APK)}">نسخ</button></div><a href="${esc(window.CG_APK)}" class="sm" style="display:inline-block;margin-top:8px" target="_blank" rel="noopener">⬇ تنزيل مباشر</a></div>
 <div class="keybox" style="margin:0"><b>🔍 البحث عن الكاميرات</b><div class="mut">يبحث الوكيل في شبكة المجمّع عن الكاميرات. إن كانت تطلب دخولًا فاكتب بياناتها (تُستخدم لهذه العملية فقط ولا تُحفظ).</div>
 <div class="add"><input id="su" placeholder="اسم مستخدم الكاميرا (اختياري)" dir="ltr"><input id="sp" type="password" placeholder="كلمة السر (اختياري)" dir="ltr"></div>
 <div class="add"><input id="sip" placeholder="عنوان الكاميرا إن عرفته، مثل 192.168.1.64 (اختياري)" dir="ltr" inputmode="decimal"></div>
 <div class="add"><button id="sgo">ابحث الآن</button></div><div id="sres" style="margin-top:12px"></div></div>`;
 document.querySelectorAll("#cb .cp").forEach(b=>b.onclick=()=>copyTxt(b));
 $("sgo").onclick=startScan;await refreshCams(true);CS.timer=setInterval(()=>refreshCams(false),3000)}
async function refreshCams(first){let j;try{j=await api({action:"scan_status",site_id:CS.id})}catch{return}
 $("cstat").innerHTML=j.agent_online?'<span class="badge on">الوكيل متصل</span>':'<span class="badge">الوكيل غير متصل — شغّل برنامج حاسوب المجمّع وتأكد من وضع المفتاح في إعداداته</span>';
 $("clist").innerHTML=(j.cameras||[]).length?`<div class="sites">`+j.cameras.map(c=>`<div class="site"><b>${esc(c.name)}</b><span class="badge ${c.enabled?"on":""}">${esc(c.status||"")}</span>${c.zones?"":'<span class="mut">⚠️ حدّد مناطقها من برنامج الحاسوب</span>'}</div>`).join("")+"</div>":'<div class="empty">لا توجد كاميرات مضافة بعد.</div>';
 const s=j.scan;if(!s)return;const busy=s.status==="pending"||s.status==="running";$("sgo").disabled=busy;
 if(busy){$("sres").innerHTML=`<div class="mut">${s.status==="pending"?"بانتظار الوكيل… (قد يستغرق حتى 15 ثانية)":"جارٍ البحث في الشبكة… (حتى 40 ثانية)"}</div>`;return}
 if(s.status==="error"||s.result?.error){$("sres").innerHTML=`<div class="err">${esc(s.result?.error||"فشل البحث")}</div>`;return}
 CS.found=s.result?.found||[];
 $("sres").innerHTML=CS.found.length?CS.found.map((c,i)=>`<div class="add" style="align-items:center"><span dir="ltr" style="min-width:150px">${esc(c.ip)}${c.port?":"+c.port:""}</span><span class="mut" style="flex:1">${esc(c.name||"")}${c.onvif?" · ONVIF":""}</span>${
  c.status==="ready"?`<button class="sm" data-fa="${i}">إضافة</button>`:c.status==="login"?'<span class="mut">تحتاج بيانات دخول ← اكتبها وأعد البحث</span>':c.status==="badlogin"?'<span class="mut">بيانات الدخول غير صحيحة</span>':'<span class="mut">لم أعثر على مسار البث — أضفها من برنامج الحاسوب</span>'}</div>`).join(""):'<div class="mut">لم أجد كاميرات. تأكد أن حاسوب المجمّع على نفس شبكة الكاميرات.</div>';
 document.querySelectorAll("[data-fa]").forEach(b=>b.onclick=()=>addFound(+b.dataset.fa,b))}
async function startScan(){$("sgo").disabled=true;$("sres").innerHTML='<div class="mut">جارٍ الإرسال…</div>';
 try{await api({action:"scan_start",site_id:CS.id,ip:$("sip").value,user:$("su").value,pass:$("sp").value});$("sp").value=""}catch(e){$("sres").innerHTML=`<div class="err">${esc(e.message)}</div>`;$("sgo").disabled=false;return}
 refreshCams()}
async function addFound(i,btn){const c=CS.found[i];const name=prompt("اسم الكاميرا:","كاميرا "+c.ip.split(".").pop());if(!name)return;btn.disabled=true;
 try{const {id}=await api({action:"cam_add",site_id:CS.id,ip:c.ip,name});
  for(let k=0;k<30;k++){await new Promise(r=>setTimeout(r,2000));const s=await api({action:"cmd_status",id});
   if(s.status==="done"){toast(s.result?.ok?"تمت إضافة الكاميرا":(s.result?.error||"تعذّرت الإضافة"));break}
   if(s.status==="error"){toast(s.result?.error||"تعذّرت الإضافة");break}}}catch(e){toast(e.message)}
 btn.disabled=false;refreshCams()}
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeCams()});

async function copyTxt(b){const t=b.dataset.c;try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement("textarea");a.value=t;document.body.appendChild(a);a.select();try{document.execCommand("copy")}catch(_){}a.remove()}b.textContent="تم النسخ ✓";setTimeout(()=>b.textContent="نسخ",1800)}
