import { useState, useEffect } from 'react'
import { Link } from 'react-router'
import useAuth from '@/auth/useAuth'
import PicaSprite from '@/components/pica/PicaSprite'

const SignIn = () => {
    const { signIn } = useAuth()
    const [studio, setStudio] = useState(null)
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [keepSignedIn, setKeepSignedIn] = useState(true)
    const [loading, setLoading] = useState(false)
    const [errorMessage, setErrorMessage] = useState('')

    useEffect(() => {
        fetch('/api/client-portal/branding')
            .then((r) => r.json())
            .then((d) => {
                if (d?.studio) setStudio(d.studio)
            })
            .catch(() => {})
    }, [])

    const brandName = studio?.business_name || 'SR Digital Labs'
    const brandLogo = studio?.brand_logo || ''

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        setErrorMessage('')
        try {
            const result = await signIn({ email, password, remember: keepSignedIn })
            if (result?.status === 'failed') {
                setErrorMessage(result.message || 'Invalid email or password.')
            }
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || err?.message || 'Sign in failed')
        } finally {
            setLoading(false)
        }
    }

    return (
        <>
            <PicaSprite />
            <a className="skip" href="#main">Skip to content</a>
            <main className="auth" id="main">
                <div className="auth-form">
                    <Link to="/sign-in" className="brand">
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
                    </Link>
                    <div className="auth-body">
                        <div>
                            <h1>Welcome back</h1>
                            <p className="lede">Sign in to your {brandName} workspace.</p>
                        </div>

                        {errorMessage && (
                            <div
                                style={{
                                    color: '#d92d20',
                                    backgroundColor: '#fef3f2',
                                    border: '1px solid #fee4e2',
                                    padding: '0.75rem 1rem',
                                    borderRadius: 'var(--r-md, 8px)',
                                    fontSize: 'var(--t-sm, 0.875rem)',
                                }}
                            >
                                <span>{errorMessage}</span>
                            </div>
                        )}

                        <form className="stack gap-4" onSubmit={handleSubmit}>
                            <div className="field">
                                <label className="label" htmlFor="email">Email</label>
                                <input
                                    className="control"
                                    id="email"
                                    type="email"
                                    autoComplete="email"
                                    required
                                    placeholder="name@company.example"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                />
                            </div>
                            <div className="field">
                                <div className="row between">
                                    <label className="label" htmlFor="password">Password</label>
                                    <Link to="/forgot-password" className="t-sm t-2">Forgot password?</Link>
                                </div>
                                <div className="input-group">
                                    <svg className="icon" aria-hidden="true"><use href="#i-lock" /></svg>
                                    <input
                                        className="control"
                                        id="password"
                                        type={showPassword ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        required
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        aria-controls="password"
                                        aria-pressed={showPassword}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        <svg className="icon" aria-hidden="true">
                                            <use href={showPassword ? '#i-eye-off' : '#i-eye'} />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                            <label className="choice">
                                <input
                                    type="checkbox"
                                    className="check"
                                    checked={keepSignedIn}
                                    onChange={(e) => setKeepSignedIn(e.target.checked)}
                                />
                                Keep me signed in for 30 days
                            </label>
                            <button
                                type="submit"
                                className="btn btn--primary btn--block"
                                disabled={loading}
                            >
                                {loading ? 'Signing in…' : 'Sign in'}
                            </button>
                        </form>
                    </div>
                    <p className="auth-foot">
                        © <span>{new Date().getFullYear()}</span> {brandName} · <Link to="/forgot-password">Forgot password?</Link>
                    </p>
                </div>
                <aside className="auth-art" aria-label={`About ${brandName}`} style={{ color: '#111111' }}>
                    <span className="brand brand--doc" style={{ color: '#111111' }}>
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
                    <h2 style={{ color: '#111111' }}>Every metric your team needs, in one quiet workspace.</h2>
                    <div className="auth-tiles" aria-hidden="true">
                        <div className="auth-tile">
                            <small>Revenue this month</small>
                            <b>$128,450</b>
                        </div>
                        <div className="auth-tile">
                            <small>Tasks closed</small>
                            <b>342</b>
                        </div>
                        <div className="auth-tile">
                            <small>Active clients</small>
                            <b>24</b>
                        </div>
                        <div className="auth-tile">
                            <small>Hourly Uptime</small>
                            <b>99.9%</b>
                        </div>
                    </div>
                </aside>
            </main>
        </>
    )
}

export const SignInBase = SignIn
export default SignIn
