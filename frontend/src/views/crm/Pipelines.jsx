import { useState, useEffect, useMemo } from 'react'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    apiGetDeals,
    apiGetClients,
    apiGetCurrencies,
    apiCreateDeal,
    apiUpdateDeal,
    apiDeleteDeal,
} from '@/services/CrmService'

const STAGES = [
    { key: 'lead', title: 'Lead', markClass: 'c-yellow', badgeClass: 'badge--yellow' },
    { key: 'qualified', title: 'Qualified', markClass: 'c-blue', badgeClass: 'badge--blue' },
    { key: 'proposal_sent', title: 'Proposal Sent', markClass: 'c-pink', badgeClass: 'badge--pink' },
    { key: 'negotiation', title: 'Negotiation', markClass: 'c-ink', badgeClass: 'badge--ink' },
    { key: 'won', title: 'Won / Signed', markClass: 'c-yellow', badgeClass: 'badge--yellow' },
    { key: 'lost', title: 'Lost', markClass: 'c-soft', badgeClass: '' },
]

const Pipelines = () => {
    const [deals, setDeals] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)

    // Filters
    const [searchTerm, setSearchTerm] = useState('')
    const [selectedCurrency, setSelectedCurrency] = useState('ALL')

    // Modal state for Add/Edit
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingDeal, setEditingDeal] = useState(null)
    const [submitting, setSubmitting] = useState(false)
    const [formData, setFormData] = useState({
        title: '',
        client_id: '',
        value: '',
        currency_code: 'USD',
        stage: 'lead',
        probability: 50,
        expected_close_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        notes: '',
    })

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [dealsResp, clientsResp, currResp] = await Promise.all([
                apiGetDeals(),
                apiGetClients(),
                apiGetCurrencies(),
            ])
            setDeals(Array.isArray(dealsResp) ? dealsResp : (dealsResp?.deals || dealsResp?.data || []))
            setClients(Array.isArray(clientsResp) ? clientsResp : (clientsResp?.clients || clientsResp?.data || []))
            setCurrencies(Array.isArray(currResp) ? currResp : (currResp?.currencies || []))
        } catch (err) {
            console.error('Failed to load deals', err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleClientChange = (clientId) => {
        const client = clients.find((c) => String(c.id) === String(clientId))
        setFormData((prev) => ({
            ...prev,
            client_id: clientId,
            currency_code: client?.currency_code || prev.currency_code,
        }))
    }

    const handleOpenAddCard = (stageKey = 'lead') => {
        setEditingDeal(null)
        const defaultClient = clients[0]
        setFormData({
            title: '',
            client_id: defaultClient?.id || '',
            value: '',
            currency_code: defaultClient?.currency_code || 'USD',
            stage: stageKey,
            probability: stageKey === 'won' ? 100 : stageKey === 'proposal_sent' ? 60 : 30,
            expected_close_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            notes: '',
        })
        setDialogOpen(true)
    }

    const handleEdit = (deal) => {
        setEditingDeal(deal)
        setFormData({
            title: deal.title,
            client_id: deal.client_id || '',
            value: deal.value,
            currency_code: deal.currency_code || 'USD',
            stage: deal.stage || 'lead',
            probability: deal.probability || 50,
            expected_close_date: deal.expected_close_date ? deal.expected_close_date.split('T')[0] : '',
            notes: deal.notes || '',
        })
        setDialogOpen(true)
    }

    const handleSaveDeal = async (e) => {
        e.preventDefault()
        try {
            setSubmitting(true)
            if (editingDeal) {
                await apiUpdateDeal(editingDeal.id, formData)
            } else {
                await apiCreateDeal(formData)
            }
            setDialogOpen(false)
            fetchAll()
        } catch (err) {
            alert(err.response?.data?.message || err.message || 'Failed to save deal')
        } finally {
            setSubmitting(false)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this deal opportunity?')) return
        try {
            await apiDeleteDeal(id)
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    // Drag and drop handlers
    const handleDragStart = (e, dealId) => {
        e.dataTransfer.setData('text/plain', String(dealId))
    }

    const handleDragOver = (e) => {
        e.preventDefault()
        e.currentTarget.classList.add('is-over')
    }

    const handleDragLeave = (e) => {
        e.currentTarget.classList.remove('is-over')
    }

    const handleDrop = async (e, targetStage) => {
        e.preventDefault()
        e.currentTarget.classList.remove('is-over')
        const dealId = e.dataTransfer.getData('text/plain')
        if (!dealId) return

        const deal = deals.find((d) => String(d.id) === String(dealId))
        if (!deal || deal.stage === targetStage) return

        let newProb = deal.probability
        if (targetStage === 'won') newProb = 100
        else if (targetStage === 'lost') newProb = 0
        else if (targetStage === 'negotiation') newProb = 80
        else if (targetStage === 'proposal_sent') newProb = 60
        else if (targetStage === 'qualified') newProb = 40
        else if (targetStage === 'lead') newProb = 20

        setDeals((prev) =>
            prev.map((d) => (String(d.id) === String(dealId) ? { ...d, stage: targetStage, probability: newProb } : d))
        )

        try {
            await apiUpdateDeal(dealId, { stage: targetStage, probability: newProb })
        } catch (err) {
            console.error('Failed to update stage', err)
            fetchAll()
        }
    }

    const filteredDeals = useMemo(() => {
        return (Array.isArray(deals) ? deals : []).filter((d) => {
            const matchesSearch =
                !searchTerm ||
                d.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (d.client?.company_name && d.client.company_name.toLowerCase().includes(searchTerm.toLowerCase()))
            const matchesCurrency = selectedCurrency === 'ALL' || d.currency_code === selectedCurrency
            return matchesSearch && matchesCurrency
        })
    }, [deals, searchTerm, selectedCurrency])

    const totalActiveVal = useMemo(() => {
        return filteredDeals
            .filter((d) => d.stage !== 'lost')
            .reduce((sum, d) => sum + Number(d.value || 0), 0)
    }, [filteredDeals])

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Kanban</h1>
                    <p className="lede">
                        Drag and drop deals across stages, track probability milestones, and close contracts.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn btn--primary"
                        onClick={() => handleOpenAddCard('lead')}
                    >
                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                        Add card
                    </button>
                </div>
            </div>

            {/* Pica Toolbar */}
            <div className="toolbar">
                <label className="search">
                    <svg className="icon" aria-hidden="true"><use href="#i-search"/></svg>
                    <span className="sr-only">Search deals</span>
                    <input
                        type="search"
                        placeholder="Search deals…"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </label>

                <div className="chips" role="group" aria-label="Filter by currency">
                    <button
                        type="button"
                        className="chip"
                        aria-pressed={selectedCurrency === 'ALL'}
                        onClick={() => setSelectedCurrency('ALL')}
                    >
                        All Currencies
                    </button>
                    {(Array.isArray(currencies) ? currencies : []).map((curr) => (
                        <button
                            key={curr.code}
                            type="button"
                            className="chip"
                            aria-pressed={selectedCurrency === curr.code}
                            onClick={() => setSelectedCurrency(curr.code)}
                        >
                            {curr.code}
                        </button>
                    ))}
                </div>

                <span className="toolbar-end t-sm t-3">
                    <span className="num">{filteredDeals.length}</span> deals · Total <strong className="num">${totalActiveVal.toLocaleString()}</strong>
                </span>
            </div>

            {/* Pica Kanban Board */}
            {loading && deals.length === 0 ? (
                <div className="card" style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                    <div className="spinner" style={{ margin: '0 auto var(--s-3)' }}></div>
                    <p className="t-sm t-3">Loading deal pipeline…</p>
                </div>
            ) : (
                <div className="board" id="board">
                    {STAGES.map((stage) => {
                        const laneDeals = filteredDeals.filter((d) => d.stage === stage.key)
                        const laneValue = laneDeals.reduce((sum, d) => sum + Number(d.value || 0), 0)

                        return (
                            <section
                                className="lane"
                                data-lane={stage.key}
                                key={stage.key}
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={(e) => handleDrop(e, stage.key)}
                            >
                                <h2 className="lane-head">
                                    <span className={`mark ${stage.markClass}`}></span>
                                    {stage.title}
                                    <span className="nav-count">{laneDeals.length}</span>
                                    <button
                                        type="button"
                                        className="icon-btn icon-btn--sm"
                                        style={{ marginLeft: 'auto' }}
                                        title={`Add card to ${stage.title}`}
                                        onClick={() => handleOpenAddCard(stage.key)}
                                    >
                                        <svg className="icon" aria-hidden="true"><use href="#i-plus"/></svg>
                                    </button>
                                </h2>

                                {laneDeals.length === 0 ? (
                                    <div
                                        style={{
                                            border: '2px dashed var(--surface-3)',
                                            borderRadius: 'var(--r-md)',
                                            padding: 'var(--s-6) var(--s-2)',
                                            textAlign: 'center',
                                            color: 'var(--text-3)',
                                            fontSize: 'var(--t-xs)',
                                        }}
                                    >
                                        No deals in {stage.title}
                                    </div>
                                ) : (
                                    laneDeals.map((deal) => {
                                        const initials = (deal.client?.company_name || deal.client?.name || deal.title)
                                            .substring(0, 2)
                                            .toUpperCase()

                                        return (
                                            <article
                                                className="ticket"
                                                key={deal.id}
                                                draggable
                                                onDragStart={(e) => handleDragStart(e, deal.id)}
                                            >
                                                <div className="tag-list">
                                                    <span className={`badge ${stage.badgeClass}`}>
                                                        {deal.currency_code} {Number(deal.value || 0).toLocaleString()}
                                                    </span>
                                                    {deal.client && (
                                                        <span className="badge">
                                                            {deal.client.company_name || deal.client.name}
                                                        </span>
                                                    )}
                                                </div>

                                                <strong>{deal.title}</strong>

                                                <div>
                                                    <div className="row between t-xs mb-1">
                                                        <span className="t-3">Win probability</span>
                                                        <span className="num">{deal.probability || 50}%</span>
                                                    </div>
                                                    <span
                                                        className="bar bar--sm"
                                                        style={{ '--v': `${deal.probability || 50}%`, '--c': 'var(--chart-ink)' }}
                                                    >
                                                        <span></span>
                                                    </span>
                                                </div>

                                                <div className="ticket-foot">
                                                    <span>
                                                        {deal.expected_close_date
                                                            ? `Due ${new Date(deal.expected_close_date).toLocaleDateString('en-GB', {
                                                                  day: '2-digit',
                                                                  month: 'short',
                                                              })}`
                                                            : `${deal.probability}% prob`}
                                                    </span>
                                                    <div className="row gap-1">
                                                        <button
                                                            type="button"
                                                            className="icon-btn icon-btn--sm"
                                                            title="Edit Deal"
                                                            onClick={() => handleEdit(deal)}
                                                        >
                                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-edit"/></svg>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className="icon-btn icon-btn--sm"
                                                            title="Delete Deal"
                                                            onClick={() => handleDelete(deal.id)}
                                                        >
                                                            <svg className="icon icon--sm" aria-hidden="true"><use href="#i-trash"/></svg>
                                                        </button>
                                                        <span className="avatar avatar--sm avatar--ink">
                                                            {initials}
                                                        </span>
                                                    </div>
                                                </div>
                                            </article>
                                        )
                                    })
                                )}
                            </section>
                        )
                    })}
                </div>
            )}

            {/* Pica Native Deal Modal */}
            {dialogOpen && (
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
                >
                    <div className="modal modal--wide" style={{ display: 'block', margin: 0, maxHeight: '90vh', overflowY: 'auto' }}>
                        <form onSubmit={handleSaveDeal}>
                            <div className="modal-head">
                                <div>
                                    <h2>{editingDeal ? 'Edit Deal Opportunity' : 'Add New Card'}</h2>
                                    <p>Assign client, deal value, stage, and close date.</p>
                                </div>
                                <button
                                    type="button"
                                    className="icon-btn icon-btn--sm"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    <svg className="icon" aria-hidden="true"><use href="#i-x"/></svg>
                                    <span className="sr-only">Close</span>
                                </button>
                            </div>

                            <div className="form-grid">
                                <div className="field full">
                                    <label className="label">Deal Title *</label>
                                    <input
                                        className="control"
                                        required
                                        value={formData.title}
                                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                        placeholder="e.g. Next.js SaaS MVP or E-Commerce Migration"
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Client *</label>
                                    <PicaSelect
                                        value={formData.client_id}
                                        onChange={(e) => handleClientChange(e.target.value)}
                                        options={[
                                            { value: '', label: '-- Select Client --' },
                                            ...(Array.isArray(clients) ? clients : []).map((c) => ({
                                                value: c.id,
                                                label: `${c.company_name || c.name} (${c.currency_code})`,
                                            })),
                                        ]}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Deal Value *</label>
                                    <div className="input-group">
                                        <span className="affix">{formData.currency_code}</span>
                                        <input
                                            className="control"
                                            type="number"
                                            step="any"
                                            required
                                            value={formData.value}
                                            onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                                            placeholder="1500"
                                        />
                                    </div>
                                </div>

                                <div className="field">
                                    <label className="label">Stage</label>
                                    <PicaSelect
                                        value={formData.stage}
                                        onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                                        options={STAGES.map((s) => ({
                                            value: s.key,
                                            label: s.title,
                                        }))}
                                    />
                                </div>

                                <div className="field">
                                    <label className="label">Win Probability (%)</label>
                                    <input
                                        className="control"
                                        type="number"
                                        min="0"
                                        max="100"
                                        value={formData.probability}
                                        onChange={(e) => setFormData({ ...formData, probability: parseInt(e.target.value) || 0 })}
                                    />
                                </div>

                                <div className="field full">
                                    <label className="label">Expected Close Date</label>
                                    <input
                                        className="control"
                                        type="date"
                                        value={formData.expected_close_date}
                                        onChange={(e) => setFormData({ ...formData, expected_close_date: e.target.value })}
                                    />
                                </div>
                            </div>

                            <div className="form-actions">
                                <button
                                    type="button"
                                    className="btn"
                                    onClick={() => setDialogOpen(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn--primary"
                                    disabled={submitting}
                                >
                                    {submitting ? 'Saving…' : editingDeal ? 'Update Deal' : 'Add Card'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Pipelines