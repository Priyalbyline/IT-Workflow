import { createTheme } from '@mui/material/styles';

export default function createAppTheme(mode = 'light') {
  const dark = mode === 'dark';

  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#7597FF' : '#356FAF', dark: '#2D6098', light: '#5B8FC7' },
      secondary: { main: '#5B8FC7' },
      background: { default: dark ? '#101827' : '#F8FAFC', paper: dark ? '#182435' : '#FFFFFF' },
      text: { primary: dark ? '#E5EAF2' : '#334155', secondary: dark ? '#A6B0C1' : '#64748B' },
      success: { main: '#15803D', light: '#DCFCE7' },
      warning: { main: '#B45309', light: '#FEF3C7' },
      error: { main: '#B91C1C', light: '#FEE2E2' },
      info: { main: dark ? '#7597FF' : '#356FAF', light: '#DBEAFE' },
      divider: dark ? '#2D3B50' : '#E2E8F0',
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: 'Inter, "Segoe UI", system-ui, sans-serif',
      body1: { fontSize: 15 },
      body2: { fontSize: 14 },
      button: { textTransform: 'none', fontWeight: 600 },
    },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            borderColor: dark ? '#2D3B50' : '#E2E8F0',
            boxShadow: dark ? '0 2px 8px rgba(0, 0, 0, 0.18)' : '0 2px 8px rgba(30, 41, 59, 0.045)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: { minHeight: 40, borderRadius: 9 },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: { borderRadius: 9 },
        },
      },
      MuiTableCell: {
        styleOverrides: {
          head: {
            backgroundColor: dark ? '#202E41' : '#F8FAFC',
            color: dark ? '#A6B0C1' : '#64748B',
            fontWeight: 700,
          },
          root: { borderColor: dark ? '#2D3B50' : '#E2E8F0' },
        },
      },
    },
  });
}
