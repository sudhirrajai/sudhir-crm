import { useState, useEffect } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import PicaSprite from './PicaSprite'
import { apiGetDashboard } from '@/services/CrmService'
import useAuth from '@/auth/useAuth'
import { apiChangePassword, apiGetProfile, apiUpdateProfile } from '@/services/AuthService'

const PicaLayout = ({ children }) => {
    const location = useLocation()
    const navigate = useNavigate()
    const { user, signOut } = useAuth()

    const [isDark, setIsDark] = useState(() => {
        try {
            return localStorage.getItem('pica-theme') === 'dark' || document.documentElement.getAttribute('data-theme') === 'dark'
        } catch {
            return false
        }
    })

    const [sidebarHidden, setSidebarHidden] = useState(() => {
        try {
            return localStorage.getItem('pica-nav') === 'hidden' || document.documentElement.classList.contains('nav-hidden')
        } catch {
            return false
        }
    })

    const [drawerOpen, setDrawerOpen] = useState(false)
    const [dashboardsOpen, setDashboardsOpen] = useState(true)
    const [notesMenuOpen, setNotesMenuOpen] = useState(false)
    const [meMenuOpen, setMeMenuOpen] = useState(false)
    const [paletteOpen, setPaletteOpen] = useState(false)
    const [searchQuery, setSearchQuery] = useState('')
    const [dashStats, setDashStats] = useState(null)

    // Change Password Modal State
    const [changePasswordModalOpen, setChangePasswordModalOpen] = useState(false)
    const [cpCurrent, setCpCurrent] = useState('')
    const [cpNew, setCpNew] = useState('')
    const [cpConfirm, setCpConfirm] = useState('')
    const [cpLoading, setCpLoading] = useState(false)
    const [cpError, setCpError] = useState('')
    const [cpSuccess, setCpSuccess] = useState('')

    // User Profile State & Modal
    const [profileModalOpen, setProfileModalOpen] = useState(false)
    const [profileData, setProfileData] = useState({
        name: user?.name || 'Admin',
        email: user?.email || 'admin@crm.local',
        studio_name: 'Freelancer Studio',
        job_title: 'Lead Engineer',
        phone: '',
        location: '',
    })
    const [profileSaving, setProfileSaving] = useState(false)
    const [profileMsg, setProfileMsg] = useState('')
    const [profileErr, setProfileErr] = useState('')

    useEffect(() => {
        const syncProfile = () => {
            apiGetProfile()
                .then((res) => {
                    if (res?.user || res?.profile) {
                        setProfileData({
                            name: res.user?.name || user?.name || 'Admin',
                            email: res.user?.email || user?.email || 'admin@crm.local',
                            studio_name: res.profile?.studio_name || 'Freelancer Studio',
                            job_title: res.profile?.job_title || 'Lead Engineer',
                            phone: res.profile?.phone || '',
                            location: res.profile?.location || '',
                        })
                    }
                })
                .catch(() => {})
        }
        syncProfile()
        window.addEventListener('pica:profile-updated', syncProfile)
        return () => window.removeEventListener('pica:profile-updated', syncProfile)
    }, [])

    const handleSaveProfile = async (e) => {
        e.preventDefault()
        setProfileSaving(true)
        setProfileMsg('')
        setProfileErr('')
        try {
            const res = await apiUpdateProfile(profileData)
            if (res?.user || res?.profile) {
                setProfileData({
                    name: res.user?.name || profileData.name,
                    email: res.user?.email || profileData.email,
                    studio_name: res.profile?.studio_name || profileData.studio_name,
                    job_title: res.profile?.job_title || profileData.job_title,
                    phone: res.profile?.phone || '',
                    location: res.profile?.location || '',
                })
            }
            setProfileMsg(res?.message || 'Profile updated!')
            setTimeout(() => {
                setProfileModalOpen(false)
                setProfileMsg('')
            }, 1200)
        } catch (err) {
            setProfileErr(err?.response?.data?.message || err?.message || 'Failed to update profile')
        } finally {
            setProfileSaving(false)
        }
    }

    const handleChangePasswordSubmit = async (e) => {
        e.preventDefault()
        if (cpNew !== cpConfirm) {
            setCpError('New passwords do not match.')
            return
        }
        if (cpNew.length < 6) {
            setCpError('New password must be at least 6 characters.')
            return
        }
        setCpLoading(true)
        setCpError('')
        setCpSuccess('')
        try {
            const res = await apiChangePassword({
                current_password: cpCurrent,
                new_password: cpNew,
                new_password_confirmation: cpConfirm,
            })
            setCpSuccess(res?.message || 'Password changed successfully!')
            setCpCurrent('')
            setCpNew('')
            setCpConfirm('')
            setTimeout(() => {
                setChangePasswordModalOpen(false)
                setCpSuccess('')
            }, 1500)
        } catch (err) {
            setCpError(err?.response?.data?.message || err?.message || 'Failed to update password')
        } finally {
            setCpLoading(false)
        }
    }

    // Sync mobile drawer state with html.sidebar-open for scrim & slide-in
    useEffect(() => {
        if (drawerOpen) {
            document.documentElement.classList.add('sidebar-open')
        } else {
            document.documentElement.classList.remove('sidebar-open')
        }
        return () => {
            document.documentElement.classList.remove('sidebar-open')
        }
    }, [drawerOpen])

    // Auto-close mobile drawer and popovers on route navigation
    useEffect(() => {
        setDrawerOpen(false)
        setNotesMenuOpen(false)
        setMeMenuOpen(false)
    }, [location.pathname])

    // Load top-level badge counts
    useEffect(() => {
        apiGetDashboard().then((res) => {
            if (res) setDashStats(res)
        }).catch(() => {})
    }, [location.pathname])

    // Toggle Theme (Dark / Light)
    const toggleTheme = () => {
        const nextDark = !isDark
        setIsDark(nextDark)
        try {
            if (nextDark) {
                document.documentElement.setAttribute('data-theme', 'dark')
                document.documentElement.classList.add('dark')
                localStorage.setItem('pica-theme', 'dark')
            } else {
                document.documentElement.removeAttribute('data-theme')
                document.documentElement.classList.remove('dark')
                localStorage.setItem('pica-theme', 'light')
            }
            window.dispatchEvent(new CustomEvent('pica:theme', { detail: nextDark ? 'dark' : 'light' }))
        } catch (e) {
            console.error(e)
        }
    }

    // Ensure theme classes on mount
    useEffect(() => {
        if (isDark) {
            document.documentElement.setAttribute('data-theme', 'dark')
            document.documentElement.classList.add('dark')
        } else {
            document.documentElement.removeAttribute('data-theme')
            document.documentElement.classList.remove('dark')
        }
    }, [isDark])

    // Toggle Sidebar
    const toggleSidebar = () => {
        if (window.innerWidth >= 1088) { // desktop breakpoint (68rem)
            const next = !sidebarHidden
            setSidebarHidden(next)
            try {
                if (next) {
                    document.documentElement.classList.add('nav-hidden')
                    localStorage.setItem('pica-nav', 'hidden')
                } else {
                    document.documentElement.classList.remove('nav-hidden')
                    localStorage.setItem('pica-nav', 'shown')
                }
                setTimeout(() => window.dispatchEvent(new Event('resize')), 260)
            } catch (e) {
                console.error(e)
            }
        } else {
            setDrawerOpen(!drawerOpen)
        }
    }

    // Keyboard shortcut ⌘K / Ctrl+K
    useEffect(() => {
        const handleKeyDown = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault()
                setPaletteOpen(prev => !prev)
            }
            if (e.key === 'Escape') {
                setPaletteOpen(false)
                setDrawerOpen(false)
                setNotesMenuOpen(false)
                setMeMenuOpen(false)
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [])

    // Close menus on outside click
    useEffect(() => {
        const handleClick = () => {
            setNotesMenuOpen(false)
            setMeMenuOpen(false)
        }
        document.addEventListener('click', handleClick)
        return () => document.removeEventListener('click', handleClick)
    }, [])

    const navLinks = [
        { title: 'CRM Dashboard', path: '/dashboard-crm', kw: 'dashboard crm metrics deals' },
        { title: 'Projects Dashboard', path: '/dashboard-projects', kw: 'dashboard projects hours workload' },
        { title: 'Invoices & Hourly Billing', path: '/invoices', kw: 'invoices payments bills hourly rate' },
        { title: 'Pipelines & Deals Kanban', path: '/pipelines', kw: 'pipeline deals kanban leads stages' },
        { title: 'Clients Directory', path: '/clients', kw: 'clients contacts organizations' },
        { title: 'Projects Management', path: '/projects', kw: 'projects milestones tasks' },
        { title: 'BRD & Proposal Creator', path: '/documents', kw: 'documents brd proposal sow timeline specs' },
        { title: 'File & Asset Manager', path: '/files', kw: 'files assets folders uploads contracts' },
        { title: 'VPS & Hosting Tracker', path: '/hosting', kw: 'vps servers hosting subscriptions renewals profit' },
        { title: 'Currency Exchange', path: '/currencies', kw: 'currency exchange rates forex inr usd' },
    ]

    const filteredNav = navLinks.filter(item => 
        !searchQuery || 
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
        item.kw.includes(searchQuery.toLowerCase())
    )

    const isCurrent = (p) => location.pathname === p

    return (
        <>
            <PicaSprite />
            <a className="skip" href="#main">Skip to content</a>

            <div className="app">
                {/* Pica Desktop & Mobile Drawer Sidebar */}
                <aside 
                    className={`sidebar ${drawerOpen ? 'is-open' : ''}`} 
                    id="sidebar" 
                    aria-label="Main navigation"
                >
                    <div className="row between" style={{ paddingRight: 'var(--s-3)' }}>
                        <NavLink to="/dashboard-crm" className="brand" onClick={() => setDrawerOpen(false)}>
                            <span className="brand-mark" aria-hidden="true" />
                            <span>Pica Studio</span>
                        </NavLink>
                        <button
                            type="button"
                            className="icon-btn icon-btn--sm sidebar-close-btn"
                            onClick={() => setDrawerOpen(false)}
                            aria-label="Close navigation"
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                        </button>
                    </div>

                    <nav className="nav" aria-label="Main">
                        <p className="nav-label">Overview</p>
                        <details 
                            className={`nav-group ${isCurrent('/dashboard-crm') || isCurrent('/dashboard-projects') || isCurrent('/home') || isCurrent('/') ? 'is-current' : ''}`} 
                            open={dashboardsOpen}
                            onToggle={(e) => setDashboardsOpen(e.currentTarget.open)}
                        >
                            <summary>
                                <svg className="icon" aria-hidden="true"><use href="#i-overview"/></svg>
                                <span>Dashboards</span>
                                <svg className="icon chev" aria-hidden="true"><use href="#i-chevron-down"/></svg>
                            </summary>
                            <div className="nav-sub">
                                <NavLink 
                                    to="/dashboard-crm" 
                                    className={({ isActive }) => (isActive || location.pathname === '/' || location.pathname === '/home') ? 'font-bold' : ''}
                                    aria-current={isCurrent('/dashboard-crm') || isCurrent('/') || isCurrent('/home') ? 'page' : undefined}
                                >
                                    CRM
                                </NavLink>
                                <NavLink 
                                    to="/dashboard-projects" 
                                    aria-current={isCurrent('/dashboard-projects') ? 'page' : undefined}
                                >
                                    Projects
                                </NavLink>
                            </div>
                        </details>

                        <p className="nav-label">Workspace</p>
                        <NavLink 
                            to="/invoices" 
                            className="nav-link"
                            aria-current={isCurrent('/invoices') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg>
                            <span>Invoices</span>
                            {dashStats?.invoices_count > 0 && (
                                <span className="nav-count">{dashStats.invoices_count}</span>
                            )}
                        </NavLink>

                        <NavLink 
                            to="/pipelines" 
                            className="nav-link"
                            aria-current={isCurrent('/pipelines') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-kanban"/></svg>
                            <span>Kanban Pipeline</span>
                            {dashStats?.active_deals_count > 0 && (
                                <span className="nav-count">{dashStats.active_deals_count}</span>
                            )}
                        </NavLink>

                        <NavLink 
                            to="/clients" 
                            className="nav-link"
                            aria-current={isCurrent('/clients') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-users"/></svg>
                            <span>Clients</span>
                            {dashStats?.clients_count > 0 && (
                                <span className="nav-count">{dashStats.clients_count}</span>
                            )}
                        </NavLink>

                        <NavLink 
                            to="/projects" 
                            className="nav-link"
                            aria-current={isCurrent('/projects') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-rocket"/></svg>
                            <span>Projects</span>
                            {dashStats?.projects_count > 0 && (
                                <span className="nav-count">{dashStats.projects_count}</span>
                            )}
                        </NavLink>

                        <NavLink 
                            to="/documents" 
                            className="nav-link"
                            aria-current={isCurrent('/documents') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-file"/></svg>
                            <span>BRD &amp; Proposals</span>
                        </NavLink>

                        <NavLink 
                            to="/files" 
                            className="nav-link"
                            aria-current={isCurrent('/files') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-folder"/></svg>
                            <span>File Manager</span>
                        </NavLink>

                        <p className="nav-label">Infrastructure</p>
                        <NavLink 
                            to="/hosting" 
                            className="nav-link"
                            aria-current={isCurrent('/hosting') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-server"/></svg>
                            <span>VPS &amp; Hosting</span>
                        </NavLink>

                        <NavLink 
                            to="/currencies" 
                            className="nav-link"
                            aria-current={isCurrent('/currencies') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-currency"/></svg>
                            <span>Currencies</span>
                        </NavLink>

                        <NavLink 
                            to="/profile" 
                            className="nav-link"
                            aria-current={isCurrent('/profile') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-users"/></svg>
                            <span>Profile &amp; Portal</span>
                        </NavLink>

                        <NavLink 
                            to="/settings" 
                            className="nav-link"
                            aria-current={isCurrent('/settings') ? 'page' : undefined}
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-sliders"/></svg>
                            <span>Settings &amp; AI</span>
                        </NavLink>
                    </nav>

                    <div className="sidebar-foot">
                        <strong className="t-sm">Studio Storage</strong>
                        <p>{dashStats?.storage_used || '0 B of 10 GB used'}</p>
                        <div className="bar bar--sm mt-3" style={{ '--v': `${dashStats?.storage_percent ?? 0}%`, '--c': 'var(--chart-ink)' }}>
                            <span></span>
                        </div>
                    </div>
                </aside>

                <div 
                    className="sidebar-scrim" 
                    onClick={() => setDrawerOpen(false)} 
                    aria-hidden="true" 
                />

                <div className="main">
                    {/* Pica Topbar Header */}
                    <header className="topbar">
                        <button 
                            type="button" 
                            className="icon-btn" 
                            onClick={toggleSidebar} 
                            aria-label="Toggle navigation"
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-sidebar"/></svg>
                        </button>

                        <NavLink to="/dashboard-crm" className="brand">
                            <span className="brand-mark" aria-hidden="true" />
                            <span>Pica</span>
                        </NavLink>

                        <nav className="top-crumbs" aria-label="Breadcrumb">
                            <ol className="crumbs">
                                <li><span>Studio</span></li>
                                <li>
                                    {location.pathname === '/dashboard-projects'
                                        ? 'Projects Dashboard'
                                        : location.pathname === '/invoices'
                                        ? 'Invoices'
                                        : location.pathname === '/pipelines'
                                        ? 'Pipeline & Kanban'
                                        : location.pathname === '/clients'
                                        ? 'Clients'
                                        : location.pathname === '/projects'
                                        ? 'Projects'
                                        : location.pathname === '/documents'
                                        ? 'Documents & BRD'
                                        : location.pathname === '/files'
                                        ? 'File Manager'
                                        : location.pathname === '/hosting'
                                        ? 'VPS Hosting & Margin'
                                        : location.pathname === '/currencies'
                                        ? 'Currencies'
                                        : location.pathname === '/settings'
                                        ? 'Settings & AI'
                                        : location.pathname === '/profile'
                                        ? 'Profile & Business Portal'
                                        : location.pathname.startsWith('/project/')
                                        ? 'Project Details'
                                        : location.pathname.startsWith('/invoice/')
                                        ? 'Invoice Details'
                                        : 'CRM Dashboard'}
                                </li>
                            </ol>
                        </nav>

                        <button 
                            type="button" 
                            className="search-trigger" 
                            onClick={() => setPaletteOpen(true)} 
                            aria-label="Search and jump to"
                        >
                            <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                            <span className="label">Search pages and actions…</span>
                            <kbd>⌘K</kbd>
                        </button>

                        <div className="topbar-tools">
                            {/* Dark/Light Mode Switcher */}
                            <button 
                                type="button" 
                                className="icon-btn theme-switch" 
                                onClick={toggleTheme} 
                                aria-pressed={isDark}
                                title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                            >
                                <svg className="icon icon-moon" aria-hidden="true"><use href="#i-moon"/></svg>
                                <svg className="icon icon-sun" aria-hidden="true"><use href="#i-sun"/></svg>
                                <span className="sr-only">Toggle dark mode</span>
                            </button>

                            {/* Notifications Popover */}
                            <div className="popover" onClick={(e) => e.stopPropagation()}>
                                <button 
                                    type="button" 
                                    className="icon-btn" 
                                    onClick={() => { setNotesMenuOpen(!notesMenuOpen); setMeMenuOpen(false); }}
                                    aria-expanded={notesMenuOpen}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-bell"/></svg>
                                    <span className="dot" aria-hidden="true" />
                                    <span className="sr-only">Notifications</span>
                                </button>
                                <div className={`menu menu--wide ${notesMenuOpen ? 'is-open' : ''}`}>
                                    <div className="menu-head">
                                        <strong>Studio Activity</strong>
                                        <small>{(dashStats?.recentActivity || []).length} recent</small>
                                    </div>
                                    {(dashStats?.recentActivity || []).length === 0 ? (
                                        <div className="menu-note">
                                            <span className="mark c-soft" />
                                            <span>No recent studio activity yet<time>—</time></span>
                                        </div>
                                    ) : (
                                        (dashStats?.recentActivity || []).slice(0, 4).map((act, idx) => (
                                            <div key={idx} className="menu-note">
                                                <span className={`mark ${act.status === 0 ? 'c-yellow' : 'c-blue'}`} />
                                                <span>
                                                    {act.comment}
                                                    <time>
                                                        {act.dateTime
                                                            ? new Date(act.dateTime * 1000).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
                                                            : 'Recent'}
                                                    </time>
                                                </span>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>

                            {/* User Profile Popover */}
                            <div className="popover" onClick={(e) => e.stopPropagation()}>
                                <button 
                                    type="button" 
                                    className="me" 
                                    onClick={() => { setMeMenuOpen(!meMenuOpen); setNotesMenuOpen(false); }}
                                    aria-expanded={meMenuOpen}
                                >
                                    <span className="avatar avatar--ink">
                                        {(profileData.name || 'FL').substring(0, 2).toUpperCase()}
                                    </span>
                                    <span className="who">
                                        {profileData.name || profileData.studio_name}
                                        <small>{profileData.job_title || 'Lead Engineer'}</small>
                                    </span>
                                </button>
                                <div className={`menu ${meMenuOpen ? 'is-open' : ''}`}>
                                    <div className="menu-head">
                                        <strong>{profileData.name || user?.name || 'Freelancer Studio'}</strong>
                                        <small>{profileData.email || user?.email || 'admin@crm.local'}</small>
                                    </div>
                                    <NavLink to="/profile" onClick={() => setMeMenuOpen(false)}>
                                        <svg className="icon" aria-hidden="true"><use href="#i-users"/></svg> Profile &amp; Business Portal
                                    </NavLink>
                                    <NavLink to="/dashboard-crm" onClick={() => setMeMenuOpen(false)}>
                                        <svg className="icon" aria-hidden="true"><use href="#i-overview"/></svg> CRM Dashboard
                                    </NavLink>
                                    <NavLink to="/dashboard-projects" onClick={() => setMeMenuOpen(false)}>
                                        <svg className="icon" aria-hidden="true"><use href="#i-rocket"/></svg> Projects Dashboard
                                    </NavLink>
                                    <NavLink to="/currencies" onClick={() => setMeMenuOpen(false)}>
                                        <svg className="icon" aria-hidden="true"><use href="#i-card"/></svg> Currency Settings
                                    </NavLink>
                                    <NavLink to="/settings" onClick={() => setMeMenuOpen(false)}>
                                        <svg className="icon" aria-hidden="true"><use href="#i-sliders"/></svg> Settings &amp; AI
                                    </NavLink>
                                    <button
                                        type="button"
                                        className="btn btn--plain"
                                        style={{ width: '100%', justifyContent: 'flex-start', padding: 'var(--s-2) var(--s-3)', fontSize: 'var(--t-sm)', border: 'none' }}
                                        onClick={() => {
                                            toggleTheme()
                                            setMeMenuOpen(false)
                                        }}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href={isDark ? '#i-sun' : '#i-moon'}/></svg>
                                        {isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                                    </button>
                                    <hr style={{ margin: 'var(--s-1) 0', border: 'none', borderTop: '1px solid var(--border)' }} />
                                    <button
                                        type="button"
                                        className="btn btn--plain"
                                        style={{ width: '100%', justifyContent: 'flex-start', padding: 'var(--s-2) var(--s-3)', fontSize: 'var(--t-sm)', border: 'none' }}
                                        onClick={() => {
                                            setMeMenuOpen(false)
                                            setChangePasswordModalOpen(true)
                                        }}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-lock"/></svg>
                                        Change Password
                                    </button>
                                    <button
                                        type="button"
                                        className="btn btn--plain"
                                        style={{ width: '100%', justifyContent: 'flex-start', padding: 'var(--s-2) var(--s-3)', fontSize: 'var(--t-sm)', color: 'var(--red, #e53e3e)', border: 'none' }}
                                        onClick={() => {
                                            setMeMenuOpen(false)
                                            signOut()
                                        }}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-logout"/></svg>
                                        Sign Out
                                    </button>
                                </div>
                            </div>
                        </div>
                    </header>

                    {/* Page Content Body */}
                    <main className="page" id="main">
                        {children}
                    </main>

                    {/* Pica Page Footer */}
                    <footer className="foot">
                        <span>© 2026 Freelancer CRM Studio · Built with Pica Design System</span>
                        <nav aria-label="Footer">
                            <NavLink to="/dashboard-crm">CRM</NavLink>
                            <NavLink to="/dashboard-projects">Projects</NavLink>
                            <NavLink to="/invoices">Invoices</NavLink>
                        </nav>
                    </footer>
                </div>
            </div>

            {/* Quick Command Palette (⌘K) Dialog */}
            {paletteOpen && (
                <div 
                    className="palette-backdrop fixed inset-0 z-50 flex items-start justify-center pt-24 bg-black/50 p-4"
                    onClick={() => setPaletteOpen(false)}
                >
                    <dialog 
                        open 
                        className="palette max-w-xl w-full m-0" 
                        onClick={(e) => e.stopPropagation()}
                        aria-label="Search and jump to"
                    >
                        <label className="palette-search">
                            <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                            <span className="sr-only">Search</span>
                            <input 
                                autoFocus
                                type="search" 
                                placeholder="Jump to CRM, Invoices, Kanban, Projects, Files…" 
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                            <kbd onClick={() => setPaletteOpen(false)} className="cursor-pointer">esc</kbd>
                        </label>
                        <div className="palette-results max-h-96 overflow-y-auto">
                            <p className="group">Quick Jump Navigation</p>
                            {filteredNav.map((item) => (
                                <button
                                    key={item.path}
                                    type="button"
                                    onClick={() => {
                                        navigate(item.path)
                                        setPaletteOpen(false)
                                    }}
                                    className="w-full text-left flex items-center justify-between p-2 rounded hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                    <span className="flex items-center gap-2">
                                        <svg className="icon" aria-hidden="true"><use href="#i-arrow-right"/></svg>
                                        <strong>{item.title}</strong>
                                    </span>
                                    <span className="hint">{item.path}</span>
                                </button>
                            ))}
                        </div>
                    </dialog>
                </div>
            )}

            {/* Change Password Modal */}
            {changePasswordModalOpen && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 100,
                        display: 'grid',
                        placeItems: 'center',
                        padding: 'var(--s-4)',
                    }}
                    onClick={() => setChangePasswordModalOpen(false)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(28rem, 100%)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleChangePasswordSubmit}>
                            <div className="modal-head">
                                <div>
                                    <h2>Change Password</h2>
                                    <p>Update your authentication password.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    aria-label="Close"
                                    onClick={() => setChangePasswordModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x" /></svg>
                                </button>
                            </div>

                            <div className="modal-body stack gap-4">
                                {cpSuccess && (
                                    <div
                                        style={{
                                            color: '#027a48',
                                            backgroundColor: '#ecfdf3',
                                            border: '1px solid #d1fadf',
                                            padding: '0.75rem',
                                            borderRadius: 'var(--r-md, 8px)',
                                            fontSize: 'var(--t-sm)',
                                        }}
                                    >
                                        <span>{cpSuccess}</span>
                                    </div>
                                )}
                                {cpError && (
                                    <div
                                        style={{
                                            color: '#d92d20',
                                            backgroundColor: '#fef3f2',
                                            border: '1px solid #fee4e2',
                                            padding: '0.75rem',
                                            borderRadius: 'var(--r-md, 8px)',
                                            fontSize: 'var(--t-sm)',
                                        }}
                                    >
                                        <span>{cpError}</span>
                                    </div>
                                )}

                                <div className="field">
                                    <label className="label">Current Password</label>
                                    <input
                                        type="password"
                                        required
                                        className="control"
                                        placeholder="••••••••"
                                        value={cpCurrent}
                                        onChange={(e) => setCpCurrent(e.target.value)}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">New Password</label>
                                    <input
                                        type="password"
                                        required
                                        className="control"
                                        placeholder="Min 6 characters"
                                        value={cpNew}
                                        onChange={(e) => setCpNew(e.target.value)}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">Confirm New Password</label>
                                    <input
                                        type="password"
                                        required
                                        className="control"
                                        placeholder="Re-enter new password"
                                        value={cpConfirm}
                                        onChange={(e) => setCpConfirm(e.target.value)}
                                    />
                                </div>
                            </div>

                            <div className="modal-foot">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => setChangePasswordModalOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn--primary"
                                    disabled={cpLoading}
                                >
                                    {cpLoading ? 'Saving…' : 'Update password'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* User Profile Modal */}
            {profileModalOpen && (
                <div
                    style={{
                        position: 'fixed',
                        inset: 0,
                        backgroundColor: 'var(--scrim)',
                        zIndex: 110,
                        display: 'grid',
                        placeItems: 'center',
                        padding: 'var(--s-4)',
                    }}
                    onClick={() => setProfileModalOpen(false)}
                >
                    <div
                        className="modal"
                        style={{ display: 'block', margin: 0, width: 'min(30rem, 100%)' }}
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleSaveProfile}>
                            <div className="modal-head">
                                <div>
                                    <h2>User Profile</h2>
                                    <p>Manage your account details and studio identity.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setProfileModalOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="modal-body stack gap-4">
                                {profileErr && (
                                    <div style={{ padding: '0.65rem 0.85rem', borderRadius: 'var(--r-sm)', backgroundColor: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: 'var(--t-sm)' }}>
                                        {profileErr}
                                    </div>
                                )}
                                {profileMsg && (
                                    <div style={{ padding: '0.65rem 0.85rem', borderRadius: 'var(--r-sm)', backgroundColor: 'rgba(16,185,129,0.1)', color: '#10b981', fontSize: 'var(--t-sm)' }}>
                                        {profileMsg}
                                    </div>
                                )}

                                <div className="form-grid">
                                    <div className="field">
                                        <label className="label">Full Name *</label>
                                        <input
                                            type="text"
                                            required
                                            className="control"
                                            value={profileData.name}
                                            onChange={(e) => setProfileData({ ...profileData, name: e.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label className="label">Email Address *</label>
                                        <input
                                            type="email"
                                            required
                                            className="control"
                                            value={profileData.email}
                                            onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label className="label">Studio / Company Name</label>
                                        <input
                                            type="text"
                                            className="control"
                                            value={profileData.studio_name}
                                            onChange={(e) => setProfileData({ ...profileData, studio_name: e.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label className="label">Job Title / Role</label>
                                        <input
                                            type="text"
                                            className="control"
                                            value={profileData.job_title}
                                            onChange={(e) => setProfileData({ ...profileData, job_title: e.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label className="label">Phone</label>
                                        <input
                                            type="text"
                                            className="control"
                                            placeholder="+91 ..."
                                            value={profileData.phone}
                                            onChange={(e) => setProfileData({ ...profileData, phone: e.target.value })}
                                        />
                                    </div>
                                    <div className="field">
                                        <label className="label">Location</label>
                                        <input
                                            type="text"
                                            className="control"
                                            placeholder="City, Country"
                                            value={profileData.location}
                                            onChange={(e) => setProfileData({ ...profileData, location: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="modal-foot">
                                <button type="button" className="btn" onClick={() => setProfileModalOpen(false)}>
                                    Cancel
                                </button>
                                <button type="submit" className="btn btn--primary" disabled={profileSaving}>
                                    {profileSaving ? 'Saving…' : 'Save Profile'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            <div className="toasts" id="toasts" role="status" aria-live="polite" />
        </>
    )
}

export default PicaLayout
