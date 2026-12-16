import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh w-full bg-[#F4F5F8] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-xl bg-white border border-red-200 p-5 shadow-xs space-y-3">
            <h2 className="text-base font-bold text-red-700">Something went wrong</h2>
            <p className="text-xs text-slate-600 break-words font-mono bg-slate-50 p-2.5 rounded-lg border border-slate-200">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-lg bg-[#F5CC2C] text-slate-900 font-semibold py-2 text-sm cursor-pointer"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
