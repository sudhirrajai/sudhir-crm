import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'

const PORTAL_TOKEN_KEY = 'client_portal_token'

const ClientPortalLogin = () => {
    const navigate = useNavigate()
    const [studio, setStudio] = useState(null)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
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
                if (d?.studio) setStudio(d.studio)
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
    const tagline = studio?.tagline || 'Client Portal'

    return (
        <div
            style={{
                minHeight: '100vh',
                display: 'grid',
                placeItems: 'center',
                padding: 'var(--s-6)',
                background: 'var(--bg)',
            }}
        >
            <div className="card" style={{ width: 'min(26rem, 100%)', padding: 'var(--s-6)' }}>
                <div className="row gap-3 mb-5">
                    {studio?.brand_logo ? (
                        <img
                            src={studio.brand_logo}
                            alt={brandName}
                            style={{ width: '2.5rem', height: '2.5rem', borderRadius: '0.5rem', objectFit: 'contain' }}
                        />
                    ) : (
                        <span className="project-logo is-yellow">{brandName.substring(0, 2).toUpperCase()}</span>
                    )}
                    <div>
                        <strong className="d-block" style={{ fontSize: '1.1rem' }}>{brandName}</strong>
                        <span className="t-xs t-3">{tagline}</span>
                    </div>
                </div>

                <h1 style={{ fontSize: '1.35rem', marginBottom: '0.35rem' }}>Client Portal Sign In</h1>
                <p className="t-sm t-3 mb-5">
                    View your active projects, progress, work logs, and invoices.
                </p>

                {error && (
                    <div className="alert mb-4" style={{ borderColor: 'var(--danger)' }}>
                        <span className="glyph">
                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-alert" /></svg>
                        </span>
                        <div>
                            <p>{error}</p>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="stack gap-4">
                    <div className="field">
                        <label className="label">Email Address</label>
                        <input
                            type="email"
                            required
                            className="control"
                            placeholder="you@company.com"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            autoFocus
                        />
                    </div>
                    <div className="field">
                        <label className="label">Password</label>
                        <input
                            type="password"
                            required
                            className="control"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                        />
                    </div>
                    <button type="submit" className="btn btn--primary" style={{ width: '100%' }} disabled={loading}>
                        {loading ? 'Signing in…' : 'Sign In to Portal'}
                    </button>
                </form>
            </div>
        </div>
    )
}

export default ClientPortalLogin
