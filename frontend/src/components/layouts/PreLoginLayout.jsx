import authRoute from '@/configs/routes.config/authRoute'
import { useLocation } from 'react-router'

const PreLoginLayout = ({ children }) => {
    return (
        <div className="auth-page min-h-screen">
            {children}
        </div>
    )
}

export default PreLoginLayout
