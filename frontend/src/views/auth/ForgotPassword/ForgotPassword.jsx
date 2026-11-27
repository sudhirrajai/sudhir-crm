import { useState } from 'react'
import { Link } from 'react-router'
import { apiForgotPassword } from '@/services/AuthService'
import PicaSprite from '@/components/pica/PicaSprite'

const ForgotPassword = () => {
    const [email, setEmail] = useState('admin@crm.local')
    const [loading, setLoading] = useState(false)
    const [successMessage, setSuccessMessage] = useState('')
    const [errorMessage, setErrorMessage] = useState('')

    const handleSubmit = async (e) => {
        e.preventDefault()
        setLoading(true)
        setErrorMessage('')
        setSuccessMessage('')
        try {
            const resp = await apiForgotPassword({ email })
            setSuccessMessage(resp?.message || 'Password reset link sent! You can also proceed directly to reset.')
        } catch (err) {
            setErrorMessage(err?.response?.data?.message || err?.message || 'Failed to send reset link')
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
                            <svg className="icon icon--lg" aria-hidden="true"><use href="#i-key" /></svg>
                        </span>
                        <div>
                            <h1>Reset your password</h1>
                            <p className="lede">Enter your email and we'll send you instructions to set a new password.</p>
                        </div>

                        {successMessage && (
                            <div className="stack gap-3">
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
                                    <span>{successMessage}</span>
                                </div>
                                <Link
                                    to={`/reset-password?email=${encodeURIComponent(email)}`}
                                    className="btn btn--primary btn--block"
                                >
                                    Enter New Password →
                                </Link>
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
                                        placeholder="name@company.example"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                    />
                                </div>
                                <button
                                    type="submit"
                                    className="btn btn--primary btn--block"
                                    disabled={loading}
                                >
                                    {loading ? 'Sending link…' : 'Send reset link'}
                                </button>
                            </form>
                        )}

                        <Link to="/sign-in" className="link">
                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-chevron-left" /></svg>
                            Back to sign in
                        </Link>
                    </div>
                    <p className="auth-foot">
                        © <span>{new Date().getFullYear()}</span> Freelancer CRM Studio · <Link to="/sign-in">Sign in</Link>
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

export const ForgotPasswordBase = ForgotPassword
export default ForgotPassword
