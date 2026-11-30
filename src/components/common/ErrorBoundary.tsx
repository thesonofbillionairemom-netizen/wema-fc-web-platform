import { Component, ErrorInfo, ReactNode } from 'react';
import { Link } from 'react-router-dom';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('WEMA FC Portal ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[60vh] items-center justify-center bg-white px-6 py-16">
          <div className="max-w-md rounded-xl border border-slate-200 bg-[#F8FAFC] p-8 text-center">
            <p className="font-sans text-xs font-semibold tracking-wider text-[#9A7220] uppercase">
              WEMA FC Portal
            </p>
            <h1 className="type-section-title mt-2 uppercase text-[#0B162C]">
              Something Went Wrong
            </h1>
            <p className="mt-3 font-sans text-sm leading-relaxed text-slate-600">
              {this.state.message}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="min-h-[44px] rounded-lg bg-[#0B162C] px-5 py-2.5 font-sans text-sm font-semibold text-white transition-colors hover:bg-[#132240]"
              >
                Try Again
              </button>
              <Link
                to="/"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-300 bg-white px-5 py-2.5 font-sans text-sm font-semibold text-[#0B162C] transition-colors hover:border-[#0B162C]"
              >
                Return Home
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
