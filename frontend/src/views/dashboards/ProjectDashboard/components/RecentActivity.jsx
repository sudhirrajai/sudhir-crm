import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import ScrollBar from '@/components/ui/ScrollBar'
import Timeline from '@/components/ui/Timeline'
import { ActivityAvatar, ActivityEvent } from '@/components/view/Activity'
import isEmpty from 'lodash/isEmpty'
import { Link } from 'react-router'

const RecentActivity = ({ data = [] }) => {
    return (
        <Card>
            <div className="flex sm:flex-row flex-col md:items-center justify-between mb-6 gap-4">
                <h4>Recent activity</h4>
                <Link to="/invoices">
                    <Button size="sm">View all</Button>
                </Link>
            </div>
            <div className="mt-4">
                <ScrollBar className="max-h-[390px]">
                    {isEmpty(data) ? (
                        <div className="py-14 text-center text-xs text-gray-400">
                            No recent activity. Activities will be recorded as invoices and projects are created.
                        </div>
                    ) : (
                        <Timeline>
                            {data.map((event, index) => (
                                <Timeline.Item
                                    key={event.type + index}
                                    media={<ActivityAvatar data={event} />}
                                >
                                    <div className="mt-1">
                                        <ActivityEvent compact data={event} />
                                    </div>
                                </Timeline.Item>
                            ))}
                        </Timeline>
                    )}
                </ScrollBar>
            </div>
        </Card>
    )
}

export default RecentActivity
