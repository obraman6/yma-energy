import React from 'react';
import { AlertTriangle, RefreshCw, Home } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  onResetToHome?: () => void;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  declare state: ErrorBoundaryState;
  declare readonly props: Readonly<ErrorBoundaryProps>;
  declare setState: (partial: Partial<ErrorBoundaryState>) => void;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unknown rendering error',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('YMA UI ErrorBoundary caught error:', error, errorInfo);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto my-10 p-6 sm:p-8 yma-card text-center space-y-5 shadow-xl">
          <div className="w-14 h-14 rounded-full mx-auto flex items-center justify-center bg-[#F05A3E]/15 text-[#F05A3E] border border-[#F05A3E]/30">
            <AlertTriangle className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-heading text-lg font-extrabold text-[var(--yma-text-primary)]">
              {this.props.fallbackTitle || 'Kuna Hitilafu ya Kupakia Ukurasa'}
            </h2>
            <p className="text-xs text-[var(--yma-text-secondary)] leading-relaxed">
              Mfumo umegundua data isiyokamilika au tatizo la muda. Bonyeza kujaribu tena au rudi ukurasa wa mwanzo.
            </p>
            {this.state.errorMessage && (
              <p className="text-[11px] font-mono text-[var(--yma-muted)] bg-[var(--yma-input)] px-3 py-2 rounded-[12px] break-words">
                {this.state.errorMessage}
              </p>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleRetry}
              className="btn-yma-primary w-full sm:w-auto px-5 py-2.5 text-xs flex items-center justify-center gap-1.5"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Jaribu Tena</span>
            </button>

            {this.props.onResetToHome && (
              <button
                type="button"
                onClick={() => {
                  this.handleRetry();
                  this.props.onResetToHome?.();
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-[12px] border border-[var(--yma-border-strong)] text-xs font-bold text-[var(--yma-text-primary)] hover:bg-[var(--yma-input)] flex items-center justify-center gap-1.5"
              >
                <Home className="w-4 h-4" />
                <span>Rudi Mwanzo</span>
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
