const markup = "\n  <div class=\"rb\"><div class=\"tabs\" role=\"tablist\"><button class=\"tab\" data-l=\"comp\" aria-selected=\"true\">المكونات</button><button class=\"tab\" data-l=\"icons\" aria-selected=\"false\">الأيقونات</button><button class=\"tab\" data-l=\"prom\" aria-selected=\"false\">الأوامر</button></div></div>\n  <div class=\"lp\" id=\"l-comp\"></div>\n  <div class=\"lp\" id=\"l-icons\" hidden><input id=\"isr\" placeholder=\"ابحث عن أيقونة، مثل: home\" autocomplete=\"off\" aria-label=\"بحث\"><div class=\"igrid\" id=\"igrid\"></div></div>\n  <div class=\"lp\" id=\"l-prom\" hidden></div>\n";
export default function LibraryView() {
  return <section id="v-lib" hidden style={{ paddingTop: 18 }} dangerouslySetInnerHTML={{ __html: markup }} />;
}
