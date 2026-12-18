import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  CssBaseline,
  Divider,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  TextField,
  ThemeProvider,
  Toolbar,
  Tooltip,
  Typography,
  useMediaQuery,
  MenuList,
  Snackbar,
} from '@mui/material';
import {
  Bell,
  ChevronDown,
  LogOut,
  Maximize2,
  Menu as MenuIcon,
  Minimize2,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import createAppTheme from '../theme/appTheme';
import api from '../api/client';

const logoutWarning =
  'Your browser session was cleared, but the server could not confirm session invalidation. Sign in again only after reconnecting to the server.';

const initials = (name = '') =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'U';

export default function DashboardShell({
  currentUser,
  onLogout,
  title,
  subtitle,
  navItems,
  navGroups = [],
  activeItem,
  onNavigate,
  onRefresh,
  loading = false,
  refreshing = loading,
  onSearchChange,
  headerActions,
  children,
}) {
  const navigate = useNavigate();
  const isMobile = useMediaQuery('(max-width:900px)');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileAnchor, setProfileAnchor] = useState(null);
  const [notificationsAnchor, setNotificationsAnchor] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [searchAnchor, setSearchAnchor] = useState(null);
  const [searchValue, setSearchValue] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [themeMode, setThemeMode] = useState(() => (
    localStorage.getItem('it-workflow-theme') === 'dark' ? 'dark' : 'light'
  ));
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));
  const [utilityError, setUtilityError] = useState('');
  const searchInputRef = useRef(null);
  const appTheme = useMemo(() => createAppTheme(themeMode), [themeMode]);
  const [openGroups, setOpenGroups] = useState(() =>
    Object.fromEntries(navGroups.map(({ id }) => [id, true]))
  );
  const isCollapsed = !isMobile && sidebarCollapsed;
  const roleLabel = String(currentUser?.role || 'User').replace(/[_-]/g, ' ');
  const userInitials = initials(currentUser?.name || currentUser?.email || '');
  const avatarSrc = currentUser?.profileImage || currentUser?.profile_image || undefined;

  useEffect(() => {
    localStorage.setItem('it-workflow-theme', themeMode);
  }, [themeMode]);

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', syncFullscreen);
    return () => document.removeEventListener('fullscreenchange', syncFullscreen);
  }, []);

  useEffect(() => {
    if (mobileSearchOpen) searchInputRef.current?.focus();
  }, [mobileSearchOpen]);

  const handleLogout = async () => {
    setProfileAnchor(null);
    const invalidated = await onLogout();
    navigate('/login', {
      replace: true,
      state: invalidated ? undefined : { logoutWarning },
    });
  };

  const groups = navGroups.length ? navGroups : [{ id: 'main', label: null }];
  const searchResults = searchValue.trim()
    ? navItems.filter((item) => item.label.toLowerCase().includes(searchValue.trim().toLowerCase()))
    : [];
  const selectSearchResult = (item) => {
    onNavigate(item.id);
    setSearchValue('');
    setSearchAnchor(null);
    setMobileSearchOpen(false);
    setMobileNavOpen(false);
  };
  const loadNotifications = async () => {
    setNotificationsLoading(true);
    setNotificationsError('');
    try {
      const response = await api.get('/notifications');
      setNotifications(response.data.data?.notifications || []);
      setUnreadNotifications(Number(response.data.data?.unreadCount || 0));
    } catch (requestError) {
      setNotificationsError(
        requestError.response?.data?.message || 'Unable to load notifications.'
      );
    } finally {
      setNotificationsLoading(false);
    }
  };
  const markNotificationRead = async (notificationId) => {
    try {
      await api.patch(`/notifications/${notificationId}/read`);
      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? { ...notification, read_at: notification.read_at || new Date().toISOString() }
            : notification
        )
      );
      setUnreadNotifications((count) => Math.max(0, count - 1));
    } catch (requestError) {
      setNotificationsError(
        requestError.response?.data?.message || 'Unable to update notification.'
      );
    }
  };
  const markAllNotificationsRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      const readAt = new Date().toISOString();
      setNotifications((current) =>
        current.map((notification) => ({ ...notification, read_at: notification.read_at || readAt }))
      );
      setUnreadNotifications(0);
    } catch (requestError) {
      setNotificationsError(
        requestError.response?.data?.message || 'Unable to update notifications.'
      );
    }
  };
  const toggleFullscreen = async () => {
    if (!document.fullscreenEnabled) {
      setUtilityError('Fullscreen mode is not available in this browser.');
      return;
    }
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      setUtilityError('Unable to change fullscreen mode.');
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <Box className={themeMode === 'dark' ? 'app-theme-dark' : undefined} sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default', color: 'text.primary' }}>
        <Drawer
          variant={isMobile ? 'temporary' : 'permanent'}
          open={isMobile ? mobileNavOpen : true}
          onClose={() => setMobileNavOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            width: isMobile ? 'min(276px, 88vw)' : isCollapsed ? 76 : 252,
            flexShrink: 0,
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: isMobile ? 'min(276px, 88vw)' : isCollapsed ? 76 : 252,
              position: 'fixed',
              height: '100vh',
              display: 'flex',
              flexDirection: 'column',
              overflowX: 'hidden',
              bgcolor: '#17243A',
              color: '#E2E8F0',
              borderRight: '1px solid #26354B',
            },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 72, px: isCollapsed ? 2 : 2.25, borderBottom: '1px solid #26354B' }}>
            <Box sx={{ display: 'grid', placeItems: 'center', width: 36, height: 36, flexShrink: 0, borderRadius: '10px', bgcolor: '#243B5A', color: '#8FC2FF' }}>
              <Workflow size={19} />
            </Box>
            {!isCollapsed && (
              <Box>
                <Typography fontWeight={750} fontSize={15} color="#F8FAFC">IT Workflow</Typography>
                <Typography variant="caption" sx={{ color: '#9BAAC0' }}>Management system</Typography>
              </Box>
            )}
          </Box>

          <Box component="nav" aria-label="Dashboard navigation" sx={{ flex: 1, overflowY: 'auto', p: isCollapsed ? 1 : 1.5 }}>
            {groups.map((group) => {
              const items = navItems.filter((item) => (item.group || 'main') === group.id);
              if (!items.length) return null;
              return (
                <Box key={group.id} sx={{ mb: 1.25 }}>
                  {group.label && !isCollapsed && (
                    <Button
                      type="button"
                      fullWidth
                      onClick={() => setOpenGroups((state) => ({ ...state, [group.id]: !state[group.id] }))}
                      aria-expanded={Boolean(openGroups[group.id])}
                      endIcon={openGroups[group.id] ? <ChevronDown size={14} /> : <ChevronDown size={14} style={{ transform: 'rotate(-90deg)' }} />}
                      sx={{
                        justifyContent: 'space-between',
                        px: 1.5,
                        minHeight: 34,
                        color: '#8C9BB1',
                        fontSize: 11,
                        fontWeight: 750,
                        letterSpacing: '.06em',
                        textTransform: 'uppercase',
                      }}
                    >
                      {group.label}
                    </Button>
                  )}
                  {(!group.label || isCollapsed || openGroups[group.id]) && (
                    <List disablePadding>
                      {items.map(({ id, label, icon: Icon }) => (
                        <ListItemButton
                          key={id}
                          selected={activeItem === id}
                          onClick={() => {
                            onNavigate(id);
                            setMobileNavOpen(false);
                          }}
                          aria-current={activeItem === id ? 'page' : undefined}
                          aria-label={label}
                          title={isCollapsed ? label : undefined}
                          sx={{
                            minHeight: 43,
                            px: isCollapsed ? 1.5 : 1.75,
                            mb: 0.4,
                            borderRadius: '10px',
                            justifyContent: isCollapsed ? 'center' : 'flex-start',
                            position: 'relative',
                            color: activeItem === id ? '#F8FAFC' : '#B5C0D0',
                            '&:hover': { bgcolor: '#22344D', color: '#F8FAFC' },
                            '&.Mui-selected': { bgcolor: '#243B5A', color: '#F8FAFC', fontWeight: 700 },
                            '&.Mui-selected::before': {
                              content: '""',
                              position: 'absolute',
                              left: 0,
                              top: 8,
                              bottom: 8,
                              width: 3,
                              borderRadius: '0 4px 4px 0',
                              bgcolor: '#60A5FA',
                            },
                            '&.Mui-selected:hover': { bgcolor: '#243B5A' },
                          }}
                        >
                          <ListItemIcon sx={{ minWidth: isCollapsed ? 0 : 37, color: 'inherit' }}>
                            <Icon size={18} />
                          </ListItemIcon>
                          {!isCollapsed && (
                            <ListItemText primary={label} primaryTypographyProps={{ fontSize: 13, fontWeight: activeItem === id ? 700 : 550 }} />
                          )}
                        </ListItemButton>
                      ))}
                    </List>
                  )}
                </Box>
              );
            })}
          </Box>

          <Box sx={{ p: isCollapsed ? 1.25 : 1.75, borderTop: '1px solid #26354B' }}>
            <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 1.25, justifyContent: isCollapsed ? 'center' : 'flex-start' }}>
              <Badge overlap="circular" variant="dot" anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} sx={{ '& .MuiBadge-badge': { bgcolor: '#22C55E', boxShadow: '0 0 0 2px #17243A' } }}>
              <Avatar src={avatarSrc} sx={{ width: 35, height: 35, bgcolor: '#DCEFEA', color: '#356FAF', fontSize: 12, fontWeight: 750 }}>
                {userInitials}
              </Avatar>
              </Badge>
              {!isCollapsed && (
                <Box sx={{ minWidth: 0 }}>
                  <Typography noWrap fontWeight={700} fontSize={12} color="#F8FAFC">{currentUser?.name || 'Account'}</Typography>
                  <Typography noWrap variant="caption" sx={{ color: '#9BAAC0', textTransform: 'capitalize' }}>{roleLabel}</Typography>
                </Box>
              )}
            </Stack>
            <Tooltip title={isCollapsed ? 'Logout' : ''} placement="right">
              <Button
                type="button"
                fullWidth
                variant="outlined"
                color="error"
                onClick={handleLogout}
                startIcon={<LogOut size={15} />}
                sx={{
                  justifyContent: isCollapsed ? 'center' : 'flex-start',
                  minWidth: 0,
                  px: isCollapsed ? 1 : 1.5,
                  color: '#FCA5A5',
                  borderColor: 'rgba(248,113,113,.38)',
                  bgcolor: 'rgba(127,29,29,.12)',
                  '&:hover': { bgcolor: 'rgba(127,29,29,.24)', borderColor: '#F87171' },
                  '& .MuiButton-startIcon': { mr: isCollapsed ? 0 : 1 },
                }}
              >
                {!isCollapsed && 'Logout'}
              </Button>
            </Tooltip>
          </Box>
        </Drawer>

        <Box sx={{ display: 'flex', flex: 1, minWidth: 0, height: '100vh', flexDirection: 'column' }}>
          <AppBar position="sticky" color="inherit" elevation={0} sx={{ top: 0, zIndex: (theme) => theme.zIndex.drawer - 1, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
            <Toolbar sx={{ minHeight: '68px !important', gap: 1, px: { xs: 1.5, sm: 2.5 }, flexWrap: { xs: 'wrap', md: 'nowrap' }, py: { xs: 1, md: 0 } }}>
              <Tooltip title={isMobile ? 'Open navigation' : isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
                <IconButton
                  onClick={() => isMobile ? setMobileNavOpen((open) => !open) : setSidebarCollapsed((collapsed) => !collapsed)}
                  aria-label={isMobile ? 'Toggle navigation' : isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                  aria-expanded={isMobile ? mobileNavOpen : !isCollapsed}
                  size="small"
                >
                  {isMobile ? mobileNavOpen ? <X size={19} /> : <MenuIcon size={19} /> : isCollapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
                </IconButton>
              </Tooltip>

              <Box sx={{ minWidth: { xs: 90, sm: 120, md: 150 }, flex: 1, display: { xs: mobileSearchOpen ? 'none' : 'block', md: 'block' } }}>
                <Typography variant="h6" fontSize={17} fontWeight={750} lineHeight={1.3}>{title}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>
                  {roleLabel} / <Box component="span" sx={{ color: 'text.primary', fontWeight: 650 }}>{title}</Box>
                  {subtitle && <Box component="span" sx={{ display: { xs: 'none', md: 'inline' }, color: 'text.secondary', fontWeight: 400 }}> · {subtitle}</Box>}
                </Typography>
              </Box>

              <Tooltip title="Search pages">
                <IconButton
                  aria-label="Open page search"
                  onClick={() => setMobileSearchOpen((open) => !open)}
                  sx={{ display: { xs: mobileSearchOpen ? 'none' : 'inline-flex', md: 'none' } }}
                  size="small"
                >
                  <Search size={18} />
                </IconButton>
              </Tooltip>
              <TextField
                size="small"
                inputRef={searchInputRef}
                value={searchValue}
                onFocus={(event) => setSearchAnchor(event.currentTarget)}
                onChange={(event) => {
                  setSearchValue(event.target.value);
                  onSearchChange?.(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && searchResults[0]) {
                    event.preventDefault();
                    selectSearchResult(searchResults[0]);
                  }
                  if (event.key === 'Escape') {
                    setSearchAnchor(null);
                    setMobileSearchOpen(false);
                  }
                }}
                placeholder="Search pages"
                aria-label="Search pages and sections"
                sx={{
                  display: { xs: mobileSearchOpen ? 'flex' : 'none', md: 'flex' },
                  width: { xs: mobileSearchOpen ? 100 : 0, md: 135, lg: 220 },
                  mr: 0.5,
                  '& .MuiOutlinedInput-root': { bgcolor: 'action.hover' },
                }}
                InputProps={{ startAdornment: <Search size={16} color="#64748B" style={{ marginRight: 8 }} /> }}
              />
              <Menu
                anchorEl={searchAnchor}
                open={Boolean(searchAnchor && searchValue.trim())}
                onClose={() => setSearchAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
                transformOrigin={{ vertical: 'top', horizontal: 'left' }}
              >
                <MenuList dense sx={{ minWidth: 220, py: 0.5 }}>
                  {searchResults.length ? searchResults.map((item) => (
                    <MenuItem key={item.id} onClick={() => selectSearchResult(item)}>
                      {item.label}
                    </MenuItem>
                  )) : (
                    <MenuItem disabled>No matching pages or sections</MenuItem>
                  )}
                </MenuList>
              </Menu>
              {headerActions}
              <Tooltip title={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} mode`}>
                <IconButton
                  aria-label={`Switch to ${themeMode === 'dark' ? 'light' : 'dark'} mode`}
                  onClick={() => setThemeMode((mode) => mode === 'dark' ? 'light' : 'dark')}
                  size="small"
                >
                  {themeMode === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                </IconButton>
              </Tooltip>
              <Tooltip title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
                <IconButton
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  onClick={toggleFullscreen}
                  size="small"
                  sx={{ display: { xs: 'none', lg: 'inline-flex' } }}
                >
                  {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                </IconButton>
              </Tooltip>
              <Tooltip title="Refresh current page">
                <span>
                  <Button
                    variant="outlined"
                    size="small"
                    onClick={onRefresh}
                    disabled={!onRefresh || refreshing}
                    aria-label="Refresh current page"
                    sx={{ minWidth: { xs: 38, sm: 40 }, px: { xs: 1, sm: 1.25 } }}
                  >
                    <RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />
                    <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' }, ml: 0.75 }}>Refresh</Box>
                  </Button>
                </span>
              </Tooltip>
              <Tooltip title="Notifications">
                <IconButton
                  aria-label={`Notifications${unreadNotifications ? `, ${unreadNotifications} unread` : ''}`}
                  onClick={(event) => {
                    setNotificationsAnchor(event.currentTarget);
                    loadNotifications();
                  }}
                  size="small"
                >
                  <Badge badgeContent={unreadNotifications} color="error" max={99}>
                    <Bell size={18} />
                  </Badge>
                </IconButton>
              </Tooltip>
              <Menu
                anchorEl={notificationsAnchor}
                open={Boolean(notificationsAnchor)}
                onClose={() => setNotificationsAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              >
                <Box sx={{ minWidth: { xs: 280, sm: 340 }, maxWidth: '90vw' }}>
                  <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.25 }}>
                    <Typography variant="subtitle2" fontWeight={700}>Notifications</Typography>
                    <Button
                      size="small"
                      onClick={markAllNotificationsRead}
                      disabled={!unreadNotifications}
                    >
                      Mark all read
                    </Button>
                  </Stack>
                  <Divider />
                  <Box sx={{ maxHeight: 390, overflowY: 'auto', py: 0.5 }}>
                    {notificationsLoading ? (
                      <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 2 }}>
                        Loading notifications…
                      </Typography>
                    ) : notificationsError ? (
                      <Typography role="alert" variant="body2" color="error" sx={{ px: 2, py: 2 }}>
                        {notificationsError}
                      </Typography>
                    ) : notifications.length ? notifications.map((notification) => (
                      <MenuItem
                        key={notification.id}
                        onClick={() => {
                          if (!notification.read_at) markNotificationRead(notification.id);
                        }}
                        sx={{
                          display: 'block',
                          whiteSpace: 'normal',
                          borderLeft: notification.read_at ? '3px solid transparent' : '3px solid #356FAF',
                          px: 1.75,
                          py: 1.25,
                        }}
                      >
                        <Typography variant="body2" fontWeight={notification.read_at ? 500 : 700}>
                          {notification.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" display="block">
                          {notification.message}
                        </Typography>
                        <Typography variant="caption" color="text.disabled" display="block" sx={{ mt: 0.25 }}>
                          {notification.created_at ? new Date(notification.created_at).toLocaleString() : ''}
                        </Typography>
                      </MenuItem>
                    )) : (
                      <Typography variant="body2" color="text.secondary" sx={{ px: 2, py: 2 }}>
                        No notifications yet.
                      </Typography>
                    )}
                  </Box>
                </Box>
              </Menu>
              <Button
                aria-label="Open profile menu"
                aria-haspopup="true"
                aria-expanded={profileAnchor ? 'true' : undefined}
                onClick={(event) => setProfileAnchor(event.currentTarget)}
                endIcon={<ChevronDown size={14} />}
                sx={{ minWidth: 0, px: 0.5, gap: 0.75, color: 'text.primary' }}
              >
                <Avatar src={avatarSrc} sx={{ width: 33, height: 33, bgcolor: '#DCEFEA', color: '#3E716A', fontSize: 12, fontWeight: 750 }}>
                  {userInitials}
                </Avatar>
                <Box sx={{ display: { xs: 'none', lg: 'block' }, textAlign: 'left', lineHeight: 1.25 }}>
                  <Typography fontSize={12} fontWeight={700}>{currentUser?.name || 'Account'}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>{roleLabel}</Typography>
                </Box>
              </Button>
              <Menu
                anchorEl={profileAnchor}
                open={Boolean(profileAnchor)}
                onClose={() => setProfileAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              >
                <Box sx={{ px: 2, py: 1, minWidth: 220 }}>
                  <Typography variant="subtitle2" fontWeight={700}>{currentUser?.name || 'Account'}</Typography>
                  <Typography variant="body2" color="text.secondary">{currentUser?.email || ''}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'capitalize' }}>{roleLabel}</Typography>
                </Box>
                <Divider />
                <MenuItem onClick={handleLogout} sx={{ gap: 1, color: 'error.main' }}>
                  <LogOut size={16} />Logout
                </MenuItem>
              </Menu>
            </Toolbar>
          </AppBar>

          {loading && <Box sx={{ height: 2 }}><Box sx={{ height: 2, bgcolor: 'primary.main' }} /></Box>}
          <Box component="main" sx={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
            {children}
          </Box>
        </Box>
      </Box>
      <Snackbar open={Boolean(utilityError)} autoHideDuration={5000} onClose={() => setUtilityError('')}>
        <Alert severity="error" onClose={() => setUtilityError('')}>{utilityError}</Alert>
      </Snackbar>
    </ThemeProvider>
  );
}
