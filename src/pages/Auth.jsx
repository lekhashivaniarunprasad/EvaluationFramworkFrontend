import { useState } from 'react';
import {
  Box,
  Card,
  Typography,
  TextField,
  Button,
  Fade,
  Alert,
  CircularProgress,
  Stack,
  Grid,
  Chip,
} from '@mui/material';
import LoginIcon from '@mui/icons-material/Login';
import PersonAddAlt1Icon from '@mui/icons-material/PersonAddAlt1';
import BusinessCenterOutlinedIcon from '@mui/icons-material/BusinessCenterOutlined';
import BadgeOutlinedIcon from '@mui/icons-material/BadgeOutlined';
import { useNavigate } from 'react-router-dom';
import { showTopNotice } from '../utils/notifications';
import { saveUser } from '../utils/userSession';

function getErrorMessage(detail, fallback) {
  if (!detail) return fallback;
  if (typeof detail === 'string') return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => getErrorMessage(item, ''))
      .filter(Boolean)
      .join(', ') || fallback;
  }
  if (typeof detail === 'object') {
    return detail.msg || detail.message || detail.error || JSON.stringify(detail);
  }
  return String(detail);
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    password: '',
    company: '',
    role: ''
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (field) => (e) => {
    setForm({ ...form, [field]: e.target.value });
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const res = await fetch('https://etlab-projects.pwc.in/evalforge-be/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          credentials: 'include',
          body: JSON.stringify({
            email: form.email,
            password: form.password
          })
        });

        const data = await res.json();

        if (!res.ok) throw new Error(getErrorMessage(data.detail, 'Login failed'));

        saveUser(data.user);
        showTopNotice(data.message || 'Login successful');

        setTimeout(() => {
          navigate('/dashboard');
        }, 800);

      } else {
        const res = await fetch('https://etlab-projects.pwc.in/evalforge-be/auth/register', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            full_name: form.full_name,
            email: form.email,
            password: form.password,
            company: form.company,
            role: form.role
          })
        });

        const data = await res.json();

        if (!res.ok) throw new Error(getErrorMessage(data.detail, 'Registration failed'));

        showTopNotice(data.message || 'Registration successful');

        setTimeout(() => {
          setIsLogin(true);
        }, 1200);
      }

    } catch (err) {
      setError(err.message || 'Something went wrong');
    }

    setLoading(false);
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        px: 2,
        background: 'radial-gradient(circle at top left, rgba(29,78,216,0.12), transparent 28%), linear-gradient(180deg, #edf4ff 0%, #f8fbff 36%, #f3f6fb 100%)',
      }}
    >
      <Fade in={true} timeout={600}>
        <Card sx={{ width: '100%', maxWidth: 860, overflow: 'hidden', borderRadius: 4 }}>
          <Box sx={{ display: { xs: 'block', md: 'grid' }, gridTemplateColumns: '1.05fr 1.2fr' }}>
            <Box
              sx={{
                p: { xs: 3, md: 4 },
                color: '#eff6ff',
                background: 'linear-gradient(155deg, #163ea7 0%, #1d4ed8 52%, #0f766e 100%)',
              }}
            >
              <Chip
                label={isLogin ? 'Workspace Access' : 'Team Onboarding'}
                size="small"
                sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: 'inherit', fontWeight: 700 }}
              />
              <Typography variant="h4" sx={{ mt: 2, mb: 1.5, fontWeight: 800, lineHeight: 1.1 }}>
                {isLogin ? 'Sign in and continue evaluating' : 'Create your evaluation workspace'}
              </Typography>
              <Typography sx={{ color: 'rgba(239,246,255,0.82)', maxWidth: 320 }}>
                {isLogin
                  ? 'Access your projects, review runs, and manage model quality from one place.'
                  : 'Register your team details once, then configure projects and framework runs with the connected APIs.'}
              </Typography>

              <Stack spacing={1.2} sx={{ mt: 4 }}>
                <Box sx={{ display: 'flex', gap: 1.2, alignItems: 'center' }}>
                  <BusinessCenterOutlinedIcon fontSize="small" />
                  <Typography variant="body2">Structured workspace metadata</Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.2, alignItems: 'center' }}>
                  <BadgeOutlinedIcon fontSize="small" />
                  <Typography variant="body2">Profile details persisted after login</Typography>
                </Box>
              </Stack>
            </Box>

            <Box sx={{ p: { xs: 3, md: 4 } }}>
              <Typography variant="h5" sx={{ mb: 1 }}>
                {isLogin ? 'Sign in to your account' : 'Create an account'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                {isLogin ? 'Use your registered credentials to access the dashboard.' : 'Complete the details below to create a professional workspace profile.'}
              </Typography>

              <Stack component="form" spacing={2} onSubmit={handleSubmit}>

                {!isLogin && (
                  <Grid container spacing={2}>
                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Full Name"
                        value={form.full_name}
                        onChange={handleChange('full_name')}
                      />
                    </Grid>

                    <Grid item xs={12} md={6}>
                      <TextField
                        fullWidth
                        label="Role"
                        value={form.role}
                        onChange={handleChange('role')}
                      />
                    </Grid>

                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Company"
                        value={form.company}
                        onChange={handleChange('company')}
                      />
                    </Grid>
                  </Grid>
                )}

                <TextField
                  fullWidth
                  label="Email address"
                  value={form.email}
                  onChange={handleChange('email')}
                />

                <TextField
                  fullWidth
                  label="Password"
                  type="password"
                  value={form.password}
                  onChange={handleChange('password')}
                />

                {error && <Alert severity="error">{error}</Alert>}

                <Button
                  fullWidth
                  variant="contained"
                  type="submit"
                  size="large"
                  sx={{ mt: 1, py: 1.4 }}
                  startIcon={isLogin ? <LoginIcon /> : <PersonAddAlt1Icon />}
                  disabled={loading}
                >
                  {loading ? (
                    <CircularProgress size={22} color="inherit" />
                  ) : (
                    isLogin ? 'Sign In' : 'Sign Up'
                  )}
                </Button>

                <Button
                  color="primary"
                  onClick={() => {
                    setIsLogin(!isLogin);
                    setError(null);
                  }}
                >
                  {isLogin
                    ? 'Need an account? Sign Up'
                    : 'Already have an account? Sign In'}
                </Button>

              </Stack>
            </Box>
          </Box>
        </Card>
      </Fade>
    </Box>
  );
}
