import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './apis/queryClient';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from './store/AuthContext';
import { ChatProvider } from './store/ChatContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header } from './components/Header/Header';
import { Footer } from './components/Footer/Footer';
import { ChatWidget } from './components/ChatWidget';
import { ScrollToTop } from './components/ScrollToTop';
import { AppRoutes } from './routes';
import './App.css';
import './pages/admin/AdminSystem.css';

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ChatProvider>
            <BrowserRouter>
              <ScrollToTop />
              <Header />
              <AppRoutes />
              <ChatWidget />
              <Footer />
            </BrowserRouter>
          </ChatProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
