// Jisr translations (ar / fr / en)
const I18N = {
  ar: {
    app_name: "جسر", tagline: "تحويل الأموال بسهولة",
    choose_country: "اختر بلد الوجهة", rate_format: "{rate} {currency} لكل 100 أوقية",
    amount_mru: "المبلغ بالأوقية (MRU)", amount_receive: "المبلغ المستلم",
    mobile_number: "رقم {method}", next: "متابعة", send: "إرسال الطلب", back: "رجوع",
    summary: "ملخص الطلب", pay_amount: "المبلغ المطلوب دفعه", receiving_number: "رقم الاستلام",
    payment_accounts: "ادفع إلى أحد هذه الحسابات", copy: "نسخ", copied: "تم النسخ",
    upload_receipt: "رفع إيصال الدفع", receipt_hint: "صورة الإيصال فقط (JPG أو PNG، حتى 5 ميغابايت)",
    new_order: "طلب جديد", success_title: "تم استلام طلبك",
    success_msg: "سنتحقق من الإيصال ونحوّل المبلغ إلى رقمك.", order_number: "رقم الطلب",
    error_required: "هذا الحقل مطلوب", error_amount: "أدخل مبلغاً صحيحاً أكبر من صفر",
    error_number: "رقم غير صالح (7 إلى 15 رقماً)", error_receipt: "يرجى رفع صورة الإيصال",
    error_generic: "حدث خطأ، حاول مرة أخرى", error_country: "البلد غير متاح",
    no_countries: "لا توجد بلدان متاحة حالياً", loading: "جاري التحميل...",
    spam_error: "محاولات كثيرة، انتظر دقيقة", invalid_file: "الملف ليس صورة صالحة",
    file_too_large: "الملف كبير جداً", sending: "جاري الإرسال...",
    admin: "الإدارة", login: "تسجيل الدخول", username: "اسم المستخدم", password: "كلمة المرور",
    logout: "خروج", login_failed: "اسم المستخدم أو كلمة المرور غير صحيحة",
    admin_not_configured: "لوحة الإدارة مقفلة: ضع JISR_ADMIN_PASSWORD في إعدادات الخادم",
    unauthorized: "سجّل الدخول أولاً", orders: "الطلبات", countries: "البلدان",
    payment_accounts_nav: "حسابات الدفع", add_country: "إضافة بلد", add_account: "إضافة حساب",
    edit: "تعديل", delete: "حذف", save: "حفظ", cancel: "إلغاء", active: "مفعّل", inactive: "متوقف",
    name_ar: "الاسم (عربي)", name_fr: "الاسم (فرنسي)", name_en: "الاسم (إنجليزي)",
    flag: "العلم (إيموجي)", currency: "رمز العملة", payout_method_ar: "طريقة الاستلام (عربي)",
    payout_method_fr: "طريقة الاستلام (فرنسي)", payout_method_en: "طريقة الاستلام (إنجليزي)",
    rate_per_100: "السعر لكل 100 أوقية", sort_order: "الترتيب", account_number: "رقم الحساب",
    stats_new: "طلبات جديدة", stats_all: "كل الطلبات", stats_mru: "أوقية مستلمة (المحوّلة)",
    stats_transferred: "المبالغ المحوّلة", filter_all: "الكل", status_new: "جديد",
    status_done: "تم التحويل", status_rejected: "مرفوض", mark_transferred: "تم التحويل",
    reject: "رفض", back_to_new: "إرجاع إلى جديد", confirm_delete: "اضغط مرة أخرى للتأكيد",
    export_csv: "تصدير CSV", no_orders: "لا توجد طلبات", date: "التاريخ", country: "البلد",
    amount: "المبلغ", rate_used: "السعر المستخدم", receipt: "الإيصال", view: "عرض",
    actions: "إجراءات", all_countries: "كل البلدان", saved: "تم الحفظ", not_found: "غير موجود",
    deactivated_only: "عليه طلبات، فأوقفته بدلاً من حذفه"
  },
  fr: {
    app_name: "Jisr", tagline: "Transfert d'argent facile",
    choose_country: "Choisissez le pays de destination", rate_format: "{rate} {currency} pour 100 MRU",
    amount_mru: "Montant en MRU", amount_receive: "Montant reçu",
    mobile_number: "Numéro {method}", next: "Continuer", send: "Envoyer la commande", back: "Retour",
    summary: "Résumé de la commande", pay_amount: "Montant à payer", receiving_number: "Numéro de réception",
    payment_accounts: "Payez sur l'un de ces comptes", copy: "Copier", copied: "Copié",
    upload_receipt: "Téléverser le reçu", receipt_hint: "Image du reçu uniquement (JPG ou PNG, 5 Mo max)",
    new_order: "Nouvelle commande", success_title: "Commande reçue",
    success_msg: "Nous vérifierons le reçu et transférerons l'argent.", order_number: "Numéro de commande",
    error_required: "Ce champ est requis", error_amount: "Entrez un montant valide",
    error_number: "Numéro invalide (7 à 15 chiffres)", error_receipt: "Veuillez téléverser une image",
    error_generic: "Une erreur s'est produite", error_country: "Pays non disponible",
    no_countries: "Aucun pays disponible", loading: "Chargement...",
    spam_error: "Trop de tentatives, attendez une minute", invalid_file: "Fichier invalide",
    file_too_large: "Fichier trop volumineux", sending: "Envoi...",
    admin: "Admin", login: "Connexion", username: "Nom d'utilisateur", password: "Mot de passe",
    logout: "Déconnexion", login_failed: "Identifiants incorrects",
    admin_not_configured: "Admin verrouillé : définissez JISR_ADMIN_PASSWORD sur le serveur",
    unauthorized: "Connectez-vous d'abord", orders: "Commandes", countries: "Pays",
    payment_accounts_nav: "Comptes de paiement", add_country: "Ajouter un pays", add_account: "Ajouter un compte",
    edit: "Modifier", delete: "Supprimer", save: "Enregistrer", cancel: "Annuler", active: "Actif", inactive: "Inactif",
    name_ar: "Nom (arabe)", name_fr: "Nom (français)", name_en: "Nom (anglais)",
    flag: "Drapeau (emoji)", currency: "Code devise", payout_method_ar: "Méthode (arabe)",
    payout_method_fr: "Méthode (français)", payout_method_en: "Méthode (anglais)",
    rate_per_100: "Taux pour 100 MRU", sort_order: "Ordre", account_number: "Numéro du compte",
    stats_new: "Nouvelles commandes", stats_all: "Toutes les commandes", stats_mru: "MRU reçus (transférés)",
    stats_transferred: "Total transféré", filter_all: "Tout", status_new: "Nouveau",
    status_done: "Transféré", status_rejected: "Rejeté", mark_transferred: "Transféré",
    reject: "Rejeter", back_to_new: "Remettre en nouveau", confirm_delete: "Appuyez à nouveau pour confirmer",
    export_csv: "Exporter CSV", no_orders: "Aucune commande", date: "Date", country: "Pays",
    amount: "Montant", rate_used: "Taux utilisé", receipt: "Reçu", view: "Voir",
    actions: "Actions", all_countries: "Tous les pays", saved: "Enregistré", not_found: "Introuvable",
    deactivated_only: "Ce pays a des commandes : désactivé au lieu d'être supprimé"
  },
  en: {
    app_name: "Jisr", tagline: "Easy money transfer",
    choose_country: "Choose destination country", rate_format: "{rate} {currency} per 100 MRU",
    amount_mru: "Amount in MRU", amount_receive: "Amount to receive",
    mobile_number: "{method} number", next: "Continue", send: "Send order", back: "Back",
    summary: "Order summary", pay_amount: "Amount to pay", receiving_number: "Receiving number",
    payment_accounts: "Pay to one of these accounts", copy: "Copy", copied: "Copied",
    upload_receipt: "Upload payment receipt", receipt_hint: "Receipt image only (JPG or PNG, up to 5 MB)",
    new_order: "New order", success_title: "Order received",
    success_msg: "We will check the receipt and transfer the money to your number.", order_number: "Order number",
    error_required: "This field is required", error_amount: "Enter a valid amount above zero",
    error_number: "Invalid number (7 to 15 digits)", error_receipt: "Please upload the receipt image",
    error_generic: "Something went wrong, try again", error_country: "Country not available",
    no_countries: "No countries available right now", loading: "Loading...",
    spam_error: "Too many attempts, wait a minute", invalid_file: "Invalid image file",
    file_too_large: "File too large", sending: "Sending...",
    admin: "Admin", login: "Log in", username: "Username", password: "Password",
    logout: "Log out", login_failed: "Wrong username or password",
    admin_not_configured: "Admin is locked: set JISR_ADMIN_PASSWORD on the server",
    unauthorized: "Log in first", orders: "Orders", countries: "Countries",
    payment_accounts_nav: "Payment accounts", add_country: "Add country", add_account: "Add account",
    edit: "Edit", delete: "Delete", save: "Save", cancel: "Cancel", active: "Active", inactive: "Inactive",
    name_ar: "Name (Arabic)", name_fr: "Name (French)", name_en: "Name (English)",
    flag: "Flag (emoji)", currency: "Currency code", payout_method_ar: "Payout method (Arabic)",
    payout_method_fr: "Payout method (French)", payout_method_en: "Payout method (English)",
    rate_per_100: "Rate per 100 MRU", sort_order: "Order", account_number: "Account number",
    stats_new: "New orders", stats_all: "All orders", stats_mru: "MRU received (transferred)",
    stats_transferred: "Total transferred", filter_all: "All", status_new: "New",
    status_done: "Transferred", status_rejected: "Rejected", mark_transferred: "Transferred",
    reject: "Reject", back_to_new: "Back to new", confirm_delete: "Tap again to confirm",
    export_csv: "Export CSV", no_orders: "No orders", date: "Date", country: "Country",
    amount: "Amount", rate_used: "Rate used", receipt: "Receipt", view: "View",
    actions: "Actions", all_countries: "All countries", saved: "Saved", not_found: "Not found",
    deactivated_only: "This country has orders, so it was deactivated instead"
  }
};

let LANG = localStorage.getItem("jisr_lang") || "ar";
if (!I18N[LANG]) LANG = "ar";

function t(key, vars) {
  let text = (I18N[LANG] && I18N[LANG][key]) || I18N.ar[key] || key;
  if (vars) for (const k in vars) text = text.split("{" + k + "}").join(vars[k]);
  return text;
}

function setLang(lang) {
  LANG = I18N[lang] ? lang : "ar";
  localStorage.setItem("jisr_lang", LANG);
  document.documentElement.lang = LANG;
  document.documentElement.dir = LANG === "ar" ? "rtl" : "ltr";
}

function loc(obj, field) {
  return obj[field + "_" + LANG] || obj[field + "_ar"] || "";
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

function fmt(n) {
  const v = Number(n) || 0;
  return v.toLocaleString(LANG === "ar" ? "ar-u-nu-latn" : LANG, { maximumFractionDigits: 2 });
}

setLang(LANG);
