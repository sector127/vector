import React from 'react';

const FALLBACK_COPY = {
  ka: {
    title: 'სექციის ჩატვირთვა ვერ მოხერხდა',
    action: 'თავიდან ცდა',
  },
  ru: {
    title: 'Не удалось загрузить секцию',
    action: 'Повторить',
  },
  en: {
    title: 'Could not load this section',
    action: 'Retry',
  },
};

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error(`ErrorBoundary(${this.props.id || 'section'}) caught:`, error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const copy = FALLBACK_COPY[this.props.lang] || FALLBACK_COPY.ka;
    return (
      <section id={this.props.id} className="section-block" role="alert">
        <div className="container" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
          <p style={{ marginBottom: '1rem' }}>{copy.title}</p>
          <button
            type="button"
            className="btn-swiss btn-swiss-sm"
            onClick={this.handleRetry}
          >
            {copy.action}
          </button>
        </div>
      </section>
    );
  }
}
