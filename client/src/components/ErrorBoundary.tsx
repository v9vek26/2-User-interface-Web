import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = { children: ReactNode };
type State = { crashed: boolean };

export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false };

  static getDerivedStateFromError(): State {
    return { crashed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ANVIVV interface error:', error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.crashed) return this.props.children;
    return <main className="olv-shell grid min-h-screen place-items-center px-5 py-10"><section className="olv-card max-w-lg p-8 text-center"><div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-[var(--accent-soft)] text-2xl text-[var(--accent)]">♥</div><p className="olv-eyebrow mt-6">Our little world hit a bump</p><h1 className="olv-serif mt-2 text-3xl font-semibold text-[var(--ink)]">This page needs a fresh start.</h1><p className="mt-3 text-sm leading-7 text-[var(--muted)]">Your saved relationship data is not erased. Reload the interface and try the last action again.</p><button className="olv-primary mt-6" onClick={() => window.location.reload()} type="button">Reload ANVIVV</button></section></main>;
  }
}
