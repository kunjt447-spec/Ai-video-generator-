import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{children: React.ReactNode}, State> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred in the studio.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Studio ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#06070d] text-slate-100 flex items-center justify-center p-6">
          <div className="studio-surface max-w-lg w-full rounded-2xl p-8 space-y-4">
            <h2 className="text-xl font-semibold text-white">Studio encountered an issue</h2>
            <p className="text-sm text-slate-400 break-words leading-relaxed">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="studio-gradient-btn px-5 py-2.5 rounded-lg text-sm font-semibold text-white whitespace-nowrap"
            >
              Reload Studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
