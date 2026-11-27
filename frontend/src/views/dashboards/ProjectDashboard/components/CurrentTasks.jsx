/* eslint-disable react-refresh/only-export-components */
import { useState, useEffect } from 'react'
import Card from '@/components/ui/Card'
import Button from '@/components/ui/Button'
import Tag from '@/components/ui/Tag'
import classNames from '@/utils/classNames'
import isLastChild from '@/utils/isLastChild'
import { TbCircleCheck, TbCircleCheckFilled, TbCalendar } from 'react-icons/tb'
import dayjs from 'dayjs'
import { Link } from 'react-router'

export const labelClass = {
    'In Progress': 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    Completed: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    Pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    High: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    Medium: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    Low: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
}

const CurrentTasks = ({ data = [] }) => {
    const [tasks, setTasks] = useState(data)

    useEffect(() => {
        setTasks(data)
    }, [data])

    const handleChange = (taskId) => {
        const newTasks = structuredClone(tasks).map((task) => {
            if (task.id === taskId) {
                task.checked = !task.checked
            }
            return task
        })
        setTasks(newTasks)
    }

    return (
        <Card>
            <div className="flex items-center justify-between">
                <h4>Current tasks</h4>
                <Link to="/projects">
                    <Button asElement="div" size="sm">
                        All deliverables
                    </Button>
                </Link>
            </div>
            <div className="mt-4">
                {tasks.length === 0 ? (
                    <div className="py-12 text-center text-xs text-gray-400">
                        No tasks yet. Create a project to track deliverables.
                    </div>
                ) : (
                    tasks.map((task, index) => (
                        <div
                            key={task.id}
                            className={classNames(
                                'flex items-center justify-between py-3 border-gray-200 dark:border-gray-700',
                                !isLastChild(tasks, index) && 'border-b',
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <button
                                    className="text-2xl cursor-pointer"
                                    role="button"
                                    type="button"
                                    onClick={() => handleChange(task.id)}
                                >
                                    {task.checked ? (
                                        <TbCircleCheckFilled className="text-primary-600" />
                                    ) : (
                                        <TbCircleCheck className="hover:text-primary-600 text-gray-400" />
                                    )}
                                </button>
                                <div>
                                    <div
                                        className={classNames(
                                            'font-semibold text-sm mb-0.5 text-gray-900 dark:text-gray-100',
                                            task.checked && 'line-through opacity-50',
                                        )}
                                    >
                                        {task.name}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-gray-400">
                                        <div className="flex items-center gap-1">
                                            <TbCalendar className="text-sm" />
                                            {task.dueDate
                                                ? dayjs(task.dueDate).format('MMMM DD')
                                                : '-'}
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <Tag className={`text-xs ${task.priority ? labelClass[task.priority] : ''}`}>
                                    {task.priority}
                                </Tag>
                            </div>
                        </div>
                    ))
                )}
            </div>
        </Card>
    )
}

export default CurrentTasks
