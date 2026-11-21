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
    PiReceiptDuotone,
    PiPlusBold,
    PiEyeBold,
    PiTrashBold,
    PiCheckCircleBold,
    PiPrinterBold,
    PiCurrencyCircleDollarDuotone,
    PiBuildingsBold,
    PiFileTextBold,
} from 'react-icons/pi'
import {
    apiGetInvoices,
    apiGetClients,
    apiGetProjects,
    apiGetCurrencies,
    apiCreateInvoice,
    apiDeleteInvoice,
    apiMarkInvoicePaid,
} from '@/services/CrmService'

const INVOICE_STATUSES = [
    { key: 'ALL', label: 'All Invoices' },
    { key: 'paid', label: 'Paid', badge: 'bg-emerald-500' },
    { key: 'sent', label: 'Sent / Pending', badge: 'bg-blue-500' },
    { key: 'overdue', label: 'Overdue', badge: 'bg-rose-500' },
    { key: 'draft', label: 'Draft', badge: 'bg-gray-400' },
]

const Invoices = () => {
    const [invoices, setInvoices] = useState([])
    const [clients, setClients] = useState([])
    const [projects, setProjects] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [statusFilter, setStatusFilter] = useState('ALL')
    const [currencyFilter, setCurrencyFilter] = useState('ALL')

    // Modal state for Create Invoice
    const [createDialogOpen, setCreateDialogOpen] = useState(false)
    const [formData, setFormData] = useState({
        client_id: '',
        project_id: '',
        invoice_number: '',
        currency_code: 'USD',
        issue_date: new Date().toISOString().split('T')[0],
        due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
        tax_rate: 0,
        discount: 0,
        status: 'sent',
        payment_method: 'Bank Transfer / Wire',
        notes: 'Payment is due within payment terms. Please include the invoice number in the transfer description.',
        items: [
            { description: 'Frontend Development & API Integration', quantity: 1, unit_price: 2500 },
        ],
    })

    // Modal state for View/Print Invoice
    const [previewInvoice, setPreviewInvoice] = useState(null)

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [invResp, clientResp, projResp, currResp] = await Promise.all([
                apiGetInvoices(),
                apiGetClients(),
                apiGetProjects(),
                apiGetCurrencies(),
            ])
            setInvoices(invResp)
            setClients(clientResp)
            setProjects(projResp)
            setCurrencies(currResp)
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    Failed to fetch invoices
                </Notification>,
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    const handleClientChange = (clientId) => {
        const client = clients.find((c) => String(c.id) === String(clientId))
        setFormData({
            ...formData,
            client_id: clientId,
            currency_code: client?.currency_code || formData.currency_code,
        })
    }

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { description: '', quantity: 1, unit_price: 0 }],
        })
    }

    const handleRemoveItem = (index) => {
        if (formData.items.length <= 1) return
        const newItems = formData.items.filter((_, i) => i !== index)
        setFormData({ ...formData, items: newItems })
    }

    const handleItemChange = (index, field, value) => {
        const newItems = [...formData.items]
        newItems[index][field] = value
        setFormData({ ...formData, items: newItems })
    }

    const calculateSubtotal = () => {
        return formData.items.reduce((sum, item) => {
            const qty = parseFloat(item.quantity) || 0
            const price = parseFloat(item.unit_price) || 0
            return sum + qty * price
        }, 0)
    }

    const subtotal = calculateSubtotal()
    const discount = parseFloat(formData.discount) || 0
    const taxRate = parseFloat(formData.tax_rate) || 0
    const taxAmount = Math.round((subtotal - discount) * (taxRate / 100) * 100) / 100
    const totalDue = Math.max(0, subtotal - discount + taxAmount)

    const handleOpenCreate = () => {
        const invNum = `INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`
        setFormData({
            client_id: clients[0]?.id || '',
            project_id: '',
            invoice_number: invNum,
            currency_code: clients[0]?.currency_code || 'USD',
            issue_date: new Date().toISOString().split('T')[0],
            due_date: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
            tax_rate: 0,
            discount: 0,
            status: 'sent',
            payment_method: 'Direct Bank Wire / Stripe',
            notes: 'Thank you for your business. Please remit payment by the due date.',
            items: [
                { description: 'Freelance Software Engineering Deliverables', quantity: 1, unit_price: 3500 },
            ],
        })
        setCreateDialogOpen(true)
    }

    const handleSaveInvoice = async (e) => {
        e.preventDefault()
        try {
            await apiCreateInvoice(formData)
            toast.push(
                <Notification type="success" title="Success">
                    Invoice created successfully!
                </Notification>,
            )
            setCreateDialogOpen(false)
            fetchAll()
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    {err?.response?.data?.message || 'Failed to create invoice'}
                </Notification>,
            )
        }
    }

    const handleMarkPaid = async (id) => {
        try {
            await apiMarkInvoicePaid(id)
            toast.push(
                <Notification type="success" title="Marked as Paid">
                    Invoice status updated to Paid!
                </Notification>,
            )
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this invoice?')) return
        try {
            await apiDeleteInvoice(id)
            toast.push(
                <Notification type="success" title="Deleted">
                    Invoice deleted
                </Notification>,
            )
            fetchAll()
        } catch (err) {
            console.error(err)
        }
    }

    const filteredInvoices = invoices.filter((inv) => {
        const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter
        const matchesCurr = currencyFilter === 'ALL' || inv.currency_code === currencyFilter
        return matchesStatus && matchesCurr
    })

    const invoiceStatusBadge = (status) => {
        switch (status) {
            case 'paid':
                return <Badge className="bg-emerald-500" content="Paid" />
            case 'sent':
                return <Badge className="bg-blue-500" content="Sent" />
            case 'overdue':
                return <Badge className="bg-rose-500" content="Overdue" />
            default:
                return <Badge className="bg-gray-400" content={status} />
        }
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <PiReceiptDuotone className="text-primary-600 text-2xl" /> Freelancer Multi-Currency Invoicing
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Issue professional itemized invoices in each client's local currency (USD, EUR, GBP, INR, etc.)
                    </p>
                </div>
                <Button variant="solid" onClick={handleOpenCreate} className="flex items-center gap-1.5">
                    <PiPlusBold /> Create New Invoice
                </Button>
            </div>

            {/* Filter Bar */}
            <Card className="p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase">Status:</span>
                        {INVOICE_STATUSES.map((st) => (
                            <Tag
                                key={st.key}
                                className={`cursor-pointer capitalize text-xs ${
                                    statusFilter === st.key ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'
                                }`}
                                onClick={() => setStatusFilter(st.key)}
                            >
                                {st.label}
                            </Tag>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase">Currency:</span>
                        <Tag
                            className={`cursor-pointer text-xs ${currencyFilter === 'ALL' ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
                            onClick={() => setCurrencyFilter('ALL')}
                        >
                            All
                        </Tag>
                        {currencies.map((curr) => (
                            <Tag
                                key={curr.code}
                                className={`cursor-pointer text-xs ${currencyFilter === curr.code ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
                                onClick={() => setCurrencyFilter(curr.code)}
                            >
                                {curr.symbol} {curr.code}
                            </Tag>
                        ))}
                    </div>
                </div>
            </Card>

            {/* Invoices List Table */}
            <Card className="border border-gray-200 dark:border-gray-700 overflow-hidden">
                {loading ? (
                    <div className="flex h-64 items-center justify-center">
                        <Spinner size={36} />
                    </div>
                ) : filteredInvoices.length === 0 ? (
                    <div className="text-center py-16 text-gray-500 text-sm">
                        No invoices match the selected filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                            <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs uppercase font-semibold text-gray-500 border-b border-gray-200 dark:border-gray-700">
                                <tr>
                                    <th className="px-6 py-3.5">Invoice #</th>
                                    <th className="px-6 py-3.5">Client & Deliverable</th>
                                    <th className="px-6 py-3.5">Issue Date</th>
                                    <th className="px-6 py-3.5">Due Date</th>
                                    <th className="px-6 py-3.5">Currency</th>
                                    <th className="px-6 py-3.5">Total Amount</th>
                                    <th className="px-6 py-3.5">Status</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                {filteredInvoices.map((inv) => (
                                    <tr key={inv.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                                        <td className="px-6 py-4 font-bold text-gray-900 dark:text-gray-100">
                                            {inv.invoice_number}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900 dark:text-gray-100">
                                                {inv.client?.company_name || inv.client?.name}
                                            </div>
                                            {inv.project && (
                                                <div className="text-xs text-gray-500 mt-0.5">
                                                    Project: {inv.project.name}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-xs">
                                            {new Date(inv.issue_date).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4 text-xs font-medium">
                                            {new Date(inv.due_date).toLocaleDateString()}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300">
                                                {inv.currency_symbol} {inv.currency_code}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 font-bold text-gray-900 dark:text-gray-100">
                                            {inv.currency_symbol}{Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-6 py-4">
                                            {invoiceStatusBadge(inv.status)}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <Button
                                                    size="xs"
                                                    variant="default"
                                                    title="Preview Invoice"
                                                    icon={<PiEyeBold />}
                                                    onClick={() => setPreviewInvoice(inv)}
                                                />
                                                {inv.status !== 'paid' && (
                                                    <Button
                                                        size="xs"
                                                        variant="default"
                                                        className="text-emerald-600 hover:text-emerald-700"
                                                        title="Mark as Paid"
                                                        icon={<PiCheckCircleBold />}
                                                        onClick={() => handleMarkPaid(inv.id)}
                                                    />
                                                )}
                                                <Button
                                                    size="xs"
                                                    variant="default"
                                                    className="text-rose-600 hover:text-rose-700"
                                                    icon={<PiTrashBold />}
                                                    onClick={() => handleDelete(inv.id)}
                                                />
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Card>

            {/* Create Invoice Dialog */}
            <Dialog isOpen={createDialogOpen} onClose={() => setCreateDialogOpen(false)} width={760}>
                <div className="p-2">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">
                        Create Freelancer Invoice
                    </h4>
                    <p className="text-xs text-gray-500 mb-4">
                        Add line items with automatic calculations in the client's chosen currency.
                    </p>

                    <form onSubmit={handleSaveInvoice} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Client *
                                </label>
                                <select
                                    required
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
                                    Project (Optional)
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.project_id}
                                    onChange={(e) => setFormData({ ...formData, project_id: e.target.value })}
                                >
                                    <option value="">-- No Project --</option>
                                    {projects
                                        .filter((p) => !formData.client_id || String(p.client_id) === String(formData.client_id))
                                        .map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name}
                                            </option>
                                        ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Invoice Currency *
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
                                    Invoice Number *
                                </label>
                                <Input
                                    required
                                    value={formData.invoice_number}
                                    onChange={(e) => setFormData({ ...formData, invoice_number: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Issue Date *
                                </label>
                                <Input
                                    type="date"
                                    required
                                    value={formData.issue_date}
                                    onChange={(e) => setFormData({ ...formData, issue_date: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Due Date *
                                </label>
                                <Input
                                    type="date"
                                    required
                                    value={formData.due_date}
                                    onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
                                />
                            </div>
                        </div>

                        {/* Line Items */}
                        <div className="pt-2">
                            <div className="flex items-center justify-between mb-2">
                                <h5 className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-400">
                                    Itemized Billables
                                </h5>
                                <Button size="xs" variant="default" type="button" onClick={handleAddItem}>
                                    + Add Line Item
                                </Button>
                            </div>

                            <div className="space-y-2">
                                {formData.items.map((item, index) => (
                                    <div key={index} className="flex items-center gap-2">
                                        <div className="flex-1">
                                            <Input
                                                required
                                                placeholder="Service description (e.g. Design, Frontend development)"
                                                value={item.description}
                                                onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                                            />
                                        </div>
                                        <div className="w-24">
                                            <Input
                                                type="number"
                                                min="0.1"
                                                step="any"
                                                required
                                                placeholder="Qty/Hrs"
                                                value={item.quantity}
                                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                            />
                                        </div>
                                        <div className="w-32">
                                            <Input
                                                type="number"
                                                min="0"
                                                step="any"
                                                required
                                                placeholder="Rate"
                                                value={item.unit_price}
                                                onChange={(e) => handleItemChange(index, 'unit_price', e.target.value)}
                                            />
                                        </div>
                                        <div className="w-28 text-right font-bold text-xs text-gray-700 dark:text-gray-200">
                                            {formData.currency_code} {((parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0)).toFixed(2)}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => handleRemoveItem(index)}
                                            className="text-gray-400 hover:text-rose-600 p-1"
                                        >
                                            ✕
                                        </button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Financial Totals */}
                        <div className="flex justify-end pt-3 border-t border-gray-100 dark:border-gray-700">
                            <div className="w-72 space-y-2 text-xs">
                                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                                    <span>Subtotal:</span>
                                    <span className="font-semibold text-gray-900 dark:text-gray-100">
                                        {formData.currency_code} {subtotal.toFixed(2)}
                                    </span>
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-gray-600 dark:text-gray-400">Tax (%):</span>
                                    <input
                                        type="number"
                                        min="0"
                                        max="100"
                                        step="any"
                                        className="w-20 px-2 py-1 text-right text-xs rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                                        value={formData.tax_rate}
                                        onChange={(e) => setFormData({ ...formData, tax_rate: e.target.value })}
                                    />
                                </div>
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-gray-600 dark:text-gray-400">Discount ({formData.currency_code}):</span>
                                    <input
                                        type="number"
                                        min="0"
                                        step="any"
                                        className="w-20 px-2 py-1 text-right text-xs rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                                        value={formData.discount}
                                        onChange={(e) => setFormData({ ...formData, discount: e.target.value })}
                                    />
                                </div>
                                <div className="flex justify-between text-sm font-bold pt-2 border-t border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100">
                                    <span>Total Due:</span>
                                    <span className="text-primary-600">
                                        {formData.currency_code} {totalDue.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Payment Remittance Details & Notes
                            </label>
                            <textarea
                                rows={2}
                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                            <Button type="button" variant="default" onClick={() => setCreateDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="solid">
                                Save & Issue Invoice
                            </Button>
                        </div>
                    </form>
                </div>
            </Dialog>

            {/* View / Print Invoice Modal */}
            <Dialog isOpen={Boolean(previewInvoice)} onClose={() => setPreviewInvoice(null)} width={720}>
                {previewInvoice && (
                    <div className="p-4 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100">
                        {/* Print Header */}
                        <div className="flex justify-between items-start pb-6 border-b border-gray-200 dark:border-gray-700">
                            <div>
                                <h2 className="text-2xl font-black tracking-tight text-primary-600">
                                    INVOICE
                                </h2>
                                <p className="text-sm font-bold text-gray-700 dark:text-gray-300 mt-1">
                                    {previewInvoice.invoice_number}
                                </p>
                                <div className="mt-2 text-xs text-gray-500">
                                    <div><strong>Issue Date:</strong> {new Date(previewInvoice.issue_date).toLocaleDateString()}</div>
                                    <div><strong>Due Date:</strong> {new Date(previewInvoice.due_date).toLocaleDateString()}</div>
                                </div>
                            </div>

                            <div className="text-right text-xs text-gray-500">
                                <div className="font-bold text-sm text-gray-800 dark:text-gray-200">Freelancer Studio</div>
                                <div>Engineering & UI Design</div>
                                <div>billing@freelancer.pro</div>
                                <div className="mt-2">
                                    {invoiceStatusBadge(previewInvoice.status)}
                                </div>
                            </div>
                        </div>

                        {/* Bill To */}
                        <div className="py-4 border-b border-gray-200 dark:border-gray-700">
                            <div className="text-xs font-bold uppercase text-gray-400 mb-1">Billed To</div>
                            <div className="font-bold text-base text-gray-900 dark:text-gray-100">
                                {previewInvoice.client?.company_name || previewInvoice.client?.name}
                            </div>
                            <div className="text-xs text-gray-600 dark:text-gray-400">
                                Attn: {previewInvoice.client?.name}
                            </div>
                            <div className="text-xs text-gray-500">
                                {previewInvoice.client?.email}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                                Invoicing Currency: <strong>{previewInvoice.currency_code} ({previewInvoice.currency_symbol})</strong>
                            </div>
                        </div>

                        {/* Line Items Table */}
                        <table className="w-full text-left text-xs my-4">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-gray-700 uppercase font-semibold text-gray-500">
                                    <th className="py-2">Description</th>
                                    <th className="py-2 text-center">Qty / Hours</th>
                                    <th className="py-2 text-right">Rate</th>
                                    <th className="py-2 text-right">Amount</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                {(previewInvoice.items || []).map((item, idx) => (
                                    <tr key={idx}>
                                        <td className="py-2.5 font-medium">{item.description}</td>
                                        <td className="py-2.5 text-center">{item.quantity}</td>
                                        <td className="py-2.5 text-right">{previewInvoice.currency_symbol}{Number(item.unit_price).toFixed(2)}</td>
                                        <td className="py-2.5 text-right font-bold">{previewInvoice.currency_symbol}{Number(item.total).toFixed(2)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>

                        {/* Totals Summary */}
                        <div className="flex justify-end pt-2 border-t border-gray-200 dark:border-gray-700">
                            <div className="w-64 space-y-1.5 text-xs">
                                <div className="flex justify-between text-gray-500">
                                    <span>Subtotal:</span>
                                    <span>{previewInvoice.currency_symbol}{Number(previewInvoice.subtotal).toFixed(2)}</span>
                                </div>
                                {Number(previewInvoice.discount) > 0 && (
                                    <div className="flex justify-between text-gray-500">
                                        <span>Discount:</span>
                                        <span>-{previewInvoice.currency_symbol}{Number(previewInvoice.discount).toFixed(2)}</span>
                                    </div>
                                )}
                                {Number(previewInvoice.tax_amount) > 0 && (
                                    <div className="flex justify-between text-gray-500">
                                        <span>Tax ({previewInvoice.tax_rate}%):</span>
                                        <span>{previewInvoice.currency_symbol}{Number(previewInvoice.tax_amount).toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between text-base font-bold pt-2 border-t border-gray-200 dark:border-gray-700 text-gray-900 dark:text-gray-100">
                                    <span>Total:</span>
                                    <span className="text-primary-600">
                                        {previewInvoice.currency_symbol}{Number(previewInvoice.total).toFixed(2)} {previewInvoice.currency_code}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Notes */}
                        {previewInvoice.notes && (
                            <div className="mt-6 p-3 rounded-lg bg-gray-50 dark:bg-gray-800 text-xs text-gray-600 dark:text-gray-400">
                                <strong>Payment Remittance & Notes:</strong>
                                <p className="mt-0.5">{previewInvoice.notes}</p>
                            </div>
                        )}

                        <div className="flex justify-end gap-2 mt-6 pt-4 border-t border-gray-200 dark:border-gray-700">
                            <Button variant="default" size="sm" onClick={() => window.print()}>
                                <PiPrinterBold className="mr-1" /> Print / PDF
                            </Button>
                            <Button variant="solid" size="sm" onClick={() => setPreviewInvoice(null)}>
                                Close
                            </Button>
                        </div>
                    </div>
                )}
            </Dialog>
        </div>
    )
}

export default Invoices
