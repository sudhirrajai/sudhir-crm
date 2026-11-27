import { useState, useEffect } from 'react'
import Loading from '@/components/shared/Loading'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import ProjectOverview from '@/views/dashboards/ProjectDashboard/components/ProjectOverview'
import Schedule from '@/views/dashboards/ProjectDashboard/components/Schedule'
import UpcomingSchedule from '@/views/dashboards/ProjectDashboard/components/UpcomingSchedule'
import CurrentTasks from '@/views/dashboards/ProjectDashboard/components/CurrentTasks'
import RecentActivity from '@/views/dashboards/ProjectDashboard/components/RecentActivity'
import TaskOverview from '@/views/dashboards/ProjectDashboard/components/TaskOverview'
import { apiGetDashboard, apiMarkInvoicePaid } from '@/services/CrmService'
import { Link } from 'react-router'
import {
    PiCheckCircleBold,
    PiClockBold,
    PiArrowUpRightBold,
    PiPlusBold,
} from 'react-icons/pi'

const Home = () => {
    const [data, setData] = useState(null)
    const [isLoading, setIsLoading] = useState(true)

    const fetchDashboard = async () => {
        try {
            setIsLoading(true)
            const resp = await apiGetDashboard()
            setData(resp)
        } catch (err) {
            console.error('Failed to load dashboard:', err)
        } finally {
            setIsLoading(false)
        }
    }

    useEffect(() => {
        fetchDashboard()
    }, [])

    const handleQuickMarkPaid = async (id) => {
        try {
            await apiMarkInvoicePaid(id)
            fetchDashboard()
        } catch (err) {
            console.error(err)
        }
    }

    return (
        <Loading loading={isLoading}>
            {data && (
                <div className="flex flex-col gap-6">
                    {/* Exact Template Project Dashboard: Section 1 (Overview + Schedule + Upcoming Schedule) */}
                    <div className="flex flex-col xl:flex-row gap-4">
                        <div className="flex flex-col gap-4 flex-1 xl:max-w-[calc(100%-350px)]">
                            <ProjectOverview data={data.projectOverview} />
                            <Schedule data={data.schedule} />
                        </div>
                        <div className="xl:w-[350px]">
                            <UpcomingSchedule />
                        </div>
                    </div>

                    {/* Exact Template Project Dashboard: Section 2 (Current Tasks + Recent Activity + Task Overview) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                        <div className="md:col-span-1 xl:col-span-1 order-1">
                            <CurrentTasks data={data.currentTasks} />
                        </div>
                        <div className="md:col-span-1 xl:col-span-1 order-2 xl:order-3">
                            <RecentActivity data={data.recentActivity} />
                        </div>
                        <div className="md:col-span-2 xl:col-span-1 order-3 xl:order-2">
                            <TaskOverview data={data.taskOverview} />
                        </div>
                    </div>

                    {/* Client-Wise Currency Settlement Hub */}
                    <Card>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 mb-4">
                            <div>
                                <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                    Client-Wise Currency Settlements
                                </h4>
                                <p className="text-xs text-gray-400 mt-0.5">
                                    Track revenue settled or pending across client currencies (USD, EUR, GBP, INR, CAD, AUD)
                                </p>
                            </div>
                            <Link
                                to="/currencies"
                                className="text-xs text-primary-600 font-semibold hover:underline flex items-center gap-1 mt-2 sm:mt-0"
                            >
                                Multi-Currency Details <PiArrowUpRightBold />
                            </Link>
                        </div>

                        {(!data.revenue_by_currency?.length && !data.outstanding_by_currency?.length) ? (
                            <div className="py-8 text-center text-xs text-gray-400">
                                No currency transactions recorded yet. Once you issue and settle invoices for your clients, their local currency totals will appear here.
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                                {(data.revenue_by_currency || []).map((rev) => (
                                    <div
                                        key={`paid-${rev.currency_code}`}
                                        className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-800/40"
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                                                {rev.currency_code} Settled
                                            </span>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-200/80 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-300 font-black">
                                                {rev.currency_symbol} Paid
                                            </span>
                                        </div>
                                        <div className="text-xl font-bold text-gray-900 dark:text-gray-100">
                                            {rev.currency_symbol}{Number(rev.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </div>
                                        <div className="text-[11px] text-emerald-600 mt-1 flex items-center gap-1">
                                            <PiCheckCircleBold /> Cleared in client currency
                                        </div>
                                    </div>
                                ))}

                                {(data.outstanding_by_currency || []).map((out) => (
                                    <div
                                        key={`out-${out.currency_code}`}
                                        className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-100 dark:border-amber-800/40"
                                    >
                                        <div className="flex items-center justify-between mb-1.5">
                                            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                                                {out.currency_code} Pending
                                            </span>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-300 font-black">
                                                {out.currency_symbol} Due
                                            </span>
                                        </div>
                                        <div className="text-xl font-bold text-gray-900 dark:text-gray-100">
                                            {out.currency_symbol}{Number(out.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </div>
                                        <div className="text-[11px] text-amber-600 mt-1 flex items-center gap-1">
                                            <PiClockBold /> Awaiting client wire
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>

                    {/* Recent Client Invoices */}
                    <Card>
                        <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-gray-700 mb-3">
                            <div>
                                <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm">
                                    Recent Client Invoices
                                </h4>
                                <p className="text-xs text-gray-400">
                                    Latest invoices issued to clients
                                </p>
                            </div>
                            <Link to="/invoices">
                                <Button size="xs" variant="default" className="flex items-center gap-1">
                                    <PiPlusBold /> New Invoice
                                </Button>
                            </Link>
                        </div>

                        {(!data.recent_invoices || data.recent_invoices.length === 0) ? (
                            <div className="py-8 text-center text-xs text-gray-400">
                                No invoices created yet. Go to <Link to="/invoices" className="text-primary-600 font-semibold underline">Invoices</Link> to issue your first invoice.
                            </div>
                        ) : (
                            <div className="divide-y divide-gray-100 dark:divide-gray-800">
                                {data.recent_invoices.map((inv) => (
                                    <div key={inv.id} className="py-3 flex items-center justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-bold text-sm text-gray-900 dark:text-gray-100">
                                                    {inv.invoice_number}
                                                </span>
                                                <span
                                                    className={`text-[10px] font-bold px-2 py-0.5 rounded capitalize ${
                                                        inv.status === 'paid'
                                                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                                                            : inv.status === 'overdue'
                                                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                                                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                                                    }`}
                                                >
                                                    {inv.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-0.5">
                                                {inv.client?.company_name || inv.client?.name} • Due: {new Date(inv.due_date).toLocaleDateString()}
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-bold text-sm text-gray-900 dark:text-gray-100">
                                                {inv.currency_symbol}{Number(inv.total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                            </div>
                                            <div className="text-[11px] text-gray-400">
                                                {inv.currency_code}
                                            </div>
                                            {inv.status !== 'paid' && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleQuickMarkPaid(inv.id)}
                                                    className="text-[11px] text-emerald-600 hover:text-emerald-700 font-semibold underline mt-0.5"
                                                >
                                                    Mark Paid
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>
            )}
        </Loading>
    )
}

export default Home
