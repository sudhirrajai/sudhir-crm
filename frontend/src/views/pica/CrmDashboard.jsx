import { useState, useEffect } from 'react'
import { NavLink } from 'react-router'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetDashboard,
    apiGetDeals,
    apiGetClients,
    apiCreateDeal,
} from '@/services/CrmService'

const STAGE_LABELS = {
    lead: 'Lead',
    qualified: 'Qualified',
    proposal: 'Proposal',
    negotiation: 'Negotiation',
    won: 'Won',
    lost: 'Lost',
}

const CrmDashboard = () => {
    const [stats, setStats] = useState(null)
    const [deals, setDeals] = useState([])
    const [clients, setClients] = useState([])
    const [loading, setLoading] = useState(true)

    // New Deal Modal State
    const [dealDialogOpen, setDealDialogOpen] = useState(false)
    const [submittingDeal, setSubmittingDeal] = useState(false)
    const [dealForm, setDealForm] = useState({
        title: '',
        client_id: '',
        value: '',
        currency_code: 'USD',
        stage: 'lead',
        probability: 50,
        expected_close_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    })

    const loadData = async () => {
        try {
            setLoading(true)
            const [dashResp, dealsResp, clientsResp] = await Promise.all([
                apiGetDashboard(),
                apiGetDeals(),
                apiGetClients(),
            ])
            if (dashResp) setStats(dashResp)
            setDeals(Array.isArray(dealsResp) ? dealsResp : (dealsResp?.deals || []))
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        loadData()
    }, [])

    const handleCreateDealSubmit = async (e) => {
        e.preventDefault()
        try {
            setSubmittingDeal(true)
            await apiCreateDeal(dealForm)
            setDealDialogOpen(false)
            setDealForm({
                title: '',
                client_id: clients[0]?.id || '',
                value: '',
                currency_code: 'USD',
                stage: 'lead',
                probability: 50,
                expected_close_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            })
            loadData()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to create deal')
        } finally {
            setSubmittingDeal(false)
        }
    }

    // Calculations for Pipeline funnel
    const activeDeals = deals.filter(d => d.stage !== 'lost')
    const wonDeals = deals.filter(d => d.stage === 'won')
    const wonCount = wonDeals.length
    const totalPipelineVal = deals.reduce((acc, d) => acc + Number(d.value || 0), 0)
    const winRate = deals.length > 0 ? Math.round((wonCount / deals.length) * 100) : 0
    const leadsCount = deals.filter(d => d.stage === 'lead').length

    const funnelStages = [
        { key: 'lead', label: 'Lead', count: deals.filter(d => d.stage === 'lead').length, val: deals.filter(d => d.stage === 'lead').reduce((a, b) => a + Number(b.value || 0), 0), v: '100%' },
        { key: 'qualified', label: 'Qualified', count: deals.filter(d => d.stage === 'qualified').length, val: deals.filter(d => d.stage === 'qualified').reduce((a, b) => a + Number(b.value || 0), 0), v: '75%' },
        { key: 'proposal', label: 'Proposal', count: deals.filter(d => d.stage === 'proposal').length, val: deals.filter(d => d.stage === 'proposal').reduce((a, b) => a + Number(b.value || 0), 0), v: '55%' },
        { key: 'negotiation', label: 'Negotiation', count: deals.filter(d => d.stage === 'negotiation').length, val: deals.filter(d => d.stage === 'negotiation').reduce((a, b) => a + Number(b.value || 0), 0), v: '35%' },
        { key: 'won', label: 'Won', count: wonCount, val: wonDeals.reduce((a, b) => a + Number(b.value || 0), 0), v: '20%', isLast: true },
    ]

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>CRM</h1>
                    <p className="lede">Pipeline, deals and client performance for your studio, Q4 2026.</p>
                </div>
                <div className="page-actions">
                    <NavLink to="/pipelines" className="btn">
                        <svg className="icon" aria-hidden="true"><use href="#i-kanban"/></svg>
                        Board
                    </NavLink>
                    <button 
                        type="button" 
                        className="btn btn--primary" 
                        onClick={() => {
                            if (clients.length > 0 && !dealForm.client_id) {
                                setDealForm(prev => ({ ...prev, client_id: clients[0].id }))
                            }
                            setDealDialogOpen(true)
                        }}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        New deal
                    </button>
                </div>
            </div>

            {/* Pica KPI Grid */}
            <div className="grid">
                <section className="card card--accent kpi-card span-3 xl-6" aria-label="Pipeline value">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Pipeline value</span>
                            <span className="kpi-value">${totalPipelineVal.toLocaleString()}</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-layers"/></svg>
                        </span>
                    </div>
                    <span className="spark" style={{ height: '24px' }}></span>
                    <div className="kpi-foot">
                        <span className="delta is-up">
                            <svg className="icon" aria-hidden="true"><use href="#i-arrow-up"/></svg>
                            {activeDeals.length}
                        </span>
                        <span className="kpi-note">active deals tracked</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Deals won">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Deals won</span>
                            <span className="kpi-value">{wonCount}</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-award"/></svg>
                        </span>
                    </div>
                    <span className="spark" style={{ height: '24px' }}></span>
                    <div className="kpi-foot">
                        <span className="delta is-up">
                            <svg className="icon" aria-hidden="true"><use href="#i-arrow-up"/></svg>
                            ${wonDeals.reduce((a, b) => a + Number(b.value || 0), 0).toLocaleString()}
                        </span>
                        <span className="kpi-note">total won revenue</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="Win rate">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">Win rate</span>
                            <span className="kpi-value">{winRate}%</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-target"/></svg>
                        </span>
                    </div>
                    <span className="spark" style={{ height: '24px' }}></span>
                    <div className="kpi-foot">
                        <span className="delta is-up">
                            <svg className="icon" aria-hidden="true"><use href="#i-arrow-up"/></svg>
                            {deals.length}
                        </span>
                        <span className="kpi-note">lifetime inquiries</span>
                    </div>
                </section>

                <section className="card kpi-card span-3 xl-6" aria-label="New leads">
                    <div className="row between top">
                        <div className="kpi">
                            <span className="kpi-label">New leads</span>
                            <span className="kpi-value">{leadsCount}</span>
                        </div>
                        <span className="kpi-icon">
                            <svg className="icon" aria-hidden="true"><use href="#i-user-plus"/></svg>
                        </span>
                    </div>
                    <span className="spark" style={{ height: '24px' }}></span>
                    <div className="kpi-foot">
                        <span className="status is-good">Active Pipeline</span>
                        <span className="kpi-note">{clients.length} clients</span>
                    </div>
                </section>
            </div>

            {/* Middle Section: Revenue Won & Pipeline Funnel */}
            <div className="grid">
                <section className="card span-8 xl-12" aria-labelledby="wonTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="wonTitle">Revenue won &amp; Targets</h2>
                            <p className="card-sub">Closed-won revenue across client currencies converted to base INR</p>
                        </div>
                        <ul className="legend">
                            <li><span className="mark c-ink" />Won (₹)</li>
                            <li><span className="mark c-blue" />Target (₹)</li>
                        </ul>
                    </div>

                    <div style={{ minHeight: '14rem' }}>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(8rem, 1fr))', gap: 'var(--s-3)' }} className="mb-4">
                            <div className="inset">
                                <span className="t-xs t-3 d-block">Base Currency</span>
                                <strong className="t-md num">{stats?.base_currency?.code || 'INR (₹)'}</strong>
                            </div>
                            <div className="inset">
                                <span className="t-xs t-3 d-block">Total Invoiced</span>
                                <strong className="t-md num">₹{Number(stats?.total_invoiced || 0).toLocaleString()}</strong>
                            </div>
                            <div className="inset">
                                <span className="t-xs t-3 d-block">Total Received</span>
                                <strong className="t-md num" style={{ color: 'var(--chart-ink)' }}>₹{Number(stats?.total_paid || 0).toLocaleString()}</strong>
                            </div>
                            <div className="inset">
                                <span className="t-xs t-3 d-block">Pending Balance</span>
                                <strong className="t-md num" style={{ color: 'var(--pink)' }}>₹{Number(stats?.total_pending || 0).toLocaleString()}</strong>
                            </div>
                        </div>

                        {/* Progress Meter Bar */}
                        <div className="mt-6">
                            <div className="row between t-sm mb-2">
                                <span>Quarterly Target Milestone</span>
                                <strong className="num">78% achieved</strong>
                            </div>
                            <div className="bar bar--sm" style={{ '--v': '78%', '--c': 'var(--chart-ink)' }}>
                                <span></span>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="card span-4 xl-12" aria-labelledby="stageTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="stageTitle">Pipeline by stage</h2>
                            <p className="card-sub">Open value and deal count</p>
                        </div>
                        <NavLink to="/pipelines" className="link">
                            Board <svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg>
                        </NavLink>
                    </div>
                    <ol className="funnel" role="list">
                        {funnelStages.map((stage) => (
                            <li 
                                key={stage.key} 
                                style={{ '--v': stage.v }}
                                className={stage.isLast ? 'is-last' : ''}
                            >
                                <span>{stage.label} · {stage.count} deals</span>
                                <b className="num">${stage.val.toLocaleString()}</b>
                            </li>
                        ))}
                    </ol>
                </section>
            </div>

            {/* Bottom Section: Top Deals & Quick Actions */}
            <div className="grid">
                <section className="card span-8 xl-12" aria-labelledby="dealsTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="dealsTitle">Top Open Deals</h2>
                            <p className="card-sub">Sorted by deal value and probability</p>
                        </div>
                        <NavLink to="/pipelines" className="link">
                            All deals <svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg>
                        </NavLink>
                    </div>

                    <div className="table-scroll">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th scope="col">Company / Client</th>
                                    <th scope="col">Deal Title</th>
                                    <th scope="col">Stage</th>
                                    <th scope="col">Close Date</th>
                                    <th scope="col">Probability</th>
                                    <th scope="col" className="num">Value</th>
                                </tr>
                            </thead>
                            <tbody>
                                {deals.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="text-center py-8 text-2">
                                            No active deals. Click "+ New deal" above to add your first deal.
                                        </td>
                                    </tr>
                                ) : (
                                    deals.slice(0, 6).map((deal) => (
                                        <tr key={deal.id}>
                                            <td>
                                                <span className="who">
                                                    <span className="thumb">
                                                        {(deal.client?.company_name || deal.client?.name || 'CL').substring(0, 2).toUpperCase()}
                                                    </span>
                                                    <span>
                                                        {deal.client?.company_name || deal.client?.name || 'General Client'}
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="fw-6">{deal.title}</td>
                                            <td>
                                                <span className={`badge ${deal.stage === 'won' ? 'badge--yellow' : ''}`}>
                                                    {STAGE_LABELS[deal.stage] || deal.stage}
                                                </span>
                                            </td>
                                            <td className="mono">
                                                {deal.expected_close_date ? new Date(deal.expected_close_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                                            </td>
                                            <td>
                                                <div className="row">
                                                    <div className="bar bar--sm grow" style={{ '--v': `${deal.probability || 50}%` }}>
                                                        <span></span>
                                                    </div>
                                                    <span className="num t-xs">{deal.probability || 50}%</span>
                                                </div>
                                            </td>
                                            <td className="num">
                                                {deal.currency_code} {Number(deal.value || 0).toLocaleString()}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="card span-4 xl-12" aria-labelledby="quickAccessTitle">
                    <div className="card-head">
                        <div>
                            <h2 className="card-title" id="quickAccessTitle">Studio Workspace</h2>
                            <p className="card-sub">Quick shortcuts to your tools</p>
                        </div>
                    </div>

                    <ul className="list" role="list">
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-invoice"/></svg></span>
                            <div className="grow">
                                <NavLink to="/invoices" className="title">Invoice Generator</NavLink>
                                <span className="meta">Hourly rates &amp; hosting plans</span>
                            </div>
                            <NavLink to="/invoices" className="icon-btn icon-btn--sm"><svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg></NavLink>
                        </li>
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-file"/></svg></span>
                            <div className="grow">
                                <NavLink to="/documents" className="title">Word Document Creator</NavLink>
                                <span className="meta">BRD, Proposals &amp; SOW agreements</span>
                            </div>
                            <NavLink to="/documents" className="icon-btn icon-btn--sm"><svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg></NavLink>
                        </li>
                        <li>
                            <span className="thumb"><svg className="icon" aria-hidden="true"><use href="#i-server"/></svg></span>
                            <div className="grow">
                                <NavLink to="/hosting" className="title">VPS &amp; Server Margins</NavLink>
                                <span className="meta">Track Hetzner/DO monthly profit</span>
                            </div>
                            <NavLink to="/hosting" className="icon-btn icon-btn--sm"><svg className="icon icon--sm" aria-hidden="true"><use href="#i-arrow-right"/></svg></NavLink>
                        </li>
                    </ul>
                </section>
            </div>

            {/* Pica Native Deal Modal Dialog */}
            {dealDialogOpen && (
                <div 
                    className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
                    onClick={() => setDealDialogOpen(false)}
                >
                    <dialog 
                        open 
                        className="modal max-w-lg w-full m-0 bg-surface border border-surface-3 rounded-2xl shadow-xl overflow-hidden" 
                        onClick={(e) => e.stopPropagation()}
                    >
                        <form onSubmit={handleCreateDealSubmit}>
                            <div className="modal-head p-6 border-b border-surface-3 flex justify-between items-start">
                                <div>
                                    <h2 className="t-h2 font-display">Add New Pipeline Deal</h2>
                                    <p className="t-sm text-3 mt-1">Track high-value client engagements across any currency.</p>
                                </div>
                                <button 
                                    type="button" 
                                    className="icon-btn icon-btn--sm" 
                                    onClick={() => setDealDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                </button>
                            </div>

                            <div className="p-6 space-y-4">
                                <div className="field">
                                    <label className="label t-xs font-bold block mb-1">Deal Title *</label>
                                    <input 
                                        className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                        required 
                                        placeholder="e.g. Roddy Tech - Full Stack Replatform" 
                                        value={dealForm.title}
                                        onChange={(e) => setDealForm({ ...dealForm, title: e.target.value })}
                                    />
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Client *</label>
                                        <PicaSelect
                                            value={dealForm.client_id}
                                            onChange={(e) => setDealForm({ ...dealForm, client_id: e.target.value })}
                                            options={[
                                                { value: '', label: '-- Choose Client --' },
                                                ...clients.map(c => ({
                                                    value: c.id,
                                                    label: `${c.company_name || c.name} (${c.currency_code || 'USD'})`,
                                                })),
                                            ]}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Stage</label>
                                        <PicaSelect
                                            value={dealForm.stage}
                                            onChange={(e) => setDealForm({ ...dealForm, stage: e.target.value })}
                                            options={[
                                                { value: 'lead', label: 'Lead' },
                                                { value: 'qualified', label: 'Qualified' },
                                                { value: 'proposal', label: 'Proposal Sent' },
                                                { value: 'negotiation', label: 'Negotiation' },
                                                { value: 'won', label: 'Won / Signed' },
                                                { value: 'lost', label: 'Lost' },
                                            ]}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Deal Value *</label>
                                        <input 
                                            type="number"
                                            step="any"
                                            className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                            required 
                                            placeholder="5000" 
                                            value={dealForm.value}
                                            onChange={(e) => setDealForm({ ...dealForm, value: e.target.value })}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Currency</label>
                                        <PicaSelect
                                            value={dealForm.currency_code}
                                            onChange={(e) => setDealForm({ ...dealForm, currency_code: e.target.value })}
                                            options={[
                                                { value: 'USD', label: 'USD ($)' },
                                                { value: 'EUR', label: 'EUR (€)' },
                                                { value: 'GBP', label: 'GBP (£)' },
                                                { value: 'INR', label: 'INR (₹)' },
                                                { value: 'AED', label: 'AED (AED)' },
                                                { value: 'CAD', label: 'CAD (C$)' },
                                            ]}
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Win Probability (%)</label>
                                        <input 
                                            type="number"
                                            min="0"
                                            max="100"
                                            className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                            value={dealForm.probability}
                                            onChange={(e) => setDealForm({ ...dealForm, probability: e.target.value })}
                                        />
                                    </div>

                                    <div className="field">
                                        <label className="label t-xs font-bold block mb-1">Expected Close Date</label>
                                        <input 
                                            type="date"
                                            className="control w-full p-2.5 rounded-lg border border-surface-3 bg-surface-2 text-text" 
                                            value={dealForm.expected_close_date}
                                            onChange={(e) => setDealForm({ ...dealForm, expected_close_date: e.target.value })}
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="form-actions p-6 border-t border-surface-3 flex justify-end gap-3 bg-surface-2">
                                <button 
                                    type="button" 
                                    className="btn" 
                                    onClick={() => setDealDialogOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button 
                                    type="submit" 
                                    className="btn btn--primary"
                                    disabled={submittingDeal}
                                >
                                    {submittingDeal ? 'Creating…' : 'Create Deal'}
                                </button>
                            </div>
                        </form>
                    </dialog>
                </div>
            )}
        </div>
    )
}

export default CrmDashboard
