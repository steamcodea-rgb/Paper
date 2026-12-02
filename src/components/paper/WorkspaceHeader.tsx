export default function WorkspaceHeader() {
  return (
    <>
      <header>
        <div className="brand">
          <svg viewBox="0 0 40 40" aria-hidden="true">
            <defs>
              <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" style={{ stopColor: "var(--saf2)" }} />
                <stop offset="1" style={{ stopColor: "var(--saf)" }} />
              </linearGradient>
            </defs>
            <rect width="40" height="40" rx="11" fill="url(#lg)" />
            <path d="M12 7h12l6 6v20H12z" fill="none" stroke="#14203f" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M24 7v6h6" fill="none" stroke="#14203f" strokeWidth="2.2" strokeLinejoin="round" />
            <path d="M21 18l1.8 4.2L27 24l-4.2 1.8L21 30l-1.8-4.2L15 24l4.2-1.8z" fill="#14203f" />
          </svg>
          <span>وَرَّاق<small>يكتب لك الصفحات</small></span>
        </div>
        <div className="tools">
          <button className="ib language-toggle" id="languageToggle" type="button" aria-label="Switch to English" title="English">EN</button>
          <button className="ib" id="kBtn" aria-label="بحث وأوامر (Ctrl+K)" title="بحث وأوامر">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-5-5" />
            </svg>
          </button>
          <button className="ib" id="worksBtn" aria-label="أعمالي">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4" />
            </svg>
          </button>
        </div>
      </header>
      <nav className="nav" id="nav" aria-label="الأقسام">
        <button className="on" data-v="build">الصانع</button>
        <button data-v="chat">المحادثة</button>
        <button data-v="lib">المكتبة</button>
      </nav>
    </>
  );
}
