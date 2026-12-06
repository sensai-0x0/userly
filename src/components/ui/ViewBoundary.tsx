import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State { failed: boolean }

/**
 * Keeps a failed view (for example a lazy chunk that could not load after a
 * rebuild) from blanking the page. Saved browser work is unaffected, so the
 * message says so and offers a reload, which fetches fresh chunks.
 */
export class ViewBoundary extends Component<{ children: ReactNode; title: string }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Diagnostics stay in the developer console; the page shows plain language only.
    console.error('View failed to render', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="empty-panel" role="alert" aria-labelledby="view-failed-heading">
        <h2 id="view-failed-heading">{this.props.title} could not open</h2>
        <p>Part of the page did not load. Work saved in this browser is safe.</p>
        <button type="button" className="button-primary" onClick={() => window.location.reload()}>Reload the page</button>
      </section>
    );
  }
}
