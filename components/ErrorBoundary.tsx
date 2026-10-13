'use client';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { log } from '@/lib/logger';

interface State {
  error: Error | null;
}

/** Catches render errors, logs `error.boundary` with the component stack and the preceding user action. */
export class ErrorBoundary extends Component<{ children: ReactNode; fallback?: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    log.error.boundary({ message: error.message, componentStack: info.componentStack ?? '' });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      this.props.fallback ?? (
        <div className="flex h-full min-h-[50vh] items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-red-500/40 bg-ink-900 p-6 text-sm text-ink-200">
            <h2 className="font-display text-lg text-red-200">Something went wrong</h2>
            <p className="mt-2">
              Your work is saved locally. Reload the page to continue. If this keeps happening, please open an issue with
              the message below.
            </p>
            <pre className="mt-3 overflow-auto rounded bg-ink-950 p-2 text-xs text-red-300">{this.state.error.message}</pre>
            <button className="mt-4 rounded-md bg-accent px-3 py-1.5 text-ink-950" onClick={() => location.reload()}>
              Reload
            </button>
          </div>
        </div>
      )
    );
  }
}
