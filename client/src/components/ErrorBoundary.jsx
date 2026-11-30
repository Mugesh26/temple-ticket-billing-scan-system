import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Unhandled React Error in Temple App:', error, errorInfo);
    this.setState({ errorInfo });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-temple-sandalwood-light flex items-center justify-center p-6">
          <div className="bg-white border-2 border-temple-gold rounded-2xl shadow-xl max-w-lg w-full p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-red-100 text-red-700 rounded-full flex items-center justify-center mx-auto text-2xl font-bold">
              !
            </div>
            <h1 className="text-xl font-bold text-temple-maroon">
              திருக்கோயில் அமைப்பு / Temple System
            </h1>
            <p className="text-sm text-slate-600">
              A UI rendering error occurred. You can reload the application below.
            </p>
            {this.state.error && (
              <div className="bg-red-50 text-red-800 text-xs p-3 rounded-lg text-left font-mono overflow-auto max-h-36 border border-red-200">
                {this.state.error.toString()}
              </div>
            )}
            <div className="pt-2">
              <button
                onClick={this.handleReload}
                className="bg-temple-maroon hover:bg-temple-maroon-dark text-white font-bold py-2.5 px-6 rounded-lg shadow transition-all"
              >
                Reload Application / மீண்டும் ஏற்று
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
