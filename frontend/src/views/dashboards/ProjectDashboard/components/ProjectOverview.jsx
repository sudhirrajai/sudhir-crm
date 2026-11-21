import Button from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import classNames from '@/utils/classNames'
import { Link } from 'react-router'
import { TbProgressBolt, TbCopyCheck, TbArrowDownToArc } from 'react-icons/tb'

const StatisticCard = ({ title, className, icon, value }) => {
    return (
        <div
            className={classNames(
                'rounded-2xl p-4 flex flex-col justify-center',
                className,
            )}
        >
            <div className="flex justify-between items-center relative">
                <div>
                    <div className="mb-4 text-gray-900 font-bold">{title}</div>
                    <h1 className="mb-1 text-gray-900">{value}</h1>
                </div>
                <div
                    className={
                        'flex items-center justify-center min-h-12 min-w-12 max-h-12 max-w-12 bg-gray-900 text-white rounded-full text-2xl'
                    }
                >
                    {icon}
                </div>
            </div>
        </div>
    )
}

const ProjectOverview = ({ data }) => {
    return (
        <Card>
            <div className="flex items-center justify-between">
                <h4>Overview</h4>
                <Link to="/projects">
                    <Button asElement="div" size="sm">
                        All projects
                    </Button>
                </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl mt-4">
                <StatisticCard
                    title="Ongoing project"
                    className="bg-sky-100 dark:bg-sky-900/40"
                    value={data?.ongoingProject || 0}
                    icon={<TbProgressBolt />}
                />
                <StatisticCard
                    title="Project completed"
                    className="bg-emerald-100 dark:bg-emerald-900/40"
                    value={data?.projectCompleted || 0}
                    icon={<TbCopyCheck />}
                />
                <StatisticCard
                    title="Upcoming project"
                    className="bg-purple-100 dark:bg-purple-900/40"
                    value={data?.upcomingProject || 0}
                    icon={<TbArrowDownToArc />}
                />
            </div>
        </Card>
    )
}

export default ProjectOverview
