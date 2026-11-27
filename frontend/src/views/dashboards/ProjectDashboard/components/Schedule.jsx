import { useState, useMemo, useEffect } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import GanttChart from '@/components/shared/GanttChart'
import getStartEndDateForProject from '@/components/shared/GanttChart/getStartEndDateForProject'
import { Link } from 'react-router'
import { PiPlusBold } from 'react-icons/pi'

const colorsMap = {
    overallDesign: '#fbbf24',
    design: '#fdba74',
    overallDevelopment: '#6ee7b7',
    development: '#7dd3fc',
}

const Schedule = ({ data = [] }) => {
    const formattedData = useMemo(() => {
        return (data || []).map((t) => ({
            ...t,
            start: t.start instanceof Date ? t.start : new Date(t.start),
            end: t.end instanceof Date ? t.end : new Date(t.end),
        }))
    }, [data])

    const [tasks, setTasks] = useState(formattedData)

    useEffect(() => {
        setTasks(formattedData)
    }, [formattedData])

    const handleTaskChange = (task) => {
        let newTasks = tasks.map((t) => (t.id === task.id ? task : t))
        if (task.project) {
            const [start, end] = getStartEndDateForProject(
                newTasks,
                task.project,
            )
            const project =
                newTasks[newTasks.findIndex((t) => t.id === task.project)]
            if (
                project &&
                (project.start.getTime() !== start.getTime() ||
                    project.end.getTime() !== end.getTime())
            ) {
                const changedProject = { ...project, start, end }
                newTasks = newTasks.map((t) =>
                    t.id === task.project ? changedProject : t,
                )
            }
        }
        setTasks(newTasks)
    }

    const handleProgressChange = async (task) => {
        setTasks(tasks.map((t) => (t.id === task.id ? task : t)))
    }

    const handleExpanderClick = (task) => {
        setTasks(tasks.map((t) => (t.id === task.id ? task : t)))
    }

    return (
        <Card>
            <div className="flex items-center justify-between">
                <h4>Schedule</h4>
                <Link to="/projects">
                    <Button size="xs" variant="default" className="flex items-center gap-1">
                        <PiPlusBold /> Add Project
                    </Button>
                </Link>
            </div>
            <div className="mt-4 overflow-x-auto">
                {tasks.length > 0 ? (
                    <GanttChart
                        tasks={tasks}
                        colorsMap={colorsMap}
                        onDateChange={handleTaskChange}
                        onProgressChange={handleProgressChange}
                        onExpanderClick={handleExpanderClick}
                    />
                ) : (
                    <div className="py-14 text-center text-xs text-gray-400 bg-gray-50/60 dark:bg-gray-800/40 rounded-xl border border-dashed border-gray-200 dark:border-gray-700">
                        No scheduled deliverables yet. Create a project to view the Gantt chart timeline.
                    </div>
                )}
            </div>
        </Card>
    )
}

export default Schedule
