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
    'In Progress': 'bg-sky-200 dark:bg-sky-900/40 dark:text-sky-300',
    Completed: 'bg-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-300',
    Pending: 'bg-amber-200 dark:bg-amber-900/40 dark:text-amber-300',
    High: 'bg-red-200 dark:bg-red-900/40 dark:text-red-300',
    Medium: 'bg-orange-200 dark:bg-orange-900/40 dark:text-orange-300',
    Low: 'bg-purple-200 dark:bg-purple-900/40 dark:text-purple-300',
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
                {tasks.map((task, index) => (
                    <div
                        key={task.id}
                        className={classNames(
                            'flex items-center justify-between py-4 border-gray-200 dark:border-gray-600',
                            !isLastChild(tasks, index) && 'border-b',
                        )}
                    >
                        <div className="flex items-center gap-4">
                            <button
                                className="text-[26px] cursor-pointer"
                                role="button"
                                type="button"
                                onClick={() => handleChange(task.id)}
                            >
                                {task.checked ? (
                                    <TbCircleCheckFilled className="text-primary-600" />
                                ) : (
                                    <TbCircleCheck className="hover:text-primary-600" />
                                )}
                            </button>
                            <div>
                                <div
                                    className={classNames(
                                        'heading-text font-bold mb-1',
                                        task.checked &&
                                            'line-through opacity-50',
                                    )}
                                >
                                    {task.name}
                                </div>
                                <div className="flex items-center gap-2 text-xs text-gray-500">
                                    <div className="flex items-center gap-1">
                                        <TbCalendar className="text-lg" />
                                        {task.dueDate
                                            ? dayjs(task.dueDate).format(
                                                  'MMMM DD',
                                              )
                                            : '-'}
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div>
                            <Tag
                                className={`mr-2 rtl:ml-2 mb-2 ${
                                    task.priority
                                        ? labelClass[task.priority]
                                        : ''
                                }`}
                            >
                                {task.priority}
                            </Tag>
                        </div>
                    </div>
                ))}
            </div>
        </Card>
    )
}

export default CurrentTasks
