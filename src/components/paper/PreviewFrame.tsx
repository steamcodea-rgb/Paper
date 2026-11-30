export default function PreviewFrame() {
  return (
    <div className="frame" id="frame">
      <div className="preview-skeleton" aria-hidden="true">
        <div className="preview-skeleton-top"><i /><i /><i /></div>
        <div className="preview-skeleton-hero">
          <div className="preview-skeleton-lines"><i /><i /><i /><i /></div>
          <div className="preview-skeleton-art" />
        </div>
        <div className="preview-skeleton-cards"><i /><i /><i /></div>
      </div>
      <div id="stage">
        <iframe id="pv" sandbox="allow-scripts allow-forms allow-modals" referrerPolicy="no-referrer" title="معاينة الصفحة" />
      </div>
    </div>
  );
}
