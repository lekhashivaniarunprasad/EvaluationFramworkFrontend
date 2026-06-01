import React from "react";
import { Routes, Route, Navigate } from 'react-router-dom';
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider, CssBaseline } from '@mui/material';
import { theme } from './theme';
import Layout from './components/Layout';
import TopNotice from './components/TopNotice';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import CreateProject from './pages/CreateProject';
import ProjectDetails from './pages/ProjectDetails';
import FrameworkDashboard from './pages/FrameworkDashboard';
import MetricsGuide from './pages/MetricsGuide';
import "./App.css";

function App() {
  return (
    <>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <TopNotice />
        <Routes>
          <Route path="/" element={<Auth />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/new-project" element={<CreateProject />} />
            <Route path="/metrics" element={<MetricsGuide />} />
            <Route path="/project/:id" element={<ProjectDetails />} />
            <Route path="/project/:id/dashboard" element={<FrameworkDashboard />} />
          </Route>
          <Route path="*" element={<Navigate replace to="/" />} />
        </Routes>
      </ThemeProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </>
  );
}

export default App;
