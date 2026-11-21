import { useState, useEffect } from 'react'
import {
    Card,
    Button,
    Input,
    Badge,
    Tag,
    Dialog,
    Spinner,
    toast,
    Notification,
} from '@/components/ui'
import {
    PiKanbanDuotone,
    PiPlusBold,
    PiCurrencyCircleDollarDuotone,
    PiCaretRightBold,
    PiCaretLeftBold,
    PiPencilSimpleBold,
    PiTrashBold,
    PiClockBold,
    PiBuildingsBold,
} from 'react-icons/pi'
import {
    apiGetDeals,
    apiGetClients,
    apiGetCurrencies,
    apiCreateDeal,
    apiUpdateDeal,
    apiDeleteDeal,
} from '@/services/CrmService'

const STAGES = [
    { key: 'lead', title: 'Lead', color: 'border-t-blue-500', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400' },
    { key: 'qualified', title: 'Qualified', color: 'border-t-purple-500', badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400' },
    { key: 'proposal_sent', title: 'Proposal Sent', color: 'border-t-amber-500', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400' },
    { key: 'negotiation', title: 'Negotiation', color: 'border-t-indigo-500', badge: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-400' },
    { key: 'won', title: 'Won / Signed', color: 'border-t-emerald-500', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400' },
    { key: 'lost', title: 'Lost', color: 'border-t-rose-500', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-400' },
]

const Pipelines = () => {
    const [deals, setDeals] = useState([])
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)

    // Modal state
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingDeal, setEditingDeal] = useState(null)
    const [formData, setFormData] = useState({
        client_id: '',
        title: '',
        value: '',
        currency_code: 'USD',
        stage: 'lead',
        probability: 30,
        expected_close_date: '',
        notes: '',
    })

    const fetchAllData = async () => {
        try {
            setLoading(true)
            const [dealsResp, clientsResp, currResp] = await Promise.all([
                apiGetDeals(),
                apiGetClients(),
                apiGetCurrencies(),
            ])
            setDeals(dealsResp)
            setClients(clientsResp)
            setCurrencies(currResp)
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    Failed to fetch pipeline deals
                </Notification>,
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAllData()
    }, [])

    const handleClientChange = (clientId) => {
        const client = clients.find((c) => String(c.id) === String(clientId))
        setFormData({
            ...formData,
            client_id: clientId,
            currency_code: client?.currency_code || formData.currency_code,
        })
    }

    const handleOpenCreate = () => {
        setEditingDeal(null)
        setFormData({
            client_id: clients[0]?.id || '',
            title: '',
            value: '',
            currency_code: clients[0]?.currency_code || 'USD',
            stage: 'lead',
            probability: 30,
            expected_close_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
            notes: '',
        })
        setDialogOpen(true)
    }

    const handleOpenEdit = (deal) => {
        setEditingDeal(deal)
        setFormData({
            client_id: deal.client_id || '',
            title: deal.title || '',
            value: deal.value || '',
            currency_code: deal.currency_code || 'USD',
            stage: deal.stage || 'lead',
            probability: deal.probability || 30,
            expected_close_date: deal.expected_close_date ? deal.expected_close_date.split('T')[0] : '',
            notes: deal.notes || '',
        })
        setDialogOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            if (editingDeal) {
                await apiUpdateDeal(editingDeal.id, formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Deal updated successfully!
                    </Notification>,
                )
            } else {
                await apiCreateDeal(formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Deal created successfully!
                    </Notification>,
                )
            }
            setDialogOpen(false)
            fetchAllData()
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    {err?.response?.data?.message || 'Failed to save deal'}
                </Notification>,
            )
        }
    }

    const handleStageMove = async (deal, newStage) => {
        try {
            await apiUpdateDeal(deal.id, { stage: newStage })
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this deal?')) return
        try {
            await apiDeleteDeal(id)
            toast.push(
                <Notification type="success" title="Deleted">
                    Deal deleted successfully
                </Notification>,
            )
            fetchAllData()
        } catch (err) {
            console.error(err)
        }
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <PiKanbanDuotone className="text-primary-600 text-2xl" /> Freelancer Deals Pipeline
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Track upcoming client projects, stage negotiations, and win rates across all client currencies.
                    </p>
                </div>
                <Button variant="solid" onClick={handleOpenCreate} className="flex items-center gap-1.5">
                    <PiPlusBold /> Add New Deal
                </Button>
            </div>

            {/* Stage Summary Counters */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {STAGES.map((stage) => {
                    const stageDeals = deals.filter((d) => d.stage === stage.key)
                    const count = stageDeals.length
                    return (
                        <div
                            key={stage.key}
                            className={`p-3 rounded-xl border bg-white dark:bg-gray-800 shadow-sm border-t-4 ${stage.color}`}
                        >
                            <span className={`text-[11px] font-bold px-2 py-0.5 rounded ${stage.badge}`}>
                                {stage.title}
                            </span>
                            <div className="text-xl font-bold text-gray-900 dark:text-gray-100 mt-2">
                                {count} {count === 1 ? 'deal' : 'deals'}
                            </div>
                        </div>
                    )
                })}
            </div>

            {/* Kanban Columns */}
            {loading ? (
                <div className="flex h-64 items-center justify-center">
                    <Spinner size={36} />
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 items-start">
                    {STAGES.map((stage, stageIndex) => {
                        const stageDeals = deals.filter((d) => d.stage === stage.key)

                        return (
                            <div
                                key={stage.key}
                                className="bg-gray-100/70 dark:bg-gray-800/50 rounded-xl p-3 flex flex-col gap-3 min-h-[420px]"
                            >
                                <div className="flex items-center justify-between pb-2 border-b border-gray-200 dark:border-gray-700">
                                    <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                                        {stage.title}
                                    </h4>
                                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-gray-700 text-gray-600 dark:text-gray-300 shadow-sm">
                                        {stageDeals.length}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-3">
                                    {stageDeals.map((deal) => (
                                        <Card
                                            key={deal.id}
                                            className="p-3.5 border border-gray-200/80 dark:border-gray-700 shadow-sm bg-white dark:bg-gray-800 hover:shadow-md transition-shadow"
                                        >
                                            <div className="flex items-start justify-between gap-2 mb-1.5">
                                                <h5 className="font-semibold text-sm text-gray-900 dark:text-gray-100 leading-snug">
                                                    {deal.title}
                                                </h5>
                                            </div>

                                            <div className="flex items-center gap-1 text-xs text-gray-500 mb-2">
                                                <PiBuildingsBold className="text-gray-400" />
                                                <span className="truncate">{deal.client?.company_name || deal.client?.name || 'Unassigned'}</span>
                                            </div>

                                            <div className="flex items-center justify-between py-1.5 px-2 rounded-md bg-gray-50 dark:bg-gray-750 mb-2">
                                                <span className="text-xs text-gray-500">Value:</span>
                                                <span className="text-sm font-bold text-gray-900 dark:text-gray-100">
                                                    {deal.currency_code} {Number(deal.value).toLocaleString()}
                                                </span>
                                            </div>

                                            {deal.expected_close_date && (
                                                <div className="flex items-center gap-1 text-[11px] text-gray-400 mb-2">
                                                    <PiClockBold />
                                                    <span>Close: {new Date(deal.expected_close_date).toLocaleDateString()}</span>
                                                </div>
                                            )}

                                            <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-700">
                                                <div className="flex items-center gap-1">
                                                    {stageIndex > 0 && (
                                                        <button
                                                            title="Move backward"
                                                            onClick={() => handleStageMove(deal, STAGES[stageIndex - 1].key)}
                                                            className="p-1 rounded text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                                                        >
                                                            <PiCaretLeftBold className="text-xs" />
                                                        </button>
                                                    )}
                                                    {stageIndex < STAGES.length - 1 && (
                                                        <button
                                                            title="Move forward"
                                                            onClick={() => handleStageMove(deal, STAGES[stageIndex + 1].key)}
                                                            className="p-1 rounded text-primary-600 hover:text-primary-700 hover:bg-primary-50 dark:hover:bg-primary-950/40"
                                                        >
                                                            <PiCaretRightBold className="text-xs" />
                                                        </button>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-1">
                                                    <button
                                                        onClick={() => handleOpenEdit(deal)}
                                                        className="p-1 text-gray-400 hover:text-primary-600"
                                                    >
                                                        <PiPencilSimpleBold className="text-sm" />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDelete(deal.id)}
                                                        className="p-1 text-gray-400 hover:text-rose-600"
                                                    >
                                                        <PiTrashBold className="text-sm" />
                                                    </button>
                                                </div>
                                            </div>
                                        </Card>
                                    ))}

                                    {stageDeals.length === 0 && (
                                        <div className="text-center py-8 text-xs text-gray-400">
                                            No deals in this stage
                                        </div>
                                    )}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}

            {/* Create / Edit Deal Dialog */}
            <Dialog isOpen={dialogOpen} onClose={() => setDialogOpen(false)} width={560}>
                <div className="p-2">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">
                        {editingDeal ? 'Edit Deal' : 'Add New Pipeline Deal'}
                    </h4>
                    <p className="text-xs text-gray-500 mb-4">
                        Add a potential client opportunity to your freelancer sales pipeline.
                    </p>

                    <form onSubmit={handleSave} className="space-y-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Deal Title *
                            </label>
                            <Input
                                required
                                value={formData.title}
                                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                placeholder="e.g. Next.js SaaS MVP or Brand Identity"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Client
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.client_id}
                                    onChange={(e) => handleClientChange(e.target.value)}
                                >
                                    <option value="">-- Select Client --</option>
                                    {clients.map((c) => (
                                        <option key={c.id} value={c.id}>
                                            {c.company_name || c.name} ({c.currency_code})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Currency *
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.currency_code}
                                    onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                >
                                    {currencies.map((curr) => (
                                        <option key={curr.code} value={curr.code}>
                                            {curr.symbol} {curr.code}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Deal Value *
                                </label>
                                <Input
                                    type="number"
                                    required
                                    step="any"
                                    value={formData.value}
                                    onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                                    placeholder="5000"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Pipeline Stage
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.stage}
                                    onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                                >
                                    {STAGES.map((s) => (
                                        <option key={s.key} value={s.key}>
                                            {s.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Probability (%)
                                </label>
                                <Input
                                    type="number"
                                    min="0"
                                    max="100"
                                    value={formData.probability}
                                    onChange={(e) => setFormData({ ...formData, probability: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Expected Close Date
                                </label>
                                <Input
                                    type="date"
                                    value={formData.expected_close_date}
                                    onChange={(e) => setFormData({ ...formData, expected_close_date: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Notes & Scope Details
                            </label>
                            <textarea
                                rows={2}
                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                placeholder="Client expectations, proposal links, next steps..."
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                            <Button type="button" variant="default" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="solid">
                                {editingDeal ? 'Update Deal' : 'Create Deal'}
                            </Button>
                        </div>
                    </form>
                </div>
            </Dialog>
        </div>
    )
}

export default Pipelines
