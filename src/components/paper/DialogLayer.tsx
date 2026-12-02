import type { ReactNode } from "react";

interface DialogLayerProps {
  children: ReactNode;
}

export default function DialogLayer({ children }: DialogLayerProps) {
  return (
    <>
      <dialog id="kdlg">
        <input id="kq" placeholder="اكتب أمراً أو اسم قسم..." autoComplete="off" aria-label="بحث الأوامر" />
        <div className="kl" id="kl" />
      </dialog>

      <div id="chatFeedbackBackdrop" className="waraq-feedback-backdrop" hidden />
      <section id="chatFeedbackSheet" className="waraq-feedback-sheet" role="dialog" aria-modal="true" aria-labelledby="chatFeedbackHeading" aria-hidden="true" hidden>
        <button type="button" className="feedback-close" id="chatFeedbackClose" aria-label="إغلاق التعليقات">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <h3 className="feedback-heading" id="chatFeedbackHeading">تعليقات</h3>
        <form id="chatFeedbackForm">
          <div className="feedback-categories" role="group" aria-label="تصنيف التعليق">
            <button type="button" className="feedback-category" data-feedback-category="unsafe" aria-pressed="false">ضار / غير آمن</button>
            <button type="button" className="feedback-category" data-feedback-category="fake" aria-pressed="false">مزيف</button>
            <button type="button" className="feedback-category" data-feedback-category="unhelpful" aria-pressed="false">غير مفيد</button>
            <button type="button" className="feedback-category" data-feedback-category="other" aria-pressed="false">آخرون</button>
          </div>
          <textarea className="feedback-note" id="chatFeedbackNote" maxLength={2000} placeholder="نقدر ملاحظاتك، يرجى مشاركة أي تعليقات أو اقتراحات لديك لمساعدتنا على التحسين." />
          <button type="submit" className="btn main feedback-submit" id="chatFeedbackSend">إرسال</button>
        </form>
      </section>

      <dialog id="edlg">
        <h2>سجل الفحص والأخطاء</h2>
        <p className="n">نتائج التحليل الثابت وأخطاء تشغيل المعاينة. لا تُعد التحذيرات أخطاء مؤكدة.</p>
        <div className="row"><button className="btn main" id="runAnalysis" type="button">تحليل الكود الآن</button></div>
        <div className="analysis-summary" id="analysisSummary" />
        <div className="wl" id="el" />
        <div className="row"><button className="btn" id="eclose" type="button">إغلاق</button></div>
      </dialog>

      <dialog id="pdlg">
        <h2>البرومبت المرسل</h2>
        <p className="n">آخر رسالة أُرسلت إلى الـ API.</p>
        <pre className="pp" id="pre" />
        <div className="row">
          <button className="btn" id="pclose" type="button">إغلاق</button>
          <button className="btn main" id="pcopy" type="button">نسخ</button>
        </div>
      </dialog>

      <dialog id="wdlg">
        <h2>أعمالي</h2>
        <p className="n">آخر صفحاتك المحفوظة في هذا المتصفح.</p>
        <div className="wl" id="wl" />
        <div className="row"><button className="btn" id="wclose" type="button">إغلاق</button></div>
      </dialog>

      <dialog id="versionHistoryDialog">
        <h2>سجل الإصدارات</h2>
        <p className="n">نسخ محلية لهذا المشروع، تشمل الصفحة والمحادثة المرتبطة بها.</p>
        <div className="wl" id="versionHistoryList" />
        <div className="row"><button className="btn" type="button" id="versionHistoryClose">إغلاق</button></div>
      </dialog>

      <dialog id="versionSettingsDialog">
        <h2>إعدادات الإصدارات</h2>
        <p className="n">تُحفظ هذه الإعدادات على هذا الجهاز.</p>
        <label htmlFor="versionLimit">عدد الإصدارات</label>
        <input id="versionLimit" type="number" min={1} max={100} defaultValue={20} />
        <label htmlFor="versionStorageLimit">حد التخزين لكل مشروع (ميجابايت)</label>
        <input id="versionStorageLimit" type="number" min={1} max={20} defaultValue={4} />
        <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <input id="versionAutoTrim" type="checkbox" defaultChecked /> الحذف التلقائي عند تجاوز الحدود
        </label>
        <div className="row">
          <button className="btn" type="button" id="versionSettingsCancel">إلغاء</button>
          <button className="btn main" type="button" id="versionSettingsSave">حفظ الإعدادات</button>
        </div>
      </dialog>

      {children}
      <div id="toast" popover="manual" role="status" />
    </>
  );
}
