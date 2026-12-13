import { useState, useEffect } from 'react'
import {
    apiGetAiSettings,
    apiUpdateAiSettings,
    apiTestAiConnection,
    apiGetTrackerSettings,
    apiConnectTracker,
    apiSyncAllTracker,
} from '@/services/CrmService'
import PicaSelect from '@/components/ui/PicaSelect'
import {
    PiSparkleFill,
    PiLightningFill,
    PiCheckCircleFill,
    PiXCircleFill,
    PiEyeBold,
    PiEyeSlashBold,
    PiArrowSquareOutBold,
    PiCpuBold,
} from 'react-icons/pi'

const GEMINI_MODELS = [
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (Recommended · Fast & Reliable)' },
    { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash Lite (Ultra-Fast & High Availability)' },
    { value: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (Deep Architecture & Reasoning)' },
    { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Experimental / High Demand)' },
    { value: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro (Legacy Stable)' },
    { value: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash (Legacy Fast)' },
]

const GROQ_MODELS = [
    { value: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B (Recommended · Fast & Clean Output)' },
    { value: 'openai/gpt-oss-120b', label: 'OpenAI GPT-OSS 120B (Deep Reasoning)' },
    { value: 'openai/gpt-oss-20b', label: 'OpenAI GPT-OSS 20B (Fast Reasoning)' },
    { value: 'allam-2-7b', label: 'ALLaM 2 7B (Lightweight)' },
]

const Settings = () => {
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [saveSuccess, setSaveSuccess] = useState(false)

    // Form state
    const [provider, setProvider] = useState('gemini')
    const [geminiKey, setGeminiKey] = useState('')
    const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash')
    const [groqKey, setGroqKey] = useState('')
    const [groqModel, setGroqModel] = useState('qwen/qwen3.8-27b')
    const [customInstructions, setCustomInstructions] = useState('')

    // Key visibility toggles
    const [showGeminiKey, setShowGeminiKey] = useState(false)
    const [showGroqKey, setShowGroqKey] = useState(false)

    // Test connection states
    const [testingGemini, setTestingGemini] = useState(false)
    const [geminiTestResult, setGeminiTestResult] = useState(null)
    const [testingGroq, setTestingGroq] = useState(false)
    const [groqTestResult, setGroqTestResult] = useState(null)

    // Project Tracker Integration state
    const [trackerUrl, setTrackerUrl] = useState('https://tracker.vmcore.in')
    const [trackerEmail, setTrackerEmail] = useState('')
    const [trackerPassword, setTrackerPassword] = useState('')
    const [showTrackerPassword, setShowTrackerPassword] = useState(false)
    const [trackerConnected, setTrackerConnected] = useState(false)
    const [connectingTracker, setConnectingTracker] = useState(false)
    const [syncingTracker, setSyncingTracker] = useState(false)
    const [trackerStatus, setTrackerStatus] = useState(null)

    useEffect(() => {
        loadSettings()
    }, [])

    const loadSettings = async () => {
        try {
            setLoading(true)
            const [resp, trackerResp] = await Promise.all([
                apiGetAiSettings(),
                apiGetTrackerSettings().catch(() => null),
            ])
            if (resp) {
                setProvider(resp.ai_provider || 'gemini')
                setGeminiKey(resp.gemini_api_key || '')
                const rawGeminiModel = resp.gemini_model || 'gemini-3.8-flash'
                setGeminiModel(rawGeminiModel === 'gemini-2.0-flash' ? 'gemini-3.8-flash' : rawGeminiModel)
                setGroqKey(resp.groq_api_key || '')
                setGroqModel(resp.groq_model || 'qwen/qwen3.8-27b')
                setCustomInstructions(resp.ai_custom_instructions || '')
            }
            if (trackerResp) {
                setTrackerUrl(trackerResp.tracker_url || 'https://tracker.vmcore.in')
                setTrackerEmail(trackerResp.tracker_email || trackerResp.email || '')
                setTrackerConnected(Boolean(trackerResp.connected))
            }
        } catch (err) {
            console.error('Failed to load settings', err)
        } finally {
            setLoading(false)
        }
    }

    const handleConnectTracker = async () => {
        if (!trackerUrl || !trackerEmail || !trackerPassword) {
            setTrackerStatus({ success: false, message: 'Please fill Tracker URL, Email, and Password.' })
            return
        }
        try {
            setConnectingTracker(true)
            setTrackerStatus(null)
            const res = await apiConnectTracker({
                tracker_url: trackerUrl,
                email: trackerEmail,
                password: trackerPassword,
            })
            setTrackerConnected(true)
            setTrackerPassword('')
            setTrackerStatus({
                success: true,
                message: res?.message || 'Connected to Project Tracker successfully.',
            })
        } catch (err) {
            setTrackerStatus({
                success: false,
                message: err?.response?.data?.message || 'Failed to connect to Project Tracker.',
            })
        } finally {
            setConnectingTracker(false)
        }
    }

    const handleSyncAllTracker = async () => {
        try {
            setSyncingTracker(true)
            setTrackerStatus(null)
            const res = await apiSyncAllTracker()
            const errSuffix = res?.errors?.length ? ` (${res.errors.length} warning(s))` : ''
            setTrackerStatus({
                success: true,
                message: (res?.message || 'Synced clients and projects.') + errSuffix,
            })
        } catch (err) {
            setTrackerStatus({
                success: false,
                message: err?.response?.data?.message || 'Sync failed.',
            })
        } finally {
            setSyncingTracker(false)
        }
    }

    const handleSave = async (e) => {
        e?.preventDefault()
        try {
            setSaving(true)
            setSaveSuccess(false)
            await apiUpdateAiSettings({
                ai_provider: provider,
                gemini_api_key: geminiKey,
                gemini_model: geminiModel,
                groq_api_key: groqKey,
                groq_model: groqModel,
                ai_custom_instructions: customInstructions,
            })
            setSaveSuccess(true)
            setTimeout(() => setSaveSuccess(false), 3500)
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Failed to save settings')
        } finally {
            setSaving(false)
        }
    }

    const handleTestGemini = async () => {
        try {
            setTestingGemini(true)
            setGeminiTestResult(null)
            const resp = await apiTestAiConnection({
                provider: 'gemini',
                api_key: geminiKey,
                model: geminiModel,
            })
            setGeminiTestResult(resp)
        } catch (err) {
            setGeminiTestResult({
                success: false,
                message: err?.response?.data?.message || err?.message || 'Connection test failed',
            })
        } finally {
            setTestingGemini(false)
        }
    }

    const handleTestGroq = async () => {
        try {
            setTestingGroq(true)
            setGroqTestResult(null)
            const resp = await apiTestAiConnection({
                provider: 'groq',
                api_key: groqKey,
                model: groqModel,
            })
            setGroqTestResult(resp)
        } catch (err) {
            setGroqTestResult({
                success: false,
                message: err?.response?.data?.message || err?.message || 'Connection test failed',
            })
        } finally {
            setTestingGroq(false)
        }
    }

    if (loading) {
        return (
            <div style={{ padding: 'var(--s-10)', textAlign: 'center' }}>
                <div className="spinner" style={{ margin: '0 auto var(--s-3)' }} />
                <p className="t-sm t-3">Loading settings…</p>
            </div>
        )
    }

    return (
        <div>
            {/* Pica Page Head */}
            <div className="page-head">
                <div>
                    <h1>Settings &amp; AI Configuration</h1>
                    <p className="lede">
                        Manage your AI Agent keys (Google Gemini &amp; Groq), model parameters, and document generation preferences.
                    </p>
                </div>
                <div className="page-actions">
                    <button
                        type="button"
                        className="btn btn--primary"
                        disabled={saving}
                        onClick={handleSave}
                    >
                        {saving ? 'Saving…' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {saveSuccess && (
                <div
                    style={{
                        padding: '0.75rem 1rem',
                        borderRadius: 'var(--r-md, 12px)',
                        backgroundColor: 'rgba(16, 185, 129, 0.12)',
                        border: '1px solid rgba(16, 185, 129, 0.35)',
                        color: '#10B981',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.5rem',
                        marginBottom: 'var(--s-4)',
                        fontSize: '0.9rem',
                        fontWeight: 600,
                    }}
                >
                    <PiCheckCircleFill style={{ width: '1.25rem', height: '1.25rem' }} />
                    Settings saved successfully! Your AI Document Copilot is ready to use.
                </div>
            )}

            <form onSubmit={handleSave}>
                <div className="grid">
                    {/* Active Provider Card */}
                    <section className="card span-12" aria-labelledby="providerTitle">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title" id="providerTitle">Active AI Provider</h2>
                                <p className="card-sub">Choose which AI engine powers your BRD and Document Creator.</p>
                            </div>
                        </div>

                        <div className="row gap-4 wrap mt-4">
                            {/* Gemini Option */}
                            <div
                                onClick={() => setProvider('gemini')}
                                style={{
                                    flex: '1 1 280px',
                                    padding: '1.25rem',
                                    borderRadius: 'var(--r-md, 14px)',
                                    border: provider === 'gemini' ? '2px solid var(--yellow, #f2ff3a)' : '1px solid var(--surface-3)',
                                    backgroundColor: provider === 'gemini' ? 'var(--surface-2)' : 'var(--surface)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    position: 'relative',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <PiSparkleFill style={{ width: '1.35rem', height: '1.35rem', color: 'var(--blue, #1f7bff)' }} />
                                        <strong style={{ fontSize: '1.05rem', color: 'var(--text)' }}>Google Gemini</strong>
                                    </div>
                                    <input
                                        type="radio"
                                        name="ai_provider"
                                        checked={provider === 'gemini'}
                                        onChange={() => setProvider('gemini')}
                                    />
                                </div>
                                <p className="t-sm t-2 mb-2">
                                    High-capacity reasoning and document generation powered by Google's Gemini 2.5 Flash &amp; Pro models.
                                </p>
                                <span className="badge" style={{ backgroundColor: 'var(--surface-3)', color: 'var(--text-2)' }}>
                                    Default Provider
                                </span>
                            </div>

                            {/* Groq Option */}
                            <div
                                onClick={() => setProvider('groq')}
                                style={{
                                    flex: '1 1 280px',
                                    padding: '1.25rem',
                                    borderRadius: 'var(--r-md, 14px)',
                                    border: provider === 'groq' ? '2px solid var(--yellow, #f2ff3a)' : '1px solid var(--surface-3)',
                                    backgroundColor: provider === 'groq' ? 'var(--surface-2)' : 'var(--surface)',
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    position: 'relative',
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <PiLightningFill style={{ width: '1.35rem', height: '1.35rem', color: '#F59E0B' }} />
                                        <strong style={{ fontSize: '1.05rem', color: 'var(--text)' }}>Groq Cloud</strong>
                                    </div>
                                    <input
                                        type="radio"
                                        name="ai_provider"
                                        checked={provider === 'groq'}
                                        onChange={() => setProvider('groq')}
                                    />
                                </div>
                                <p className="t-sm t-2 mb-2">
                                    Ultra-fast LPU inference running Meta Llama 3.3 70B and Mixtral for instantaneous document generation.
                                </p>
                                <span className="badge" style={{ backgroundColor: 'var(--surface-3)', color: 'var(--text-2)' }}>
                                    Ultra-Fast Speed (500+ T/s)
                                </span>
                            </div>
                        </div>
                    </section>

                    {/* Google Gemini Card */}
                    <section className="card span-6 xl-12" aria-labelledby="geminiTitle">
                        <div className="card-head">
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                    <PiSparkleFill style={{ color: 'var(--blue)' }} />
                                    <h2 className="card-title" id="geminiTitle">Google Gemini API</h2>
                                </div>
                                <p className="card-sub">
                                    Official Google AI API keys for Gemini models.
                                </p>
                            </div>
                            <a
                                href="https://aistudio.google.com/app/apikey"
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn--sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                            >
                                Get API Key <PiArrowSquareOutBold />
                            </a>
                        </div>

                        <div className="field mt-4">
                            <label className="label">Gemini API Key</label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type={showGeminiKey ? 'text' : 'password'}
                                    className="control"
                                    value={geminiKey}
                                    onChange={(e) => setGeminiKey(e.target.value)}
                                    placeholder="AIzaSy..."
                                    style={{ paddingRight: '2.5rem' }}
                                />
                                <button
                                    type="button"
                                    style={{
                                        position: 'absolute',
                                        right: '0.5rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        color: 'var(--text-3)',
                                    }}
                                    onClick={() => setShowGeminiKey(!showGeminiKey)}
                                >
                                    {showGeminiKey ? <PiEyeSlashBold /> : <PiEyeBold />}
                                </button>
                            </div>
                            <small className="t-3 mt-1 d-block">
                                Key is securely encrypted and stored locally in your database.
                            </small>
                        </div>

                        <div className="field mt-4">
                            <label className="label">Default Gemini Model</label>
                            <PicaSelect
                                value={geminiModel}
                                onChange={(e) => setGeminiModel(e.target.value)}
                                options={GEMINI_MODELS}
                            />
                            <div className="mt-2">
                                <input
                                    type="text"
                                    className="control t-xs"
                                    value={geminiModel}
                                    onChange={(e) => setGeminiModel(e.target.value)}
                                    placeholder="or custom model name, e.g. models/gemini-3.8-flash"
                                    style={{ fontSize: '0.82rem', padding: '0.45rem 0.65rem' }}
                                />
                                <small className="t-3 mt-1 d-block" style={{ fontSize: '0.75rem' }}>
                                    Target model ID for Google AI Interactions API (e.g. <code>gemini-3.8-flash</code> or <code>models/gemini-3.8-flash</code>)
                                </small>
                            </div>
                        </div>

                        <div className="mt-4 row gap-3">
                            <button
                                type="button"
                                className="btn btn--sm"
                                disabled={testingGemini || !geminiKey}
                                onClick={handleTestGemini}
                            >
                                <PiCpuBold /> {testingGemini ? 'Testing…' : 'Test Gemini Connection'}
                            </button>
                        </div>

                        {geminiTestResult && (
                            <div
                                style={{
                                    marginTop: 'var(--s-3)',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: 'var(--r-xs, 6px)',
                                    fontSize: '0.84rem',
                                    backgroundColor: geminiTestResult.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                    color: geminiTestResult.success ? '#10B981' : '#EF4444',
                                    border: `1px solid ${geminiTestResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                }}
                            >
                                {geminiTestResult.success ? <PiCheckCircleFill /> : <PiXCircleFill />}
                                <span>{geminiTestResult.message}</span>
                            </div>
                        )}
                    </section>

                    {/* Groq Card */}
                    <section className="card span-6 xl-12" aria-labelledby="groqTitle">
                        <div className="card-head">
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                    <PiLightningFill style={{ color: '#F59E0B' }} />
                                    <h2 className="card-title" id="groqTitle">Groq Cloud API</h2>
                                </div>
                                <p className="card-sub">
                                    Ultra-fast LPU inference (https://groq.com)
                                </p>
                            </div>
                            <a
                                href="https://console.groq.com/keys"
                                target="_blank"
                                rel="noreferrer"
                                className="btn btn--sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
                            >
                                Get API Key <PiArrowSquareOutBold />
                            </a>
                        </div>

                        <div className="field mt-4">
                            <label className="label">Groq API Key</label>
                            <div style={{ position: 'relative' }}>
                                <input
                                    type={showGroqKey ? 'text' : 'password'}
                                    className="control"
                                    value={groqKey}
                                    onChange={(e) => setGroqKey(e.target.value)}
                                    placeholder="gsk_..."
                                    style={{ paddingRight: '2.5rem' }}
                                />
                                <button
                                    type="button"
                                    style={{
                                        position: 'absolute',
                                        right: '0.5rem',
                                        top: '50%',
                                        transform: 'translateY(-50%)',
                                        background: 'none',
                                        border: 'none',
                                        cursor: 'pointer',
                                        color: 'var(--text-3)',
                                    }}
                                    onClick={() => setShowGroqKey(!showGroqKey)}
                                >
                                    {showGroqKey ? <PiEyeSlashBold /> : <PiEyeBold />}
                                </button>
                            </div>
                            <small className="t-3 mt-1 d-block">
                                Works with free-tier and developer keys from Groq console.
                            </small>
                        </div>

                        <div className="field mt-4">
                            <label className="label">Default Groq Model</label>
                            <PicaSelect
                                value={groqModel}
                                onChange={(e) => setGroqModel(e.target.value)}
                                options={GROQ_MODELS}
                            />
                        </div>

                        <div className="mt-4 row gap-3">
                            <button
                                type="button"
                                className="btn btn--sm"
                                disabled={testingGroq || !groqKey}
                                onClick={handleTestGroq}
                            >
                                <PiCpuBold /> {testingGroq ? 'Testing…' : 'Test Groq Connection'}
                            </button>
                        </div>

                        {groqTestResult && (
                            <div
                                style={{
                                    marginTop: 'var(--s-3)',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: 'var(--r-xs, 6px)',
                                    fontSize: '0.84rem',
                                    backgroundColor: groqTestResult.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                    color: groqTestResult.success ? '#10B981' : '#EF4444',
                                    border: `1px solid ${groqTestResult.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                }}
                            >
                                {groqTestResult.success ? <PiCheckCircleFill /> : <PiXCircleFill />}
                                <span>{groqTestResult.message}</span>
                            </div>
                        )}
                    </section>

                    {/* Custom System Prompt Instructions */}
                    <section className="card span-12" aria-labelledby="customTitle">
                        <div className="card-head">
                            <div>
                                <h2 className="card-title" id="customTitle">Custom AI Agent Instructions (Optional)</h2>
                                <p className="card-sub">
                                    Provide global instructions or personal studio rules that the AI will follow whenever generating documents.
                                </p>
                            </div>
                        </div>

                        <div className="field mt-4">
                            <textarea
                                className="control"
                                rows={4}
                                value={customInstructions}
                                onChange={(e) => setCustomInstructions(e.target.value)}
                                placeholder="e.g. Always include payment milestones (50% upfront, 30% beta, 20% release). Our studio name is Freelancer Studio. Assume standard hourly rate is $60/hr. Include architecture diagrams and risk matrices for technical proposals."
                            />
                        </div>

                        <div className="form-actions mt-4">
                            <button
                                type="button"
                                className="btn btn--primary"
                                disabled={saving}
                                onClick={handleSave}
                            >
                                {saving ? 'Saving…' : 'Save All Preferences'}
                            </button>
                        </div>
                    </section>

                    {/* Project Tracker Integration (tracker.vmcore.in) */}
                    <section className="card span-12" aria-labelledby="trackerTitle">
                        <div className="card-head">
                            <div>
                                <div className="row gap-2" style={{ alignItems: 'center' }}>
                                    <h2 className="card-title" id="trackerTitle">
                                        Project Tracker Integration (tracker.vmcore.in)
                                    </h2>
                                    {trackerConnected && (
                                        <span className="pill" style={{ background: 'rgba(16, 185, 129, 0.14)', color: '#10B981' }}>
                                            Connected
                                        </span>
                                    )}
                                </div>
                                <p className="card-sub">
                                    Auto-sync CRM clients &amp; projects to your external Task Tracker and manage Kanban boards, comments, @mentions, and attachments directly inside project details &amp; client portal.
                                </p>
                            </div>
                        </div>

                        <div className="form-grid mt-4">
                            <div className="field span-4">
                                <label className="label">Tracker API Base URL</label>
                                <input
                                    type="url"
                                    className="control"
                                    value={trackerUrl}
                                    onChange={(e) => setTrackerUrl(e.target.value)}
                                    placeholder="https://tracker.vmcore.in"
                                />
                            </div>
                            <div className="field span-4">
                                <label className="label">Admin Email on Tracker</label>
                                <input
                                    type="email"
                                    className="control"
                                    value={trackerEmail}
                                    onChange={(e) => setTrackerEmail(e.target.value)}
                                    placeholder="admin@vmcore.in"
                                />
                            </div>
                            <div className="field span-4">
                                <label className="label">Admin Password</label>
                                <div style={{ position: 'relative' }}>
                                    <input
                                        type={showTrackerPassword ? 'text' : 'password'}
                                        className="control"
                                        value={trackerPassword}
                                        onChange={(e) => setTrackerPassword(e.target.value)}
                                        placeholder={trackerConnected ? 'Enter password to reconnect' : 'Enter password'}
                                        style={{ paddingRight: '2.5rem' }}
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowTrackerPassword(!showTrackerPassword)}
                                        style={{
                                            position: 'absolute',
                                            right: '0.65rem',
                                            top: '50%',
                                            transform: 'translateY(-50%)',
                                            background: 'none',
                                            border: 'none',
                                            color: 'var(--text-3)',
                                            cursor: 'pointer',
                                        }}
                                    >
                                        {showTrackerPassword ? <PiEyeSlashBold /> : <PiEyeBold />}
                                    </button>
                                </div>
                            </div>
                        </div>

                        <div className="mt-4 row gap-3" style={{ flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn btn--primary btn--sm"
                                disabled={connectingTracker}
                                onClick={handleConnectTracker}
                            >
                                <PiLightningFill /> {connectingTracker ? 'Connecting…' : trackerConnected ? 'Reconnect & Save' : 'Connect Tracker'}
                            </button>
                            <button
                                type="button"
                                className="btn btn--sm"
                                disabled={syncingTracker || !trackerConnected}
                                onClick={handleSyncAllTracker}
                            >
                                {syncingTracker ? 'Syncing…' : 'Sync All Clients & Projects'}
                            </button>
                        </div>

                        {trackerStatus && (
                            <div
                                style={{
                                    marginTop: 'var(--s-3)',
                                    padding: '0.65rem 0.85rem',
                                    borderRadius: 'var(--r-xs, 6px)',
                                    fontSize: '0.84rem',
                                    backgroundColor: trackerStatus.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                    color: trackerStatus.success ? '#10B981' : '#EF4444',
                                    border: `1px solid ${trackerStatus.success ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.45rem',
                                }}
                            >
                                {trackerStatus.success ? <PiCheckCircleFill /> : <PiXCircleFill />}
                                <span>{trackerStatus.message}</span>
                            </div>
                        )}
                    </section>
                </div>
            </form>
        </div>
    )
}

export default Settings
