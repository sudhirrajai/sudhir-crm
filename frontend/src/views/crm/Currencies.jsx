import { useState, useEffect } from 'react'
import { Card, Button, Tag, Spinner, Badge } from '@/components/ui'
import {
    PiCurrencyCircleDollarDuotone,
    PiUsersDuotone,
    PiBriefcaseDuotone,
    PiReceiptDuotone,
    PiCheckCircleBold,
    PiClockBold,
    PiGlobeDuotone,
} from 'react-icons/pi'
import {
    apiGetCurrencies,
    apiGetClients,
    apiGetInvoices,
    apiGetProjects,
} from '@/services/CrmService'

const Currencies = () => {
    const [currencies, setCurrencies] = useState([])
    const [clients, setClients] = useState([])
    const [invoices, setInvoices] = useState([])
    const [projects, setProjects] = useState([])
    const [loading, setLoading] = useState(true)

    const fetchAll = async () => {
        try {
            setLoading(true)
            const [currResp, clientResp, invResp, projResp] = await Promise.all([
                apiGetCurrencies(),
                apiGetClients(),
                apiGetInvoices(),
                apiGetProjects(),
            ])
            setCurrencies(currResp)
            setClients(clientResp)
            setInvoices(invResp)
            setProjects(projResp)
        } catch (err) {
            console.error(err)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        fetchAll()
    }, [])

    if (loading) {
        return (
            <div className="flex h-64 items-center justify-center">
                <Spinner size={36} />
            </div>
        )
    }

    return (
        <div className="flex flex-col gap-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 flex items-center gap-2">
                        <PiCurrencyCircleDollarDuotone className="text-primary-600 text-2xl" /> Client-Wise Currency Usage
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                        Breakdown of your multi-currency freelancer earnings, active projects, and client distribution.
                    </p>
                </div>
                <Tag className="bg-primary-50 text-primary-700 dark:bg-primary-950/40 dark:text-primary-300 font-bold px-3 py-1">
                    <PiGlobeDuotone className="mr-1 text-sm inline" /> Multi-Currency Enabled
                </Tag>
            </div>

            {/* Currency Usage Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {currencies.map((curr) => {
                    const currencyClients = clients.filter((c) => c.currency_code === curr.code)
                    const currencyProjects = projects.filter((p) => p.currency_code === curr.code)
                    const currencyInvoices = invoices.filter((i) => i.currency_code === curr.code)

                    const paidRevenue = currencyInvoices
                        .filter((i) => i.status === 'paid')
                        .reduce((sum, i) => sum + parseFloat(i.total), 0)

                    const pendingAmount = currencyInvoices
                        .filter((i) => ['sent', 'overdue'].includes(i.status))
                        .reduce((sum, i) => sum + parseFloat(i.total), 0)

                    return (
                        <Card
                            key={curr.code}
                            className="border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col justify-between"
                        >
                            <div>
                                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 mb-4">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-lg border border-indigo-100 dark:border-indigo-800">
                                            {curr.symbol}
                                        </div>
                                        <div>
                                            <h4 className="font-bold text-base text-gray-900 dark:text-gray-100">
                                                {curr.name} ({curr.code})
                                            </h4>
                                            <span className="text-xs text-gray-400">
                                                Rate: {Number(curr.exchange_rate).toFixed(4)} USD
                                            </span>
                                        </div>
                                    </div>

                                    {curr.is_default && (
                                        <Badge className="bg-primary-500" content="Default" />
                                    )}
                                </div>

                                {/* Financial Totals */}
                                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-gray-50 dark:bg-gray-800/60 mb-4">
                                    <div>
                                        <span className="text-[11px] text-gray-500 uppercase font-semibold block mb-0.5 flex items-center gap-1">
                                            <PiCheckCircleBold className="text-emerald-500" /> Settled Paid
                                        </span>
                                        <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                                            {curr.symbol}{paidRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-[11px] text-gray-500 uppercase font-semibold block mb-0.5 flex items-center gap-1">
                                            <PiClockBold className="text-amber-500" /> Outstanding
                                        </span>
                                        <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                                            {curr.symbol}{pendingAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </span>
                                    </div>
                                </div>

                                {/* Usage Stats */}
                                <div className="space-y-2 text-xs mb-4">
                                    <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                                        <span className="flex items-center gap-1.5">
                                            <PiUsersDuotone /> Assigned Clients:
                                        </span>
                                        <span className="font-bold text-gray-900 dark:text-gray-100">
                                            {currencyClients.length}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                                        <span className="flex items-center gap-1.5">
                                            <PiBriefcaseDuotone /> Active Projects:
                                        </span>
                                        <span className="font-bold text-gray-900 dark:text-gray-100">
                                            {currencyProjects.length}
                                        </span>
                                    </div>
                                    <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                                        <span className="flex items-center gap-1.5">
                                            <PiReceiptDuotone /> Invoices Issued:
                                        </span>
                                        <span className="font-bold text-gray-900 dark:text-gray-100">
                                            {currencyInvoices.length}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Clients Pill List */}
                            <div className="pt-3 border-t border-gray-100 dark:border-gray-700">
                                <span className="text-[10px] uppercase font-bold text-gray-400 block mb-1.5">
                                    Associated Clients
                                </span>
                                {currencyClients.length > 0 ? (
                                    <div className="flex flex-wrap gap-1">
                                        {currencyClients.map((c) => (
                                            <Tag key={c.id} className="text-[11px] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700">
                                                {c.company_name || c.name}
                                            </Tag>
                                        ))}
                                    </div>
                                ) : (
                                    <span className="text-xs text-gray-400 italic">No clients assigned yet</span>
                                )}
                            </div>
                        </Card>
                    )
                })}
            </div>

            {/* Freelancer Multi-Currency Guide Card */}
            <Card className="border border-indigo-100 dark:border-indigo-900 bg-gradient-to-br from-indigo-50/50 via-white to-purple-50/30 dark:from-gray-800 dark:via-gray-800 dark:to-indigo-950/30 p-5">
                <h4 className="font-bold text-base text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-2">
                    <PiGlobeDuotone className="text-indigo-600 text-xl" /> Freelancer Multi-Currency Best Practices
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-gray-600 dark:text-gray-300 mt-3">
                    <div className="p-3 bg-white dark:bg-gray-850 rounded-lg border border-gray-100 dark:border-gray-700">
                        <strong className="block text-gray-900 dark:text-gray-100 mb-1">Client Preferred Currency</strong>
                        Each client profile locks their preferred billing denomination (e.g. US clients in USD, EU in EUR, UK in GBP, India in INR). This eliminates currency conversion confusion for clients.
                    </div>
                    <div className="p-3 bg-white dark:bg-gray-850 rounded-lg border border-gray-100 dark:border-gray-700">
                        <strong className="block text-gray-900 dark:text-gray-100 mb-1">Invoice Inheritance</strong>
                        When creating an invoice for a client, the currency is automatically defaulted to that client's currency, with custom tax rate formatting (e.g. 19% EU VAT or 18% GST).
                    </div>
                    <div className="p-3 bg-white dark:bg-gray-850 rounded-lg border border-gray-100 dark:border-gray-700">
                        <strong className="block text-gray-900 dark:text-gray-100 mb-1">Accurate Revenue Reporting</strong>
                        Revenues and outstanding receivables are kept cleanly separated by currency code, preventing distorted totals and FX rounding issues.
                    </div>
                </div>
            </Card>
        </div>
    )
}

export default Currencies
