import { Component, type ReactNode } from 'react';

/** Last-resort guard: shows a friendly message instead of a blank page if a component crashes. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {};
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="mx-auto max-w-lg px-4 py-20 text-center">
          <h1 className="text-2xl font-bold text-navy-900">Something went wrong</h1>
          <p className="mt-2 text-slate-600">{this.state.error.message}</p>
          <button className="btn-primary mt-6" onClick={() => (window.location.href = '/')}>Back to home</button>
        </div>
      );
    }
    return this.props.children;
  }
}
