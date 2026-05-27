import { createTheme } from '@mui/material/styles';

export const theme = createTheme({
  palette: {
    background: { default: '#f3f6fb', paper: '#ffffff' },
    primary: { main: '#1d4ed8' },
    secondary: { main: '#0f766e' },
    text: { primary: '#1e293b', secondary: '#64748b' },
    divider: '#e2e8f0',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: "'Manrope', 'Helvetica', 'Arial', sans-serif",
    h5: { fontWeight: 600, letterSpacing: '-0.02em' },
    h6: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 500 },
  },
  shadows: [
    'none',
    '0 1px 3px rgba(15, 23, 42, 0.08)',
    '0 4px 14px rgba(15, 23, 42, 0.07)',
    '0 8px 24px rgba(15, 23, 42, 0.09)',
    '0 10px 30px rgba(15, 23, 42, 0.1)',
    '0 12px 34px rgba(15, 23, 42, 0.11)',
    '0 14px 40px rgba(15, 23, 42, 0.11)',
    '0 16px 46px rgba(15, 23, 42, 0.12)',
    '0 18px 52px rgba(15, 23, 42, 0.12)',
    '0 20px 58px rgba(15, 23, 42, 0.13)',
    '0 22px 64px rgba(15, 23, 42, 0.13)',
    '0 24px 70px rgba(15, 23, 42, 0.14)',
    '0 26px 74px rgba(15, 23, 42, 0.15)',
    '0 28px 78px rgba(15, 23, 42, 0.15)',
    '0 30px 84px rgba(15, 23, 42, 0.16)',
    '0 32px 90px rgba(15, 23, 42, 0.16)',
    '0 34px 96px rgba(15, 23, 42, 0.17)',
    '0 36px 102px rgba(15, 23, 42, 0.17)',
    '0 38px 108px rgba(15, 23, 42, 0.18)',
    '0 40px 114px rgba(15, 23, 42, 0.18)',
    '0 42px 120px rgba(15, 23, 42, 0.19)',
    '0 44px 126px rgba(15, 23, 42, 0.19)',
    '0 46px 132px rgba(15, 23, 42, 0.2)',
    '0 48px 138px rgba(15, 23, 42, 0.2)',
    '0 50px 144px rgba(15, 23, 42, 0.21)',
  ],
  components: {
    MuiCard: {
      styleOverrides: {
        root: {
          boxShadow: '0 8px 24px rgba(15, 23, 42, 0.06)',
          border: '1px solid #e2e8f0',
          backgroundImage: 'linear-gradient(180deg, #ffffff 0%, #fbfdff 100%)',
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 10,
        },
      },
    },
  },
});
