export type PaperLanguage = "ar" | "en";

const STORAGE_KEY = "waraq_language";

const translations: Record<string, string> = {
  "وَرَّاق": "Waraq",
  "يكتب لك الصفحات": "Writes pages for you",
  "بحث وأوامر (Ctrl+K)": "Search and commands (Ctrl+K)",
  "بحث وأوامر": "Search and commands",
  "أعمالي": "My work",
  "الأقسام": "Sections",
  "الصانع": "Builder",
  "المحادثة": "Chat",
  "المكتبة": "Library",
  "صِف صفحتك،": "Describe your page,",
  "ونكتبها لك.": "and we'll build it.",
  "اكتب الفكرة بكلماتك، فيكتب وَرَّاق الكود كاملاً، وتشاهد الصفحة فوراً وتعدّل عليها حتى ترضى.": "Describe your idea in your own words. Waraq writes the complete code, shows an instant preview, and lets you refine it.",
  "طريقة العمل": "How it works",
  "صِف الفكرة": "Describe your idea",
  "شاهد الصفحة": "Preview the page",
  "عدّل وحمّل": "Edit and download",
  "ما الصفحة التي تريدها؟": "What page would you like to create?",
  "مثال: صفحة هبوط لمقهى، ألوانها بنية وذهبية، فيها قائمة المشروبات وموقع المقهى ونموذج حجز.": "Example: A café landing page with brown and gold colors, a drinks menu, location, and a booking form.",
  "خيارات التصميم: الطابع واللون واللغة": "Design options: style, color, and language",
  "الطابع": "Style",
  "تلقائي": "Auto",
  "فاخر": "Luxury",
  "بسيط": "Minimal",
  "جريء": "Bold",
  "كلاسيكي": "Classic",
  "مرح": "Playful",
  "اللون الرئيسي": "Primary color",
  "اللون": "Color",
  "ذهبي": "Gold",
  "أخضر": "Green",
  "وردي": "Pink",
  "أزرق": "Blue",
  "بنفسجي": "Purple",
  "رمادي": "Gray",
  "اللغة": "Language",
  "عربي": "Arabic",
  "التخطيط": "Layout",
  "مع خطة مسبقة": "With a plan",
  "مباشر": "Direct",
  "حسّن وصفي": "Improve my prompt",
  "اختيار نموذج الذكاء الاصطناعي": "Choose an AI model",
  "صفحة جديدة": "New page",
  "إرسال": "Send",
  "أفكار للبدء": "Ideas to get started",
  "مقهى": "Café",
  "قائمة وحجز وقصة المكان": "Menu, booking, and story",
  "معرض أعمال": "Portfolio",
  "لمصمم أو مصور": "For a designer or photographer",
  "منتج": "Product",
  "صفحة بيع واحدة": "Single product page",
  "مطعم": "Restaurant",
  "قائمة طعام تفاعلية": "Interactive menu",
  "سيرة ذاتية": "Resume",
  "مطوّر أو مصمم": "Developer or designer",
  "تطبيق جوال": "Mobile app",
  "صفحة هبوط": "Landing page",
  "لوحة تحكم": "Dashboard",
  "أرقام ورسوم": "Metrics and charts",
  "دعوة": "Invitation",
  "زفاف أو مناسبة": "Wedding or event",
  "يكتب وَرَّاق صفحتك الآن": "Waraq is building your page",
  "يتم تجهيز التصميم والمحتوى والتفاعلات": "Preparing the design, content, and interactions",
  "عرض تفاصيل": "Show details",
  "خطة تصميم": "Design plan",
  "المعاينة": "Preview",
  "الكود": "Code",
  "تابع التطوير في الورشة": "Continue in Workshop",
  "نسخ الكود": "Copy code",
  "تحميل HTML": "Download HTML",
  "فتح في تبويب": "Open in tab",
  "طبّق التعديل": "Apply changes",
  "السجل (0)": "Logs (0)",
  "فحص الكود": "Inspect code",
  "البرومبت": "Prompt",
  "المزيد": "More",
  "حجم مخصص": "Custom size",
  "العرض": "Width",
  "الارتفاع": "Height",
  "عنوان صفحة المعاينة": "Preview page address",
  "تعديلات سريعة": "Quick edits",
  "اجعل التصميم أبسط وأنظف": "Make the design simpler and cleaner",
  "أضف قسم أسعار بثلاث باقات": "Add a pricing section with three plans",
  "غيّر الألوان إلى ألوان أهدأ": "Change the colors to softer tones",
  "أضف وضعاً داكناً وفاتحاً": "Add dark and light modes",
  "حسّن العرض على الجوال": "Improve the mobile layout",
  "أضف حركة دخول ناعمة للأقسام": "Add subtle entrance animations to sections",
  "حسّن SEO وأضف وسوم meta": "Improve SEO and add meta tags",
  "محادثة مع وَرَّاق": "Chat with Waraq",
  "العودة إلى الصفحة السابقة": "Back to previous page",
  "رجوع": "Back",
  "محادثة جديدة": "New chat",
  "اسأل وَرَّاق عن أي شيء...": "Ask Waraq anything...",
  "رسالتك": "Your message",
  "المكونات": "Components",
  "الأيقونات": "Icons",
  "الأوامر": "Commands",
  "ابحث عن أيقونة، مثل: home": "Search for an icon, e.g. home",
  "ورشة الصفحة": "Page Workshop",
  "رجوع للإصدار السابق": "Previous version",
  "تقدم للإصدار الأحدث": "Next version",
  "سجل الإصدارات": "Version history",
  "إعدادات الإصدارات": "Version settings",
  "تصدير المشروع ZIP": "Export project ZIP",
  "فحص SEO والكود": "SEO and code audit",
  "أبعاد شاشة": "Screen dimensions",
  "هاتف صغير": "Small phone",
  "هاتف": "Phone",
  "تابلت": "Tablet",
  "تابلت أفقي": "Landscape tablet",
  "لابتوب": "Laptop",
  "كمبيوتر": "Desktop",
  "تحديث": "Refresh",
  "تصغير": "Zoom out",
  "تكبير": "Zoom in",
  "عرض الكود": "Show code",
  "نسخ الرابط غير متاح": "Copy link unavailable",
  "المعاينة محلية ولا يوجد رابط عام قابل للمشاركة": "Preview is local; no public share link is available",
  "الكود (قراءة فقط)": "Code (read only)",
  "إعادة المحاولة": "Retry",
  "نسخ الرد": "Copy response",
  "إعجاب": "Like",
  "عدم إعجاب": "Dislike",
  "تم تحديث الصفحة": "Page updated",
  "الصفحة أكبر من الحد المسموح للتعديل (30 ألف حرف). ابدأ صفحة جديدة بوصف أبسط.": "The page exceeds the 30,000-character editing limit. Start a new page with a shorter description.",
  "الطلب غير صالح.": "Invalid request.",
  "المفتاح مفقود أو غير صحيح. افتح الإعدادات وأدخله.": "The key is missing or invalid. Open settings and enter it.",
  "المفتاح لا يملك صلاحية هذه الخدمة.": "The key does not have permission for this service.",
  "النص أطول من الحد المسموح.": "The text exceeds the allowed limit.",
  "تجاوزت حد الطلبات. انتظر قليلاً ثم أعد المحاولة.": "Request limit exceeded. Wait a moment and try again.",
  "تعذّر الوصول للمزوّد. أعد المحاولة.": "Could not reach the provider. Try again.",
  "الخدمة غير متاحة مؤقتاً.": "The service is temporarily unavailable.",
  "الصفحة غير متاحة": "Page unavailable",
  "يُفكّر": "Thinking",
  "يفكر": "Thinking",
  "استغرق التفكير": "Thought for",
  "جاري التحميل": "Loading",
  "جارٍ التحميل": "Loading",
  "تم النسخ": "Copied",
  "حدث خطأ غير متوقع.": "An unexpected error occurred.",
  "لا توجد نتائج": "No results",
  "يكتب لك الصفحات": "Builds pages for you",
  "اكتب أمراً أو اسم قسم...": "Type a command or section name...",
  "بحث الأوامر": "Search commands",
  "شاركنا تجربتك": "Share your feedback",
  "ما الذي جعل تجربتك جيدة؟": "What made your experience good?",
  "اكتب ملاحظتك هنا...": "Write your feedback here...",
  "إلغاء": "Cancel",
  "إرسال الملاحظة": "Send feedback",
  "سجل الفحص والأخطاء": "Inspection and error log",
  "نتائج التحليل الثابت وأخطاء تشغيل المعاينة. لا تُعد التحذيرات أخطاء مؤكدة.": "Static analysis results and preview runtime errors. Warnings are not confirmed errors.",
  "تحليل الكود الآن": "Analyze code now",
  "إغلاق": "Close",
  "البرومبت المرسل": "Submitted prompt",
  "آخر رسالة أُرسلت إلى الـ API.": "The last message sent to the API.",
  "نسخ": "Copy",
  "آخر صفحاتك المحفوظة في هذا المتصفح.": "Your latest pages saved in this browser.",
  "سجل الإصدارات": "Version history",
  "نسخ محلية لهذا المشروع، تشمل الصفحة والمحادثة المرتبطة بها.": "Local versions of this project, including its page and related chat.",
  "إعدادات الإصدارات": "Version settings",
  "تُحفظ هذه الإعدادات على هذا الجهاز.": "These settings are saved on this device.",
  "عدد الإصدارات": "Number of versions",
  "حد التخزين لكل مشروع (ميجابايت)": "Storage limit per project (MB)",
  "الحذف التلقائي عند تجاوز الحدود": "Automatically delete old versions when limits are exceeded",
  "حفظ الإعدادات": "Save settings",
  "ورشة الصفحة": "Page Workshop",
  "رجوع للإصدار السابق": "Undo to previous version",
  "تقدم للإصدار الأحدث": "Redo to newer version",
  "تصدير المشروع ZIP": "Export project ZIP",
  "فحص SEO والكود": "SEO and code audit",
  "أبعاد شاشة": "Screen size",
  "هاتف صغير": "Small phone",
  "هاتف": "Phone",
  "تابلت": "Tablet",
  "تابلت أفقي": "Landscape tablet",
  "لابتوب": "Laptop",
  "كمبيوتر": "Desktop",
  "تحديث": "Refresh",
  "تصغير": "Zoom out",
  "تكبير": "Zoom in",
  "عرض الكود": "View code",
  "نسخ الرابط غير متاح": "Copy link unavailable",
  "المعاينة محلية ولا يوجد رابط عام قابل للمشاركة": "The preview is local and has no public shareable URL",
  "كود الصفحة": "Page code",
  "اطلب تعديلاً على صفحتك...": "Ask for a change to your page...",
  "المكونات": "Components",
  "الأيقونات": "Icons",
  "الأوامر": "Prompts",
  "ابحث عن أيقونة، مثل: home": "Search for an icon, e.g. home",
  "محادثة جديدة": "New chat",
  "اسأل وَرَّاق عن أي شيء...": "Ask Waraq anything...",
  "العودة إلى الصفحة السابقة": "Back to previous page",
  "رجوع": "Back",
  "صِف صفحتك،": "Describe your page,",
  "ونكتبها لك.": "and we'll build it.",
  "طريقة العمل": "How it works",
  "صِف الفكرة": "Describe your idea",
  "شاهد الصفحة": "Preview the page",
  "عدّل وحمّل": "Edit and download",
  "ما الصفحة التي تريدها؟": "What page would you like to create?",
  "خيارات التصميم: الطابع واللون واللغة": "Design options: style, color, and language",
  "الطابع": "Style",
  "تلقائي": "Automatic",
  "فاخر": "Luxury",
  "بسيط": "Minimal",
  "جريء": "Bold",
  "كلاسيكي": "Classic",
  "مرح": "Playful",
  "اللون الرئيسي": "Primary color",
  "اللون": "Color",
  "ذهبي": "Gold",
  "أخضر": "Green",
  "وردي": "Pink",
  "أزرق": "Blue",
  "بنفسجي": "Purple",
  "رمادي": "Gray",
  "لغة الصفحة": "Page language",
  "اللغة": "Language",
  "عربي": "Arabic",
  "التخطيط": "Layout",
  "مع خطة مسبقة": "Plan first",
  "مباشر": "Direct",
  "حسّن وصفي": "Improve prompt",
  "اختيار نموذج الذكاء الاصطناعي": "Choose AI model",
  "صفحة جديدة": "New page",
  "إرسال": "Send",
  "أفكار للبدء": "Ideas to get started",
  "مقهى": "Café",
  "قائمة وحجز وقصة المكان": "Menu, booking, and story",
  "معرض أعمال": "Portfolio",
  "لمصمم أو مصور": "For a designer or photographer",
  "منتج": "Product",
  "صفحة بيع واحدة": "Single product page",
  "مطعم": "Restaurant",
  "قائمة طعام تفاعلية": "Interactive menu",
  "سيرة ذاتية": "Resume",
  "مطوّر أو مصمم": "Developer or designer",
  "تطبيق جوال": "Mobile app",
  "صفحة هبوط": "Landing page",
  "لوحة تحكم": "Dashboard",
  "أرقام ورسوم": "Metrics and charts",
  "دعوة": "Invitation",
  "زفاف أو مناسبة": "Wedding or event",
  "يكتب وَرَّاق صفحتك الآن": "Waraq is building your page",
  "يتم تجهيز التصميم والمحتوى والتفاعلات": "Preparing the design, content, and interactions",
  "عرض تفاصيل": "Show details",
  "خطة تصميم": "Design plan",
  "المعاينة": "Preview",
  "الكود": "Code",
  "تابع التطوير في الورشة": "Continue in Workshop",
  "نسخ الكود": "Copy code",
  "تحميل HTML": "Download HTML",
  "فتح في تبويب": "Open in new tab",
  "طبّق التعديل": "Apply changes",
  "السجل (0)": "Logs (0)",
  "فحص الكود": "Inspect code",
  "البرومبت": "Prompt",
  "المزيد": "More",
  "حجم مخصص": "Custom size",
  "العرض": "Width",
  "الارتفاع": "Height",
  "عنوان صفحة المعاينة": "Preview page address",
  "تعديلات سريعة": "Quick edits",
  "اجعل التصميم أبسط وأنظف": "Make the design simpler and cleaner",
  "أضف قسم أسعار بثلاث باقات": "Add a three-tier pricing section",
  "غيّر الألوان إلى ألوان أهدأ": "Use softer colors",
  "أضف وضعاً داكناً وفاتحاً": "Add dark and light modes",
  "حسّن العرض على الجوال": "Improve the mobile layout",
  "أضف حركة دخول ناعمة للأقسام": "Add subtle section entrance animations",
  "حسّن SEO وأضف وسوم meta": "Improve SEO and add meta tags",
  "ماذا تريد أن تعدّل؟": "What would you like to change?",
  "الصفحة أكبر من الحد المسموح للتعديل (30 ألف حرف). ابدأ صفحة جديدة بوصف أبسط.": "The page exceeds the 30,000-character editing limit. Start a new page with a shorter description.",
  "الطلب غير صالح.": "Invalid request.",
  "المفتاح مفقود أو غير صحيح. افتح الإعدادات وأدخله.": "The key is missing or invalid. Open settings and enter it.",
  "المفتاح لا يملك صلاحية هذه الخدمة.": "The key does not have permission for this service.",
  "النص أطول من الحد المسموح.": "The text exceeds the allowed limit.",
  "تجاوزت حد الطلبات. انتظر قليلاً ثم أعد المحاولة.": "Request limit exceeded. Wait a moment and try again.",
  "تعذّر الوصول للمزوّد. أعد المحاولة.": "Could not reach the provider. Try again.",
  "الخدمة غير متاحة مؤقتاً.": "The service is temporarily unavailable.",
  "تجهيز الطلب وإرساله إلى النموذج": "Preparing request and sending it to the model",
  "إرسال الطلب إلى النموذج": "Sending request to the model",
  "تم الاتصال بالخادم · بانتظار أول جزء": "Connected to server · waiting for first chunk",
  "وصل أول جزء من استجابة النموذج": "First response chunk received",
  "استقبال النص من النموذج": "Receiving model response",
  "اكتمل تدفق الاستجابة": "Response stream completed",
  "تجهيز الرد للمعاينة": "Preparing response for preview",
  "تعذّر إكمال الاستجابة": "Could not complete the response",
  "يُصحّح وَرَّاق الرد": "Waraq is correcting the response",
  "تعذّر إكمال إنشاء الصفحة.": "Could not finish creating the page.",
  "لم يُرجع النموذج كوداً صالحاً. ردّه: «": "The model did not return valid code. Its response: “",
  "فارغ": "Empty",
  "مساحة التخزين المحلية لا تكفي لحفظ إصدار جديد. راجع إعدادات الإصدارات.": "There is not enough local storage to save another version. Review version settings.",
  "لا توجد إصدارات محفوظة لهذا المشروع.": "No saved versions for this project.",
  "استعادة": "Restore",
  "تمت استعادة الإصدار": "Version restored",
  "تعذر حفظ الإعدادات": "Could not save settings",
  "تم حفظ إعدادات الإصدارات": "Version settings saved",
  "تحديث الصفحة": "Page updated",
  "تم نسخ الرد": "Response copied",
  "يفكر...": "Thinking...",
  "تم إيقاف التوليد مع الاحتفاظ بالجزء المكتمل.": "Generation stopped. The completed part was preserved.",
  "توقف الاتصال قبل اكتمال الرد.": "The connection ended before the response was complete.",
  "عدّلت الصفحة كما طلبت.": "I updated the page as requested.",
  "أنشئ صفحة أولاً": "Create a page first",
  "صف الصفحة التي تريدها بالتفصيل.": "Describe the page you want in detail.",
  "لا توجد أعمال محفوظة بعد.": "No saved work yet.",
  "فتح": "Open",
  "حذف": "Delete",
  "اكتب فكرة قصيرة أولاً ثم اضغط «حسّن وصفي».": "Enter a short idea first, then select “Improve prompt”.",
  "يوسّع وَرَّاق فكرتك...": "Waraq is expanding your idea...",
  "وسّعت وصفك، راجعه ثم أنشئ الصفحة.": "Your prompt has been expanded. Review it, then create the page.",
  "لم يرجع تحسين مفيد، جرّب مرة أخرى.": "No useful improvement was returned. Try again.",
  "شريط تنقل": "Navigation bar",
  "شعار وروابط وزر إجراء": "Logo, links, and action button",
  "قسم البطل": "Hero section",
  "عنوان رئيسي ووصف وزر": "Headline, description, and button",
  "المزايا": "Features",
  "ثلاث بطاقات مزايا": "Three feature cards",
  "الأسعار": "Pricing",
  "ثلاث باقات": "Three plans",
  "آراء العملاء": "Testimonials",
  "اقتباس مع اسم": "Quote with a name",
  "أسئلة شائعة": "FAQ",
  "قوائم قابلة للطي": "Expandable questions",
  "نموذج تواصل": "Contact form",
  "اسم وبريد ورسالة": "Name, email, and message",
  "إحصائيات": "Statistics",
  "أرقام بارزة": "Key metrics",
  "دعوة لاتخاذ إجراء": "Call to action",
  "شريط تحفيز": "Call-to-action banner",
  "تذييل": "Footer",
  "روابط وحقوق": "Links and copyright",
  "أنواع صفحات": "Page types",
  "متجاوبة بالكامل": "Fully responsive",
  "إمكانية الوصول": "Accessibility",
  "تحقق من النماذج": "Form validation",
  "تنظيم الكود": "Code organization",
  "تعذّر النسخ": "Could not copy",
  "لا توجد نتائج.": "No results.",
};

const replacements = Object.entries(translations).sort((a, b) => b[0].length - a[0].length);
let currentLanguage: PaperLanguage = "ar";
let observer: MutationObserver | null = null;

function translateValue(value: string): string {
  let output = value;
  for (const [source, target] of replacements) {
    if (output.includes(source)) output = output.split(source).join(target);
  }
  return output;
}

function translateNode(node: Node): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const parent = node.parentElement;
    if (!parent || parent.closest("input,textarea,code,pre,script,style,[contenteditable=true],iframe")) return;
    const value = node.nodeValue || "";
    const translated = translateValue(value);
    if (translated !== value) node.nodeValue = translated;
    return;
  }
  if (!(node instanceof Element)) return;
  if (node.matches("#languageToggle,input,textarea,iframe,script,style,code,pre")) return;
  for (const attribute of ["placeholder", "aria-label", "title"]) {
    const value = node.getAttribute(attribute);
    if (value) {
      const translated = translateValue(value);
      if (translated !== value) node.setAttribute(attribute, translated);
    }
  }
  node.childNodes.forEach(translateNode);
}

function applyLanguage(language: PaperLanguage): void {
  currentLanguage = language;
  const root = document.documentElement;
  root.lang = language;
  root.dir = language === "ar" ? "rtl" : "ltr";
  document.body?.setAttribute("dir", root.dir);
  document.body?.classList.toggle("paper-language-en", language === "en");
  document.body?.classList.toggle("paper-language-ar", language === "ar");
  const button = document.getElementById("languageToggle");
  if (button) {
    button.textContent = language === "ar" ? "EN" : "عربي";
    button.setAttribute("aria-label", language === "ar" ? "Switch to English" : "التبديل إلى العربية");
    button.setAttribute("title", language === "ar" ? "English" : "العربية");
    button.setAttribute("aria-pressed", String(language === "en"));
  }
  if (language === "en") document.body?.querySelectorAll("*").forEach(translateNode);
  else window.location.reload();
  try { localStorage.setItem(STORAGE_KEY, language); } catch { /* Storage may be unavailable. */ }
}

export function initializeLanguage(): void {
  const button = document.getElementById("languageToggle");
  if (!button || button.dataset.i18nReady === "true") return;
  button.dataset.i18nReady = "true";
  let saved: PaperLanguage = "ar";
  try {
    saved = localStorage.getItem(STORAGE_KEY) === "en" ? "en" : "ar";
  } catch { /* Use Arabic when storage is unavailable. */ }
  if (saved === "en") {
    document.documentElement.lang = "en";
    document.documentElement.dir = "ltr";
    document.body.dir = "ltr";
    document.body.classList.add("paper-language-en");
    document.body.querySelectorAll("*").forEach(translateNode);
  }
  button.textContent = saved === "ar" ? "EN" : "عربي";
  button.setAttribute("aria-label", saved === "ar" ? "Switch to English" : "التبديل إلى العربية");
  button.addEventListener("click", () => applyLanguage(currentLanguage === "ar" ? "en" : "ar"));
  currentLanguage = saved;
  observer?.disconnect();
  observer = new MutationObserver((records) => {
    if (currentLanguage !== "en") return;
    for (const record of records) {
      if (record.type === "characterData") translateNode(record.target);
      record.addedNodes.forEach(translateNode);
    }
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });
}
