import { ThemeProvider } from '../context/ThemeContext';
import DashboardShell from '../components/DashboardShell';
import '../styles/globals.css';

export default function App({ Component, pageProps }) {
  return (
    <ThemeProvider>
      <DashboardShell>
        <Component {...pageProps} />
      </DashboardShell>
    </ThemeProvider>
  );
}