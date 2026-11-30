export default function BuildThinking() {
  return (
    <div className="build-thinking" id="buildThinking" hidden>
      <div className="build-thinking-head">
        <button type="button" className="build-thinking-toggle" id="buildThinkingToggle" aria-expanded="false">
          <span className="build-thinking-title">
            <img id="buildThinkingIcon" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=" data-paper-model-image="gpt-6" alt="" />
            <b id="buildThinkingLabel">GPT-6 · يفكر</b>
          </span>
          <svg className="build-thinking-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      </div>
      <div className="build-thinking-text md" id="buildThinkingText" />
    </div>
  );
}
