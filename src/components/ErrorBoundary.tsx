import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'Ocurrió un error inesperado.' };
  }

  componentDidCatch(error: Error) {
    console.error('ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E2E8F0] rounded-lg p-8">
            <h1 className="text-xl font-semibold text-[#0F172A] mb-2">
              Algo no salió como esperábamos
            </h1>
            <p className="text-sm text-[#475569] mb-4 leading-relaxed">
              Ocurrió un problema al cargar o actualizar los datos de SeleccionCrux. Puedes recargar la vista para continuar trabajando.
            </p>
            <div className="text-xs font-mono bg-[#F8FAFC] border border-[#E2E8F0] rounded p-3 text-[#475569] break-words mb-6">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F4C5C] rounded-md hover:bg-[#0B3A47] transition-colors whitespace-nowrap shrink-0"
            >
              Recargar aplicación
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
