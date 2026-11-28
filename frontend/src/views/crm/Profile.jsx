import { useState, useEffect } from 'react'
import { apiGetProfile, apiUpdateProfile, apiChangePassword } from '@/services/AuthService'
import { PiCheckCircleFill, PiUserCircleBold, PiBuildingsBold, PiLockBold } from 'react-icons/pi'

const Profile = () => {
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [saveMsg, setSaveMsg] = useState('')
    const [saveErr, setSaveErr] = useState('')

    const [form, setForm] = useState({
        name: '',
        email: '',
        studio_name: 'Freelancer Studio',
        job_title: 'Full-Stack Cloud & Software Architecture',
        business_email: '',
        phone: '',
        address: '',
        location: '',
        tax_id: '',
        invoice_footer: '',
    })

    // Password change state
    const [cpCurrent, setCpCurrent] = useState('')
    const [cpNew, setCpNew] = useState('')
    const [cpConfirm, setCpConfirm] = useState('')
    const [cpLoading, setCpLoading] = useState(false)
    const [cpMsg, setCpMsg] = useState('')
    const [cpErr, setCpErr] = useState('')

    useEffect(() => {
        loadProfile()
    }, [])

    const loadProfile = async () => {
        try {
            setLoading(true)
            const res = await apiGetProfile()
            if (res) {
                setForm({
                    name: res.user?.name || '',
                    email: res.user?.email || '',
                    studio_name: res.profile?.studio_name || 'Freelancer Studio',
                    job_title: res.profile?.job_title || 'Full-Stack Cloud & Software Architecture',
                    business_email: res.profile?.business_email || res.user?.email || '',
                    phone: res.profile?.phone || '',
                    address: res.profile?.address || '',
                    location: res.profile?.location || '',
                    tax_id: res.profile?.tax_id || '',
                    invoice_footer: res.profile?.invoice_footer || '',
                })
            }
        } catch (err) {
            console.error('Failed to load profile', err)
        } finally {
            setLoading(false)
        }
    }

    const handleSave = async (e) => {
        e.preventDefault()
        setSaving(true)
        setSaveMsg('')
        setSaveErr('')
        try {
            const res = await apiUpdateProfile(form)
            setSaveMsg(res?.message || 'Profile & business portal details saved!')
            window.dispatchEvent(new CustomEvent('pica:profile-updated', { detail: res }))
            setTimeout(() => setSaveMsg(''), 3500)
        } catch (err) {
            setSaveErr(err?.response?.data?.message || err?.message || 'Failed to save profile')
        } finally {
            setSaving(false)
        }
    }

    const handlePasswordSubmit = async (e) => {
        e.preventDefault()
        setCpMsg('')
        setCpErr('')
        if (cpNew !== cpConfirm) {
            setCpErr('New passwords do not match.')
            return
        }
        if (cpNew.length < 6) {
            setCpErr('New password must be at least 6 characters.')
            return
        }
        try {
            setCpLoading(true)
            const res = await apiChangePassword({
                current_password: cpCurrent,
                new_password: cpNew,
                new_password_confirmation: cpConfirm,
            })
            setCpMsg(res?.message || 'Password updated successfully!')
            setCpCurrent('')
            setCpNew('')
            setCpConfirm('')
        } catch (err) {
            setCpErr(err?.response?.data?.message || err?.message || 'Failed to update password')
        } finally {
            setCpLoading(false)
        }
    }

    if (loading) {
        return (
            <div className="card" style={{ padding: 'var(--s-12)', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                <p className="t-sm t-3">Loading profile &amp; portal details…</p>
            </div>
        )
    }

    return (
        <div>
            <div className="page-head">
                <div>
                    <h1>Profile &amp; Business Portal</h1>
                    <p className="lede">
                        Manage your personal account and the business/studio details displayed on your invoices and shared client links.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn btn--primary"
                        disabled={saving}
                        onClick={handleSave}
                    >
                        {saving ? 'Saving…' : 'Save Profile & Portal'}
                    </button>
                </div>
            </div>

            {saveMsg && (
                <div className="alert mb-6" style={{ borderColor: 'rgba(16, 185, 129, 0.35)', backgroundColor: 'rgba(16, 185, 129, 0.08)' }}>
                    <span className="glyph" style={{ color: '#10B981' }}>
                        <PiCheckCircleFill />
                    </span>
                    <div>
                        <strong style={{ color: '#10B981' }}>{saveMsg}</strong>
                        <p>Your invoices and public shared links now reflect these updated business details.</p>
                    </div>
                </div>
            )}

            {saveErr && (
                <div className="alert mb-6" style={{ borderColor: 'rgba(239, 68, 68, 0.35)', backgroundColor: 'rgba(239, 68, 68, 0.08)' }}>
                    <div>
                        <strong style={{ color: '#EF4444' }}>{saveErr}</strong>
                    </div>
                </div>
            )}

            <form onSubmit={handleSave}>
                <div className="grid">
                    {/* Personal Account */}
                    <section className="card span-6 xl-12">
                        <div className="card-head">
                            <div>
                                <div className="row gap-2">
                                    <PiUserCircleBold style={{ width: '1.25rem', height: '1.25rem', color: 'var(--blue)' }} />
                                    <h2 className="card-title">Personal Account</h2>
                                </div>
                                <p className="card-sub">Your login identity and workspace display name.</p>
                            </div>
                        </div>

                        <div className="stack gap-4 mt-4">
                            <div className="field">
                                <label className="label">Full Name *</label>
                                <input
                                    type="text"
                                    required
                                    className="control"
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    placeholder="e.g. Sudhir Rajai"
                                />
                            </div>
                            <div className="field">
                                <label className="label">Account Email *</label>
                                <input
                                    type="email"
                                    required
                                    className="control"
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    placeholder="you@domain.com"
                                />
                            </div>
                            <div className="field">
                                <label className="label">Phone Number</label>
                                <input
                                    type="text"
                                    className="control"
                                    value={form.phone}
                                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                    placeholder="+91 98765 43210"
                                />
                            </div>
                            <div className="field">
                                <label className="label">City / Location</label>
                                <input
                                    type="text"
                                    className="control"
                                    value={form.location}
                                    onChange={(e) => setForm({ ...form, location: e.target.value })}
                                    placeholder="Ahmedabad, India"
                                />
                            </div>
                        </div>
                    </section>

                    {/* Business & Invoice Portal Details */}
                    <section className="card span-6 xl-12">
                        <div className="card-head">
                            <div>
                                <div className="row gap-2">
                                    <PiBuildingsBold style={{ width: '1.25rem', height: '1.25rem', color: 'var(--yellow)' }} />
                                    <h2 className="card-title">Business &amp; Invoice Portal Details</h2>
                                </div>
                                <p className="card-sub">Displayed on all printed, PDF, and shared client invoices.</p>
                            </div>
                        </div>

                        <div className="stack gap-4 mt-4">
                            <div className="field">
                                <label className="label">Business / Studio Name *</label>
                                <input
                                    type="text"
                                    required
                                    className="control"
                                    value={form.studio_name}
                                    onChange={(e) => setForm({ ...form, studio_name: e.target.value })}
                                    placeholder="e.g. Sudhir Tech Studio"
                                />
                            </div>
                            <div className="field">
                                <label className="label">Tagline / Role / Services</label>
                                <input
                                    type="text"
                                    className="control"
                                    value={form.job_title}
                                    onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                                    placeholder="e.g. Full-Stack Cloud & Software Architecture"
                                />
                            </div>
                            <div className="form-grid">
                                <div className="field">
                                    <label className="label">Billing / Business Email</label>
                                    <input
                                        type="email"
                                        className="control"
                                        value={form.business_email}
                                        onChange={(e) => setForm({ ...form, business_email: e.target.value })}
                                        placeholder="billing@yourstudio.com"
                                    />
                                </div>
                                <div className="field">
                                    <label className="label">GST / Tax / Reg ID</label>
                                    <input
                                        type="text"
                                        className="control"
                                        value={form.tax_id}
                                        onChange={(e) => setForm({ ...form, tax_id: e.target.value })}
                                        placeholder="Optional GSTIN / PAN / EIN"
                                    />
                                </div>
                            </div>
                            <div className="field">
                                <label className="label">Business Address</label>
                                <textarea
                                    className="control"
                                    rows="2"
                                    value={form.address}
                                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                                    placeholder="Street, City, State, Postal Code"
                                />
                            </div>
                            <div className="field">
                                <label className="label">Default Invoice Footer / Payment Instructions</label>
                                <textarea
                                    className="control"
                                    rows="2"
                                    value={form.invoice_footer}
                                    onChange={(e) => setForm({ ...form, invoice_footer: e.target.value })}
                                    placeholder="Bank transfer / UPI / payment terms note displayed at the bottom of invoices"
                                />
                            </div>
                        </div>
                    </section>
                </div>

                <div className="mt-4 row between wrap gap-3">
                    <div className="t-xs t-3">
                        Changes apply immediately to all invoices, PDFs, and shared client links.
                    </div>
                    <button type="submit" className="btn btn--primary" disabled={saving}>
                        {saving ? 'Saving…' : 'Save Profile & Portal'}
                    </button>
                </div>
            </form>

            {/* Security / Change Password Card */}
            <section className="card mt-6">
                <div className="card-head">
                    <div>
                        <div className="row gap-2">
                            <PiLockBold style={{ width: '1.2rem', height: '1.2rem', color: 'var(--pink)' }} />
                            <h2 className="card-title">Security &amp; Password</h2>
                        </div>
                        <p className="card-sub">Update your CRM login password.</p>
                    </div>
                </div>

                <form onSubmit={handlePasswordSubmit} className="mt-4">
                    {cpErr && (
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: 'var(--r-sm)', backgroundColor: 'rgba(239,68,68,0.1)', color: '#ef4444', fontSize: 'var(--t-sm)', marginBottom: '1rem' }}>
                            {cpErr}
                        </div>
                    )}
                    {cpMsg && (
                        <div style={{ padding: '0.65rem 0.85rem', borderRadius: 'var(--r-sm)', backgroundColor: 'rgba(16,185,129,0.1)', color: '#10b981', fontSize: 'var(--t-sm)', marginBottom: '1rem' }}>
                            {cpMsg}
                        </div>
                    )}
                    <div className="form-grid">
                        <div className="field">
                            <label className="label">Current Password</label>
                            <input
                                type="password"
                                required
                                className="control"
                                value={cpCurrent}
                                onChange={(e) => setCpCurrent(e.target.value)}
                                placeholder="••••••••"
                            />
                        </div>
                        <div className="field">
                            <label className="label">New Password</label>
                            <input
                                type="password"
                                required
                                className="control"
                                value={cpNew}
                                onChange={(e) => setCpNew(e.target.value)}
                                placeholder="Min 6 characters"
                            />
                        </div>
                        <div className="field">
                            <label className="label">Confirm New Password</label>
                            <input
                                type="password"
                                required
                                className="control"
                                value={cpConfirm}
                                onChange={(e) => setCpConfirm(e.target.value)}
                                placeholder="Re-enter new password"
                            />
                        </div>
                    </div>
                    <div className="mt-4">
                        <button type="submit" className="btn" disabled={cpLoading}>
                            {cpLoading ? 'Updating…' : 'Update Password'}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    )
}

export default Profile
