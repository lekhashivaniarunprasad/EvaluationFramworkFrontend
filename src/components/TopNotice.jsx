import { useEffect, useState } from 'react';
import { Alert, Slide, Snackbar } from '@mui/material';

export default function TopNotice() {
  const [notice, setNotice] = useState({
    open: false,
    message: '',
    severity: 'success',
  });

  useEffect(() => {
    const handleNotice = (event) => {
      const { message, severity = 'success' } = event.detail || {};
      if (!message) return;

      setNotice({
        open: true,
        message,
        severity,
      });
    };

    window.addEventListener('app:notice', handleNotice);
    return () => window.removeEventListener('app:notice', handleNotice);
  }, []);

  return (
    <Snackbar
      open={notice.open}
      autoHideDuration={2200}
      onClose={() => setNotice((prev) => ({ ...prev, open: false }))}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      TransitionComponent={Slide}
    >
      <Alert
        severity={notice.severity}
        variant="filled"
        onClose={() => setNotice((prev) => ({ ...prev, open: false }))}
        sx={{
          minWidth: 320,
          boxShadow: '0 18px 40px rgba(15, 23, 42, 0.2)',
          borderRadius: 2,
        }}
      >
        {notice.message}
      </Alert>
    </Snackbar>
  );
}
