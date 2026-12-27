import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function extractFriendlyErrorMessage(error: Error): string {
  try {
    const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'You do not have permission to view or update this data. Please sign in with the right account.';
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily database quota has been reached. Please try again after it resets.';
      }
      return `Database request failed (${parsed.operationType || 'read'} ${parsed.path || ''}). Please reload and try again.`;
    }
  } catch {
    // Non-JSON error message
  }
  return error.message || 'An unexpected error occurred while loading Grama Mart.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: extractFriendlyErrorMessage(error),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Grama Mart ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F5F7F5] flex items-center justify-center p-6">
          <div className="bg-white border border-[#E5E7EB] rounded-2xl max-w-md w-full p-6 text-center shadow-sm space-y-4">
            <div className="w-12 h-12 rounded-full bg-orange-50 text-[#F97316] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-[18px] font-bold text-[#1F1F1F]">Something went wrong</h1>
              <p className="text-[13px] text-[#555555] mt-1.5 leading-relaxed">{this.state.message}</p>
            </div>
            <div className="flex items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-[#0C831F] hover:bg-[#096818] text-white text-[13px] font-semibold transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="h-10 px-4 rounded-lg border border-[#D1D5DB] text-[#1F1F1F] hover:bg-[#F3F4F6] text-[13px] font-semibold transition-colors"
              >
                Reload Page
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
