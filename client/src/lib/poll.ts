/** Runs a task now and then repeatedly, pausing while the tab is in the background. */
export function pollWhileVisible(task: () => void, intervalMs: number): () => void {
  const tick = () => { if (!document.hidden) task(); };
  task();
  const timer = window.setInterval(tick, intervalMs);
  document.addEventListener('visibilitychange', tick);
  return () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', tick);
  };
}
