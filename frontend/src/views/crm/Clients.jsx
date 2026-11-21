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
    PiUsersDuotone,
    PiPlusBold,
    PiMagnifyingGlassBold,
    PiPencilSimpleBold,
    PiTrashBold,
    PiCurrencyCircleDollarDuotone,
    PiEnvelopeSimpleBold,
    PiPhoneBold,
    PiBuildingsBold,
} from 'react-icons/pi'
import {
    apiGetClients,
    apiGetCurrencies,
    apiCreateClient,
    apiUpdateClient,
    apiDeleteClient,
} from '@/services/CrmService'

const Clients = () => {
    const [clients, setClients] = useState([])
    const [currencies, setCurrencies] = useState([])
    const [loading, setLoading] = useState(true)
    const [search, setSearch] = useState('')
    const [selectedCurrency, setSelectedCurrency] = useState('ALL')
    const [selectedStatus, setSelectedStatus] = useState('ALL')

    // Modal state
    const [dialogOpen, setDialogOpen] = useState(false)
    const [editingClient, setEditingClient] = useState(null)
    const [formData, setFormData] = useState({
        name: '',
        company_name: '',
        email: '',
        phone: '',
        currency_code: 'USD',
        address: '',
        city: '',
        country: '',
        tax_id: '',
        payment_terms: 'Net 30',
        status: 'active',
        notes: '',
    })

    const fetchClients = async () => {
        try {
            setLoading(true)
            const [clientResp, currResp] = await Promise.all([
                apiGetClients({ search: search || undefined }),
                apiGetCurrencies(),
            ])
            setClients(clientResp)
            setCurrencies(currResp)
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    Failed to fetch clients
                </Notification>,
            )
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchClients()
    }, [search])

    const handleOpenCreate = () => {
        setEditingClient(null)
        setFormData({
            name: '',
            company_name: '',
            email: '',
            phone: '',
            currency_code: currencies[0]?.code || 'USD',
            address: '',
            city: '',
            country: '',
            tax_id: '',
            payment_terms: 'Net 30',
            status: 'active',
            notes: '',
        })
        setDialogOpen(true)
    }

    const handleOpenEdit = (client) => {
        setEditingClient(client)
        setFormData({
            name: client.name || '',
            company_name: client.company_name || '',
            email: client.email || '',
            phone: client.phone || '',
            currency_code: client.currency_code || 'USD',
            address: client.address || '',
            city: client.city || '',
            country: client.country || '',
            tax_id: client.tax_id || '',
            payment_terms: client.payment_terms || 'Net 30',
            status: client.status || 'active',
            notes: client.notes || '',
        })
        setDialogOpen(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        try {
            if (editingClient) {
                await apiUpdateClient(editingClient.id, formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Client updated successfully!
                    </Notification>,
                )
            } else {
                await apiCreateClient(formData)
                toast.push(
                    <Notification type="success" title="Success">
                        Client created successfully!
                    </Notification>,
                )
            }
            setDialogOpen(false)
            fetchClients()
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    {err?.response?.data?.message || 'Failed to save client'}
                </Notification>,
            )
        }
    }

    const handleDelete = async (id) => {
        if (!window.confirm('Are you sure you want to delete this client?')) return
        try {
            await apiDeleteClient(id)
            toast.push(
                <Notification type="success" title="Deleted">
                    Client deleted successfully
                </Notification>,
            )
            fetchClients()
        } catch (err) {
            console.error(err)
            toast.push(
                <Notification type="danger" title="Error">
                    Failed to delete client
                </Notification>,
            )
        }
    }

    const filteredClients = clients.filter((c) => {
        const matchesCurr = selectedCurrency === 'ALL' || c.currency_code === selectedCurrency
        const matchesStatus = selectedStatus === 'ALL' || c.status === selectedStatus
        return matchesCurr && matchesStatus
    })

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <PiUsersDuotone className="text-primary-600 text-2xl" /> Freelancer Clients
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Manage your clients and their customized billing currencies (USD, EUR, GBP, INR, etc.)
                    </p>
                </div>
                <Button variant="solid" onClick={handleOpenCreate} className="flex items-center gap-1.5">
                    <PiPlusBold /> Add New Client
                </Button>
            </div>

            {/* Filter Toolbar */}
            <Card className="p-4 border border-gray-200 dark:border-gray-700">
                <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
                    <div className="flex-1 max-w-md">
                        <Input
                            placeholder="Search client by name, company, or email..."
                            prefix={<PiMagnifyingGlassBold className="text-lg text-gray-400" />}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-gray-500 uppercase">Currency:</span>
                        <div className="flex flex-wrap gap-1">
                            <Tag
                                className={`cursor-pointer ${selectedCurrency === 'ALL' ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
                                onClick={() => setSelectedCurrency('ALL')}
                            >
                                All
                            </Tag>
                            {currencies.map((curr) => (
                                <Tag
                                    key={curr.code}
                                    className={`cursor-pointer ${selectedCurrency === curr.code ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
                                    onClick={() => setSelectedCurrency(curr.code)}
                                >
                                    {curr.symbol} {curr.code}
                                </Tag>
                            ))}
                        </div>

                        <span className="text-xs font-semibold text-gray-500 uppercase ml-2">Status:</span>
                        <div className="flex gap-1">
                            {['ALL', 'active', 'lead', 'inactive'].map((st) => (
                                <Tag
                                    key={st}
                                    className={`cursor-pointer capitalize ${selectedStatus === st ? 'bg-primary-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`}
                                    onClick={() => setSelectedStatus(st)}
                                >
                                    {st}
                                </Tag>
                            ))}
                        </div>
                    </div>
                </div>
            </Card>

            {/* Clients Table */}
            <Card className="border border-gray-200 dark:border-gray-700 overflow-hidden">
                {loading ? (
                    <div className="flex h-64 items-center justify-center">
                        <Spinner size={36} />
                    </div>
                ) : filteredClients.length === 0 ? (
                    <div className="text-center py-12 text-gray-500 text-sm">
                        No clients found matching the selected filters.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm text-gray-600 dark:text-gray-300">
                            <thead className="bg-gray-50 dark:bg-gray-800/60 text-xs uppercase font-semibold text-gray-500 border-b border-gray-200 dark:border-gray-700">
                                <tr>
                                    <th className="px-6 py-3.5">Client & Company</th>
                                    <th className="px-6 py-3.5">Contact Info</th>
                                    <th className="px-6 py-3.5">Billing Currency</th>
                                    <th className="px-6 py-3.5">Payment Terms</th>
                                    <th className="px-6 py-3.5">Lifetime Billed</th>
                                    <th className="px-6 py-3.5">Outstanding</th>
                                    <th className="px-6 py-3.5">Status</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                                {filteredClients.map((client) => (
                                    <tr key={client.id} className="hover:bg-gray-50/50 dark:hover:bg-gray-800/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900 dark:text-gray-100">
                                                {client.name}
                                            </div>
                                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                <PiBuildingsBold /> {client.company_name || 'Individual'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="text-xs flex items-center gap-1 text-gray-700 dark:text-gray-300">
                                                <PiEnvelopeSimpleBold /> {client.email}
                                            </div>
                                            {client.phone && (
                                                <div className="text-xs flex items-center gap-1 text-gray-400 mt-0.5">
                                                    <PiPhoneBold /> {client.phone}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-bold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                                <PiCurrencyCircleDollarDuotone className="text-sm" />
                                                {client.currency_code}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-xs font-medium text-gray-600 dark:text-gray-300">
                                            {client.payment_terms || 'Net 30'}
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-gray-900 dark:text-gray-100">
                                            {client.currency_code} {Number(client.total_billed || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-amber-600 dark:text-amber-400">
                                            {Number(client.outstanding || 0) > 0 ? (
                                                `${client.currency_code} ${Number(client.outstanding).toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                                            ) : (
                                                <span className="text-gray-400 font-normal">None</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <Tag
                                                className={`text-xs font-semibold capitalize ${
                                                    client.status === 'active'
                                                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400'
                                                        : client.status === 'lead'
                                                        ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-400'
                                                        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400'
                                                }`}
                                            >
                                                {client.status}
                                            </Tag>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <Button
                                                    size="xs"
                                                    variant="default"
                                                    icon={<PiPencilSimpleBold />}
                                                    onClick={() => handleOpenEdit(client)}
                                                />
                                                <Button
                                                    size="xs"
                                                    variant="default"
                                                    className="text-rose-600 hover:text-rose-700"
                                                    icon={<PiTrashBold />}
                                                    onClick={() => handleDelete(client.id)}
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

            {/* Create / Edit Dialog */}
            <Dialog isOpen={dialogOpen} onClose={() => setDialogOpen(false)} width={640}>
                <div className="p-2">
                    <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-1">
                        {editingClient ? 'Edit Client' : 'Add New Client'}
                    </h4>
                    <p className="text-xs text-gray-500 mb-4">
                        Set client details and specify their preferred invoice currency.
                    </p>

                    <form onSubmit={handleSave} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Client Name *
                                </label>
                                <Input
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="e.g. Sarah Jenkins"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Company Name
                                </label>
                                <Input
                                    value={formData.company_name}
                                    onChange={(e) => setFormData({ ...formData, company_name: e.target.value })}
                                    placeholder="e.g. Acme Global Inc."
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Email Address *
                                </label>
                                <Input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    placeholder="client@company.com"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Phone Number
                                </label>
                                <Input
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder="+1 555 123 4567"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Default Billing Currency *
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.currency_code}
                                    onChange={(e) => setFormData({ ...formData, currency_code: e.target.value })}
                                >
                                    {currencies.map((curr) => (
                                        <option key={curr.code} value={curr.code}>
                                            {curr.symbol} {curr.code} - {curr.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Payment Terms
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.payment_terms}
                                    onChange={(e) => setFormData({ ...formData, payment_terms: e.target.value })}
                                >
                                    <option value="Due on Receipt">Due on Receipt</option>
                                    <option value="Net 15">Net 15 (15 Days)</option>
                                    <option value="Net 30">Net 30 (30 Days)</option>
                                    <option value="Net 60">Net 60 (60 Days)</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Status
                                </label>
                                <select
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                    value={formData.status}
                                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                                >
                                    <option value="active">Active Client</option>
                                    <option value="lead">Prospective Lead</option>
                                    <option value="inactive">Inactive</option>
                                </select>
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Tax / VAT ID
                                </label>
                                <Input
                                    value={formData.tax_id}
                                    onChange={(e) => setFormData({ ...formData, tax_id: e.target.value })}
                                    placeholder="e.g. EU12345678 or GST"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    City
                                </label>
                                <Input
                                    value={formData.city}
                                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                    placeholder="City"
                                />
                            </div>

                            <div>
                                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                    Country
                                </label>
                                <Input
                                    value={formData.country}
                                    onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                    placeholder="Country"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Address
                            </label>
                            <Input
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                placeholder="Street address..."
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
                                Notes & Requirements
                            </label>
                            <textarea
                                rows={2}
                                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-primary-500"
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                placeholder="Specific invoicing instructions, communication channels, etc."
                            />
                        </div>

                        <div className="flex justify-end gap-2 pt-3 border-t border-gray-100 dark:border-gray-700">
                            <Button type="button" variant="default" onClick={() => setDialogOpen(false)}>
                                Cancel
                            </Button>
                            <Button type="submit" variant="solid">
                                {editingClient ? 'Update Client' : 'Create Client'}
                            </Button>
                        </div>
                    </form>
                </div>
            </Dialog>
        </div>
    )
}

export default Clients
