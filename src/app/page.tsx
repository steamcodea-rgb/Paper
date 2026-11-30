/**
 * Compatibility shell for the first migration stage.
 * The existing editor is kept intact in public/legacy.html while its
 * features are extracted into isolated React modules in subsequent stages.
 */
export default function HomePage() {
  return (
    <main className="workspace-shell" aria-label="Paper workspace">
      <iframe
        className="legacy-workspace"
        src="/legacy.html"
        title="Paper workspace"
        allow="clipboard-read; clipboard-write"
      />
    </main>
  );
}
