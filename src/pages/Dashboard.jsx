import {
  Box,
  Card,
  Typography,
  Button,
  Chip,
  LinearProgress,
  Avatar,
  Stack,
  CircularProgress,
  Alert
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import { useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';

export default function Dashboard() {

  const navigate = useNavigate();

  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {

    try {

      setLoading(true);

      const cookie = document.cookie;

      const res = await fetch("https://etlab-projects.pwc.in/evalforge-be/projects/", {
        method: "GET",
        headers: {
          "accept": "application/json",
          "Cookie": cookie
        },
        credentials: "include"
      });

      if (!res.ok) {
        throw new Error("Failed to fetch projects");
      }

      const data = await res.json();

      setProjects(data);

    } catch (err) {

      console.error(err);
      setError("Unable to load projects");

    } finally {

      setLoading(false);

    }
  };

  const totalProjects = projects.length;
  const activeProjects = projects.filter((project) => project.status !== 'draft').length;
  const totalRuns = projects.reduce((sum, project) => sum + (project.total_runs || 0), 0);
  const recentProjects = projects.filter((project) => project.created_at).length;

  const stats = [
    { label: 'Total Projects', value: totalProjects, growth: `${recentProjects} recent`, progress: totalProjects ? 82 : 0, icon: <SmartToyOutlinedIcon fontSize="small" /> },
    { label: 'Active Projects', value: activeProjects, growth: `${Math.max(totalProjects - activeProjects, 0)} drafts`, progress: totalProjects ? Math.round((activeProjects / totalProjects) * 100) : 0, icon: <BoltOutlinedIcon fontSize="small" /> },
    { label: 'Total Runs', value: totalRuns, growth: 'API synced', progress: totalRuns > 0 ? 76 : 16, icon: <CheckCircleOutlineIcon fontSize="small" /> },
    { label: 'Pending Reviews', value: projects.filter((project) => project.framework === 'pending').length, growth: 'Framework', progress: 58, icon: <ScheduleOutlinedIcon fontSize="small" /> },
  ];

  const formatDate = (value) => {
    if (!value) return 'Not run yet';

    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(value));
  };

  return (
    <Box sx={{ maxWidth: 1280, mx: 'auto' }}>

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Box>
          <Typography variant="h5">Evaluation Overview</Typography>
          <Typography color="text.secondary" sx={{ mt: 0.6 }}>
            Real-time performance snapshot across all LLM projects.
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/new-project')}
        >
          New Project
        </Button>
      </Box>

      <Box
        sx={{
          mb: 4,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
          gap: 2.4,
        }}
      >
        {stats.map((stat, idx) => (
          <Box key={stat.label}>
            <Card
              sx={{
                p: 2.5,
                borderRadius: 3,
                transition: 'transform 220ms ease, box-shadow 220ms ease',
                animation: `fadeRise 420ms ease ${idx * 70}ms both`,
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 4 },
              }}
            >
              <Stack direction="row" justifyContent="space-between">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Box sx={{ width: 30, height: 30, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: '#dbeafe', color: '#1d4ed8' }}>
                    {stat.icon}
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {stat.label}
                  </Typography>
                </Stack>

                <Chip
                  icon={<ArrowUpwardIcon sx={{ fontSize: '0.95rem !important' }} />}
                  label={stat.growth}
                  size="small"
                  sx={{ bgcolor: '#dbeafe', color: '#1d4ed8', fontWeight: 700 }}
                />
              </Stack>

              <Typography variant="h4" sx={{ mb: 1 }}>
                {stat.value}
              </Typography>

              <LinearProgress
                variant="determinate"
                value={stat.progress}
                sx={{ height: 8, borderRadius: 999, bgcolor: '#dbeafe', '& .MuiLinearProgress-bar': { borderRadius: 999 } }}
              />
            </Card>
          </Box>
        ))}
      </Box>

      <Typography variant="h6" sx={{ mb: 1.6 }}>
        Recent Projects
      </Typography>

      <Card sx={{ borderRadius: 3, overflow: 'hidden' }}>

        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: '2.1fr 1.2fr 1fr 1fr 1fr',
            px: 2.5,
            py: 1.6,
            bgcolor: '#f8fbff',
            borderBottom: '1px solid #e2e8f0',
          }}
        >
          <Typography variant="caption">PROJECT</Typography>
          <Typography variant="caption">MODEL / PROVIDER</Typography>
          <Typography variant="caption">STATUS</Typography>
          <Typography variant="caption">CREATED</Typography>
          <Typography variant="caption">RUNS</Typography>
        </Box>

        {loading && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 5 }}>
            <CircularProgress />
          </Box>
        )}

        {error && (
          <Box sx={{ p: 3 }}>
            <Alert severity="error">{error}</Alert>
          </Box>
        )}

        {!loading && !error && projects.length === 0 && (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ fontWeight: 700, mb: 0.5 }}>No projects yet</Typography>
            <Typography color="text.secondary">Create your first project to start running evaluations.</Typography>
          </Box>
        )}

        {!loading && !error && projects.map((p, idx) => (

          <Box
            key={p.id}
            onClick={() => navigate(`/project/${p.id}`)}
            sx={{
              display: 'grid',
              gridTemplateColumns: '2.1fr 1.2fr 1fr 1fr 1fr',
              px: 2.5,
              py: 1.8,
              borderBottom: idx < projects.length - 1 ? '1px solid #e2e8f0' : 'none',
              alignItems: 'center',
              cursor: 'pointer',
              transition: 'background-color 220ms ease',
              '&:hover': { bgcolor: '#f8fbff' },
            }}
          >

            <Stack direction="row" alignItems="center" spacing={1.4}>
              <Avatar sx={{ width: 34, height: 34, bgcolor: '#dbeafe', color: '#1d4ed8', fontWeight: 700 }}>
                {p.name?.charAt(0)}
              </Avatar>

              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 600 }} noWrap>
                  {p.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" noWrap>
                  {p.description || 'No description added'}
                </Typography>
              </Box>
            </Stack>

            <Box>
              <Typography color="text.primary" sx={{ fontWeight: 600 }}>
                {p.llm_model || 'Model pending'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {p.llm_provider || 'Provider pending'}
              </Typography>
            </Box>

            <Chip
              label={p.status === 'draft' ? 'Draft' : p.status}
              size="small"
              sx={{
                width: 88,
                justifyContent: 'center',
                fontWeight: 700,
                bgcolor: p.status === 'completed' ? '#dcfce7' : '#fef3c7',
                color: p.status === 'completed' ? '#166534' : '#92400e',
              }}
            />

            <Box>
              <Typography color="text.secondary">
                {formatDate(p.created_at)}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {p.framework === 'pending' ? 'Framework pending' : p.framework || 'Framework pending'}
              </Typography>
            </Box>

            <Typography sx={{ fontWeight: 600 }}>
              {p.total_runs}
            </Typography>

          </Box>

        ))}

      </Card>

      <style>
        {`
          @keyframes fadeRise {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>

    </Box>
  );
}