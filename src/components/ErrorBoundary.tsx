import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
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
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a0a] text-[#fffefa] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#fffefa] text-[#0a0a0a] border-[3px] border-[#0a0a0a] p-6 shadow-[6px_7px_0_#dc2626] space-y-3">
            <span className="font-type text-[10px] font-bold uppercase tracking-[0.2em] text-[#dc2626] block">
              Table No. 27 · Recovery Notice
            </span>
            <h1 className="font-hand font-bold text-3xl leading-none m-0">
              Something tripped on the table
            </h1>
            <p className="font-type text-xs text-[#262626] break-words m-0">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider px-4 py-2.5 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
