import {
  Box,
  Drawer,
  AppBar,
  Toolbar,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Button,
  Chip,
  Divider,
  Avatar,
  Stack,
} from '@mui/material';
import DashboardIcon from '@mui/icons-material/Dashboard';
import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import AnalyticsOutlinedIcon from '@mui/icons-material/AnalyticsOutlined';
import IntegrationInstructionsOutlinedIcon from '@mui/icons-material/IntegrationInstructionsOutlined';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import LogoutIcon from '@mui/icons-material/Logout';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import { useEffect, useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { clearUser, getUser } from '../utils/userSession';

const drawerWidth = 260;

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(getUser());
  const isDashboard = location.pathname === '/dashboard';
  const isMetricsGuide = location.pathname === '/metrics';
  const isProjectDashboard = /^\/project\/[^/]+\/dashboard$/.test(location.pathname);
  const isProjectDetails = /^\/project\/[^/]+$/.test(location.pathname);
  const pageTitle = location.pathname === '/new-project'
    ? 'Create New Project'
    : isMetricsGuide
      ? 'Metrics Guide'
      : isProjectDashboard
        ? 'Framework Dashboard'
        : isProjectDetails
          ? 'Project Details'
          : 'Dashboard';

  const navItems = [
    { label: 'Dashboard', icon: <DashboardIcon fontSize="small" />, path: '/dashboard', active: isDashboard },
    { label: 'New Project', icon: <AddCircleOutlineIcon fontSize="small" />, path: '/new-project', active: location.pathname === '/new-project' },
    { label: 'Metrics', icon: <AnalyticsOutlinedIcon fontSize="small" />, path: '/metrics', active: isMetricsGuide },
    // { label: 'Integrations', icon: <IntegrationInstructionsOutlinedIcon fontSize="small" />, active: false },
    // { label: 'Team', icon: <GroupOutlinedIcon fontSize="small" />, active: false },
    // { label: 'Settings', icon: <SettingsIcon fontSize="small" />, active: false },
  ];

  useEffect(() => {
    const syncUser = () => setUser(getUser());
    window.addEventListener('app:user-updated', syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener('app:user-updated', syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, []);

  return (
    <Box sx={{ display: 'flex' }}>
      <AppBar
        position="fixed"
        sx={{
          width: `calc(100% - ${drawerWidth}px)`,
          ml: `${drawerWidth}px`,
          bgcolor: 'rgba(255,255,255,0.92)',
          color: 'text.primary',
          boxShadow: 2,
          borderBottom: '1px solid',
          borderColor: 'divider',
          backdropFilter: 'blur(6px)',
        }}
      >
        <Toolbar sx={{ justifyContent: 'space-between', py: 0.5 }}>
          <Box>
            <Typography variant="h6" noWrap component="div">
              {pageTitle}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Monitor evaluation quality, throughput, and project health.
            </Typography>
          </Box>
          <Button
            variant="outlined"
            color="inherit"
            startIcon={<LogoutIcon />}
            onClick={() => {
              clearUser();
              navigate('/');
            }}
            sx={{ borderColor: '#cbd5e1', bgcolor: '#fff' }}
          >
            Logout
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        sx={{
          width: drawerWidth,
          flexShrink: 0,
          '& .MuiDrawer-paper': {
            width: drawerWidth,
            boxSizing: 'border-box',
            bgcolor: '#f8fbff',
            borderRight: '1px solid',
            borderColor: 'divider',
            backgroundImage: 'linear-gradient(180deg, #f8fbff 0%, #f3f7fd 100%)',
          },
        }}
        variant="permanent"
        anchor="left"
      >
        <Toolbar sx={{ px: 3, pt: 2 }}>
          <Box>
            <Typography variant="h6" color="primary" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
              Evalforge
            </Typography>
            <Chip label="Enterprise Workspace" size="small" sx={{ mt: 1, fontWeight: 600, bgcolor: '#dbeafe', color: '#1e3a8a' }} />
          </Box>
        </Toolbar>
        <Divider sx={{ mt: 2 }} />
        <List sx={{ px: 2, pt: 2 }}>
          {navItems.map((item) => (
            <ListItem key={item.label} disablePadding sx={{ mb: 0.8 }}>
              <ListItemButton
                selected={item.active}
                onClick={() => item.path && navigate(item.path)}
                sx={{
                  borderRadius: 2,
                  border: item.active ? '1px solid #bfdbfe' : '1px solid transparent',
                  bgcolor: item.active ? '#eff6ff' : 'transparent',
                  '&:hover': { bgcolor: '#eff6ff' },
                }}
              >
                <ListItemIcon sx={{ minWidth: 38, color: item.active ? 'primary.main' : 'text.secondary' }}>{item.icon}</ListItemIcon>
                <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '0.92rem', fontWeight: item.active ? 700 : 600 }} />
              </ListItemButton>
            </ListItem>
          ))}
        </List>

        <Box sx={{ mt: 'auto', mx: 2, mb: 2 }}>
          {user && (
            <Box sx={{ p: 2, borderRadius: 2.5, border: '1px solid #dbeafe', bgcolor: '#ffffffc9', backdropFilter: 'blur(6px)' }}>
              <Stack direction="row" spacing={1.2} alignItems="center">
                <Avatar sx={{ width: 38, height: 38, bgcolor: '#dbeafe', color: '#1d4ed8', fontWeight: 700 }}>
                  {user.full_name?.charAt(0) || <AccountCircleOutlinedIcon fontSize="small" />}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 700 }} noWrap>
                    {user.full_name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                    {user.role} at {user.company}
                  </Typography>
                </Box>
              </Stack>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.2 }}>
                {user.email}
              </Typography>
            </Box>
          )}
        </Box>
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, bgcolor: 'background.default', p: { xs: 2, md: 4 }, minHeight: '100vh', mt: 10 }}>
        <Outlet />
      </Box>
    </Box>
  );
}
