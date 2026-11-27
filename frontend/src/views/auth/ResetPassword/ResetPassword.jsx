import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router'
import { apiResetPassword } from '@/services/AuthService'
import PicaSprite from '@/components/pica/PicaSprite'

const ResetPassword = () => {
    const location = useLocation()
    const navigate = useNavigate()
    const params = new URLSearchParams(location.search)

    const [email, setEmail] = useState(params.get('email') || 'admin@crm.local')
    const [password, setPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [successMessage, setSuccessMessage] = useState('')
    const [errorMessage, setErrorMessage] = useState('')

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (password !== confirmPassword) {
            setErrorMessage('Passwords do not match.')
            return
        }
        if (password.length < 6) {
            setErrorMessage('Password must be at least 6 characters.')
            return
        }
        setLoading(true)
        setErrorMessage('')
        try {
            const resp = await apiResetPassword({
                email,
                password,
                password_confirmation: confirmPassword,
            })
            setSuccessMessage(resp?.message || 'Password has been reset successfully!')
            setTimeout(() => {
                navigate('/sign-in')
            }, 1800)
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to reset password')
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
                        <span className="brand-mark" aria-hidden="true" />
                        <span>Pica Studio</span>
                    </Link>
                    <div className="auth-body">
                        <span className="thumb thumb--lg">
                            <svg className="icon icon--lg" aria-hidden="true"><use href="#i-lock" /></svg>
                        </span>
                        <div>
                            <h1>Set new password</h1>
                            <p className="lede">Choose a secure password for your account.</p>
                        </div>

                        {successMessage && (
                            <div
                                style={{
                                    color: '#027a48',
                                    backgroundColor: '#ecfdf3',
                                    border: '1px solid #d1fadf',
                                    padding: '0.75rem 1rem',
                                    borderRadius: 'var(--r-md, 8px)',
                                    fontSize: 'var(--t-sm)',
                                }}
                            >
                                <span>{successMessage} Redirecting to sign in…</span>
                            </div>
                        )}

                        {errorMessage && (
                            <div
                                style={{
                                    color: '#d92d20',
                                    backgroundColor: '#fef3f2',
                                    border: '1px solid #fee4e2',
                                    padding: '0.75rem 1rem',
                                    borderRadius: 'var(--r-md, 8px)',
                                    fontSize: 'var(--t-sm)',
                                }}
                            >
                                <span>{errorMessage}</span>
                            </div>
                        )}

                        {!successMessage && (
                            <form className="stack gap-4" onSubmit={handleSubmit}>
                                <div className="field">
                                    <label className="label" htmlFor="resetEmail">Email</label>
                                    <input
                                        className="control"
                                        id="resetEmail"
                                        type="email"
                                        autoComplete="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label" htmlFor="newPassword">New Password</label>
                                    <input
                                        className="control"
                                        id="newPassword"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        placeholder="Min 6 characters"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                    />
                                </div>
                                <div className="field">
                                    <label className="label" htmlFor="confirmPassword">Confirm New Password</label>
                                    <input
                                        className="control"
                                        id="confirmPassword"
                                        type="password"
                                        autoComplete="new-password"
                                        required
                                        placeholder="Re-enter password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="btn btn--primary btn--block"
                                    disabled={loading}
                                >
                                    {loading ? 'Updating…' : 'Reset password'}
                                </button>
                            </form>
                        )}

                        <Link to="/sign-in" className="link">
                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-chevron-left" /></svg>
                            Back to sign in
                        </Link>
                    </div>
                    <p className="auth-foot">
                        © <span>{new Date().getFullYear()}</span> Freelancer CRM Studio
                    </p>
                </div>
                <aside className="auth-art" aria-label="About Pica">
                    <span className="brand brand--doc">
                        <span className="brand-mark" aria-hidden="true" />
                        <span>Pica Studio</span>
                    </span>
                    <h2>Every metric your team needs, in one quiet workspace.</h2>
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

export const ResetPasswordBase = ResetPassword
export default ResetPassword
