import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import PicaSprite from '@/components/pica/PicaSprite'

const PORTAL_TOKEN_KEY = 'client_portal_token'

const ClientPortalLogin = () => {
    const navigate = useNavigate()
    const [studio, setStudio] = useState(null)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        if (localStorage.getItem(PORTAL_TOKEN_KEY)) {
            navigate('/client-portal', { replace: true })
            return
        }
        fetch('/api/client-portal/branding')
            .then((r) => r.json())
            .then((d) => {
                if (d?.studio) {
                    setStudio(d.studio)
                    if (d.studio.business_name) {
                        document.title = `${d.studio.business_name} · Client Portal`
                    }
                }
            })
            .catch(() => {})
    }, [navigate])

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setLoading(true)
        try {
            const res = await fetch('/api/client-portal/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({ email, password }),
            })
            const data = await res.json()
            if (!res.ok) {
                setError(data?.message || 'Sign in failed')
                return
            }
            localStorage.setItem(PORTAL_TOKEN_KEY, data.token)
            navigate('/client-portal', { replace: true })
        } catch (err) {
            setError('Unable to reach server. Please try again.')
        } finally {
            setLoading(false)
        }
    }

    const brandName = studio?.business_name || 'SR Digital Labs'
    const brandLogo = studio?.brand_logo || ''

    return (
        <>
            <PicaSprite />
            <a className="skip" href="#main">Skip to content</a>
            <main className="auth" id="main">
                <div className="auth-form">
                    <div className="brand">
                        {brandLogo ? (
                            <img
                                src={brandLogo}
                                alt={brandName}
                                style={{ width: '1.75rem', height: '1.75rem', borderRadius: '0.45rem', objectFit: 'contain' }}
                            />
                        ) : (
                            <span className="brand-mark" aria-hidden="true" />
                        )}
                        <span>{brandName}</span>
                    </div>

                    <div className="auth-body">
                        <div>
                            <h1>Client Portal</h1>
                            <p className="lede">Sign in to view your projects, work logs, and invoices.</p>
                        </div>

                        {error && (
                            <div
                                style={{
                                    color: '#d92d20',
                                    backgroundColor: '#fef3f2',
                                    border: '1px solid #fee4e2',
                                    padding: '0.75rem 1rem',
                                    borderRadius: 'var(--r-md, 8px)',
                                    fontSize: 'var(--t-sm, 0.875rem)',
                                    marginBottom: 'var(--s-4)',
                                }}
                            >
                                {error}
                            </div>
                        )}

                        <form className="stack gap-4" onSubmit={handleSubmit}>
                            <div className="field">
                                <label className="label" htmlFor="portalEmail">Email</label>
                                <input
                                    className="control"
                                    id="portalEmail"
                                    type="email"
                                    required
                                    autoComplete="email"
                                    placeholder="you@company.com"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    autoFocus
                                />
                            </div>

                            <div className="field">
                                <label className="label" htmlFor="portalPass">Password</label>
                                <div className="input-group">
                                    <svg className="icon" aria-hidden="true"><use href="#i-lock" /></svg>
                                    <input
                                        className="control"
                                        id="portalPass"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        <svg className="icon" aria-hidden="true">
                                            <use href={showPassword ? '#i-eye-off' : '#i-eye'} />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn btn--primary btn--lg"
                                style={{ width: '100%' }}
                                disabled={loading}
                            >
                                {loading ? 'Signing in…' : 'Sign in to Portal'}
                            </button>
                        </form>
                    </div>

                    <p className="auth-foot">
                        © <span>{new Date().getFullYear()}</span> {brandName} · Client Portal
                    </p>
                </div>

                <aside className="auth-art" aria-label={`About ${brandName}`}>
                    <span className="brand brand--doc">
                        {brandLogo ? (
                            <img
                                src={brandLogo}
                                alt={brandName}
                                style={{ width: '1.75rem', height: '1.75rem', borderRadius: '0.45rem', objectFit: 'contain' }}
                            />
                        ) : (
                            <span className="brand-mark" aria-hidden="true" />
                        )}
                        <span>{brandName}</span>
                    </span>
                    <h2>Your projects, milestones, and invoices in one place.</h2>
                    <div className="auth-tiles" aria-hidden="true">
                        <div className="auth-tile">
                            <small>Live Progress</small>
                            <b>100%</b>
                        </div>
                        <div className="auth-tile">
                            <small>Time Logs</small>
                            <b>Transparent</b>
                        </div>
                        <div className="auth-tile">
                            <small>Invoices</small>
                            <b>Instant PDF</b>
                        </div>
                        <div className="auth-tile">
                            <small>Portal Access</small>
                            <b>24/7</b>
                        </div>
                    </div>
                </aside>
            </main>
        </>
    )
}

export default ClientPortalLogin
