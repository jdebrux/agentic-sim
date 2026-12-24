/** Said in place of a stage whose graphics could not start, or were taken away. */
export function GraphicsNotice({ onReload }: { onReload: () => void }) {
  return (
    <div className="pixel-stage-notice" role="alert">
      <p>The graphics stopped working in this browser.</p>
      <button type="button" onClick={onReload}>
        Reload
      </button>
    </div>
  )
}
