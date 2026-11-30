import { useCallback, useEffect, useMemo, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import './App.css'

const availableTools = [
  { id: 'tavily_search', name: 'Web research', detail: 'Search the web for current information' },
  { id: 'weather_api', name: 'Weather', detail: 'Look up weather for a city' },
]

const workflowStages = [
  'Thinking through your request',
  'Researching the topic',
  'Analyzing findings',
  'Writing your report',
  'Polishing the response',
]
const API_BASE_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

const emptyAgent = {
  name: '',
  description: '',
  instructions: '',
  model: { provider: 'google', modelId: 'gemini-2.5-flash' },
  tools: [],
  status: 'active',
}

class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    credentials: 'include',
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  })
  const text = await response.text()
  let data = text

  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }

  if (!response.ok) {
    throw new ApiError(
      data?.message || (typeof data === 'string' && data) || `Request failed (${response.status})`,
      response.status,
    )
  }

  return data
}

async function fetchAgents() {
  const data = await apiRequest('/api/agents')
  return data.agents || []
}

function Icon({ name, size = 18 }) {
  const shared = {
    fill: 'none',
    height: size,
    stroke: 'currentColor',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    strokeWidth: 1.7,
    viewBox: '0 0 24 24',
    width: size,
    'aria-hidden': true,
  }

  const shapes = {
    grid: <><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></>,
    agents: <><path d="M12 3.5 19 7v5c0 4.1-2.8 7.1-7 8.5-4.2-1.4-7-4.4-7-8.5V7l7-3.5Z" /><path d="M9 12h.01M15 12h.01M9.5 15a4 4 0 0 0 5 0" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    chat: <><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.6 8.6 0 0 1-3.5-.7L4 20l1.2-3.5A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z" /><path d="M8.5 12h.01M12 12h.01M15.5 12h.01" /></>,
    edit: <><path d="m15 5 4 4M4 20l4.3-.9L19 8.4a2.1 2.1 0 0 0-3-3L5.3 16.1 4 20Z" /></>,
    trash: <><path d="M4.5 7h15M10 11v5M14 11v5M6.5 7l.8 13h9.4l.8-13M9 7V4h6v3" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m15.5 15.5 4.2 4.2" /></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
    check: <><path d="m5 12 4.5 4.5L19 7" /></>,
    spark: <><path d="m12 3 1.5 5.5L19 10l-5.5 1.5L12 17l-1.5-5.5L5 10l5.5-1.5L12 3Z" /><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" /></>,
    send: <><path d="m21 3-7.5 18-3.4-7.1L3 10.5 21 3Z" /><path d="M10.1 13.9 21 3" /></>,
    back: <><path d="M19 12H5M11 18l-6-6 6-6" /></>,
    lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3M12 14v3" /></>,
    clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7v5l3 2" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h5a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-5" /></>,
  }

  return <svg {...shared}>{shapes[name] || shapes.spark}</svg>
}

function App() {
  const [authState, setAuthState] = useState('checking')
  const [authMode, setAuthMode] = useState('login')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [logoutBusy, setLogoutBusy] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [agents, setAgents] = useState([])
  const [userName, setUserName] = useState('')
  const [screen, setScreen] = useState('overview')
  const [selectedAgent, setSelectedAgent] = useState(null)
  const [search, setSearch] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingAgent, setEditingAgent] = useState(null)
  const [form, setForm] = useState(emptyAgent)
  const [formError, setFormError] = useState('')
  const [savingAgent, setSavingAgent] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [messages, setMessages] = useState([])
  const [draftMessage, setDraftMessage] = useState('')
  const [sending, setSending] = useState(false)
  const [pendingTool, setPendingTool] = useState(null)
  const [approvingTool, setApprovingTool] = useState(false)
  const [chatError, setChatError] = useState('')

  const loadWorkspace = useCallback(async () => {
    try {
      setAgents(await fetchAgents())
      setAuthState('ready')
      return true
    } catch (error) {
      if (error.status === 401) {
        setAuthState('guest')
      } else {
        setAuthState('error')
        setAuthError(error.message)
      }
      return false
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchAgents()
      .then((nextAgents) => {
        if (!active) return
        setAgents(nextAgents)
        setAuthState('ready')
      })
      .catch((error) => {
        if (!active) return
        if (error.status === 401) {
          setAuthState('guest')
        } else {
          setAuthState('error')
          setAuthError(error.message)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const filteredAgents = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return agents
    return agents.filter((agent) =>
      `${agent.name} ${agent.description || ''}`.toLowerCase().includes(query),
    )
  }, [agents, search])

  async function submitAuth(event) {
    event.preventDefault()
    setAuthError('')
    setAuthBusy(true)
    const values = new FormData(event.currentTarget)
    const isRegister = authMode === 'register'
    const payload = {
      email: values.get('email'),
      password: values.get('password'),
    }
    if (isRegister) payload.name = values.get('name')

    try {
      const result = await apiRequest(
        isRegister ? '/auth/register/user' : '/auth/login',
        { method: 'POST', body: JSON.stringify(payload) },
      )
      setUserName(result?.user?.name || String(payload.email).split('@')[0])
      await loadWorkspace()
    } catch (error) {
      setAuthError(error.message)
    } finally {
      setAuthBusy(false)
    }
  }

  async function logout() {
    setLogoutError('')
    setLogoutBusy(true)
    try {
      await apiRequest('/auth/logout', { method: 'POST' })
      setAgents([])
      setUserName('')
      setSelectedAgent(null)
      setMessages([])
      setPendingTool(null)
      setScreen('overview')
      setAuthState('guest')
    } catch (error) {
      setLogoutError(error.message)
    } finally {
      setLogoutBusy(false)
    }
  }

  function openCreateEditor() {
    setEditingAgent(null)
    setForm({ ...emptyAgent, model: { ...emptyAgent.model }, tools: [] })
    setFormError('')
    setEditorOpen(true)
  }

  function openEditEditor(agent) {
    setEditingAgent(agent)
    setForm({
      name: agent.name || '',
      description: agent.description || '',
      instructions: agent.instructions || '',
      model: { provider: agent.model?.provider || 'google', modelId: agent.model?.modelId || 'gemini-2.5-flash' },
      tools: (agent.tools || []).map((tool) => ({ toolId: tool.toolId, enabled: tool.enabled !== false })),
      status: agent.status || 'draft',
    })
    setFormError('')
    setEditorOpen(true)
  }

  async function saveAgent(event) {
    event.preventDefault()
    setFormError('')
    setSavingAgent(true)
    try {
      const result = await apiRequest(
        editingAgent ? `/api/agents/${editingAgent._id}` : '/api/agents',
        { method: editingAgent ? 'PATCH' : 'POST', body: JSON.stringify(form) },
      )
      if (editingAgent) {
        setAgents((current) => current.map((agent) => agent._id === result.agent._id ? result.agent : agent))
        if (selectedAgent?._id === result.agent._id) setSelectedAgent(result.agent)
      } else {
        setAgents((current) => [result.agent, ...current])
      }
      setEditorOpen(false)
    } catch (error) {
      setFormError(error.message)
    } finally {
      setSavingAgent(false)
    }
  }

  async function deleteAgent() {
    if (!deleteTarget) return
    try {
      await apiRequest(`/api/agents/${deleteTarget._id}`, { method: 'DELETE' })
      setAgents((current) => current.filter((agent) => agent._id !== deleteTarget._id))
      if (selectedAgent?._id === deleteTarget._id) {
        setSelectedAgent(null)
        setScreen('agents')
      }
      setDeleteTarget(null)
    } catch (error) {
      setDeleteTarget(null)
      window.alert(error.message)
    }
  }

  function openChat(agent) {
    setSelectedAgent(agent)
    setMessages([])
    setPendingTool(null)
    setChatError('')
    setScreen('chat')
  }

  async function sendMessage(event) {
    event.preventDefault()
    const message = draftMessage.trim()
    if (!message || !selectedAgent || sending || pendingTool) return

    setDraftMessage('')
    setChatError('')
    setMessages((current) => [...current, { role: 'user', content: message }])
    setSending(true)
    try {
      const result = await apiRequest(`/message/agent/${selectedAgent._id}`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      })
      if (result?.tool) {
        setMessages((current) => [...current, { role: 'assistant', content: result.message }])
        setPendingTool({ name: result.tool })
      } else {
        setMessages((current) => [...current, {
          role: 'assistant',
          content: result?.message || 'The agent did not return a response.',
        }])
      }
    } catch (error) {
      setChatError(error.message)
    } finally {
      setSending(false)
    }
  }

  async function approveTool() {
    if (!pendingTool || !selectedAgent || approvingTool) return
    setApprovingTool(true)
    setChatError('')
    try {
      const result = await apiRequest(`/resume-agent/${selectedAgent._id}`, {
        method: 'POST',
        body: JSON.stringify({ value: 'approve' }),
      })
      setMessages((current) => [...current, {
        role: 'assistant',
        content: result?.message || 'The agent finished the approved action.',
      }])
      setPendingTool(null)
    } catch (error) {
      setChatError(error.message)
    } finally {
      setApprovingTool(false)
    }
  }

  if (authState !== 'ready') {
    return (
      <main className="auth-page">
        <div className="auth-orbit orbit-one" />
        <div className="auth-orbit orbit-two" />
        <a className="brand auth-brand" href="/" aria-label="Orchestra AI home">
          <span className="brand-symbol"><Icon name="spark" size={20} /></span>
          <span>Orchestra<span className="brand-period"> AI</span></span>
        </a>
        {authState === 'checking' ? (
          <div className="auth-loading"><span className="loading-spinner" />Connecting to your workspace</div>
        ) : (
          <div className="auth-layout">
            <section className="auth-intro">
              <span className="overline"><span className="overline-line" />YOUR AI WORKSPACE</span>
              <h1>Good ideas deserve <em>great agents.</em></h1>
              <p>Build a team of focused AI agents, give them the right tools, and get to work.</p>
              <div className="auth-proof">
                <span className="proof-avatars"><i>A</i><i>✳</i><i>⌘</i></span>
                <span>One workspace. A world of possibility.</span>
              </div>
            </section>
            <section className="auth-card">
              <div className="auth-card-heading">
                <span className="auth-card-icon"><Icon name="lock" size={18} /></span>
                <div>
                  <h2>{authMode === 'login' ? 'Welcome back' : 'Create your workspace'}</h2>
                  <p>{authMode === 'login' ? 'Sign in to pick up where you left off.' : 'Set up your account to get started.'}</p>
                </div>
              </div>
              {authError && <p className="form-alert" role="alert">{authError}</p>}
              <form className="auth-form" onSubmit={submitAuth}>
                {authMode === 'register' && (
                  <label>
                    <span>Your name</span>
                    <input name="name" type="text" placeholder="Alex Morgan" autoComplete="name" required />
                  </label>
                )}
                <label>
                  <span>Email address</span>
                  <input name="email" type="email" placeholder="you@company.com" autoComplete="email" required />
                </label>
                <label>
                  <span>Password</span>
                  <input name="password" type="password" placeholder="At least 8 characters" autoComplete={authMode === 'login' ? 'current-password' : 'new-password'} minLength={8} required />
                </label>
                <button className="button button-dark auth-submit" type="submit" disabled={authBusy}>
                  {authBusy ? 'One moment…' : authMode === 'login' ? 'Sign in' : 'Create account'}
                  {!authBusy && <Icon name="arrow" size={17} />}
                </button>
              </form>
              <p className="auth-switch">
                {authMode === 'login' ? 'New to Orchestra AI?' : 'Already have an account?'}
                <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setAuthError('') }}>
                  {authMode === 'login' ? 'Create an account' : 'Sign in'}
                </button>
              </p>
              {authState === 'error' && (
                <button className="text-button auth-retry" type="button" onClick={() => { setAuthState('checking'); setAuthError(''); loadWorkspace() }}>Retry connection</button>
              )}
            </section>
          </div>
        )}
        <p className="auth-footnote"><Icon name="lock" size={13} /> Private by design <span>·</span> Your agents are only visible to you</p>
      </main>
    )
  }

  const displayName = userName || 'Your workspace'
  const initials = displayName.slice(0, 1).toUpperCase()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand sidebar-brand" href="/" aria-label="Orchestra AI home">
          <span className="brand-symbol"><Icon name="spark" size={19} /></span>
          <span>Orchestra<span className="brand-period"> AI</span></span>
        </a>
        <div className="workspace-picker">
          <div className="workspace-avatar">{initials}</div>
          <span className="workspace-label"><strong>{displayName}</strong><small>Personal workspace</small></span>
          <span className="workspace-chevron">⌄</span>
        </div>
        <p className="nav-caption">WORKSPACE</p>
        <nav className="main-nav" aria-label="Main navigation">
          <button className={screen === 'overview' ? 'nav-item active' : 'nav-item'} onClick={() => setScreen('overview')}>
            <Icon name="grid" /> Overview
          </button>
          <button className={screen === 'agents' || screen === 'chat' ? 'nav-item active' : 'nav-item'} onClick={() => setScreen('agents')}>
            <Icon name="agents" /> My agents <span className="nav-count">{agents.length}</span>
          </button>
        </nav>
        <div className="sidebar-agents-heading">
          <p className="nav-caption">YOUR AGENTS</p>
          <button className="icon-button sidebar-add" type="button" aria-label="Create agent" onClick={openCreateEditor}><Icon name="plus" size={17} /></button>
        </div>
        <div className="sidebar-agent-list">
          {agents.slice(0, 6).map((agent, index) => (
            <button className={screen === 'chat' && selectedAgent?._id === agent._id ? 'sidebar-agent selected' : 'sidebar-agent'} key={agent._id} onClick={() => openChat(agent)}>
              <span className={`agent-mini-icon hue-${index % 5}`}>{agent.name?.slice(0, 1).toUpperCase()}</span>
              <span>{agent.name}</span>
              <span className={`mini-status ${agent.status || 'draft'}`} />
            </button>
          ))}
          {agents.length === 0 && <p className="sidebar-empty">Your agents will show up here.</p>}
          {agents.length > 6 && <button className="sidebar-more" onClick={() => setScreen('agents')}>View all {agents.length} agents</button>}
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <div className="tip-icon"><Icon name="spark" size={17} /></div>
            <strong>A little goes a long way.</strong>
            <p>Clear instructions help your agent do its best work.</p>
            <button type="button" onClick={openCreateEditor}>Create an agent <Icon name="arrow" size={14} /></button>
          </div>
          <div className="sidebar-footer">
            <span className="profile-dot">{initials}</span>
            <span><strong>{displayName}</strong><small>Free plan</small></span>
            <span className="footer-dots">···</span>
          </div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumbs">
            <span>Workspace</span><span className="breadcrumb-slash">/</span>
            <strong>{screen === 'overview' ? 'Overview' : screen === 'agents' ? 'My agents' : selectedAgent?.name || 'Chat'}</strong>
          </div>
          <div className="topbar-right">
            <span className="connection-indicator"><i /> All systems operational</span>
            <span className="topbar-divider" />
            {logoutError && <span className="logout-error" role="alert">{logoutError}</span>}
            <button className="logout-button" type="button" onClick={logout} disabled={logoutBusy} title="Log out" aria-label="Log out">
              <Icon name="logout" size={16} /><span>{logoutBusy ? 'Signing out…' : 'Log out'}</span>
            </button>
            <button className="help-button" type="button" title="Create a new agent" onClick={openCreateEditor}><Icon name="plus" size={17} /> New agent</button>
          </div>
        </header>

        {screen === 'overview' && (
          <div className="content overview-content">
            <section className="welcome-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-dash" /> YOUR COMMAND CENTER</div>
                <h1>Make room for <em>what's next.</em></h1>
                <p>Your agents are ready when you are. Give them a task and see where it takes you.</p>
              </div>
              <button className="button button-dark" type="button" onClick={openCreateEditor}><Icon name="plus" size={17} /> Build an agent</button>
            </section>

            <section className="stats-row" aria-label="Workspace summary">
              <div className="stat-card">
                <span className="stat-icon stat-violet"><Icon name="agents" size={18} /></span>
                <div><span className="stat-label">Total agents</span><strong>{agents.length.toString().padStart(2, '0')}</strong></div>
                <span className="stat-foot">In your workspace</span>
              </div>
              <div className="stat-card">
                <span className="stat-icon stat-green"><Icon name="spark" size={18} /></span>
                <div><span className="stat-label">Ready to work</span><strong>{agents.filter((agent) => agent.status === 'active').length.toString().padStart(2, '0')}</strong></div>
                <span className="stat-foot">Active agents</span>
              </div>
              <div className="stat-card stat-note-card">
                <div className="stat-note-art"><span>✳</span><i /><i /><i /></div>
                <div><span className="stat-label">A thought for today</span><strong className="stat-note">Start with one small task.</strong></div>
                <span className="stat-foot">Good things build from there.</span>
              </div>
            </section>

            <section className="agent-section">
              <div className="section-heading">
                <div><span className="eyebrow">YOUR TEAM</span><h2>{agents.length ? 'Meet your agents' : 'Make your first agent'}</h2></div>
                {agents.length > 0 && <button className="text-button" type="button" onClick={() => setScreen('agents')}>View all <Icon name="arrow" size={15} /></button>}
              </div>
              {agents.length ? (
                <div className="agent-grid">
                  {agents.map((agent, index) => (
                    <AgentCard key={agent._id} agent={agent} index={index} onChat={openChat} onEdit={openEditEditor} onDelete={setDeleteTarget} />
                  ))}
                </div>
              ) : (
                <div className="empty-state">
                  <div className="empty-art"><span className="empty-spark">✳</span><span className="empty-orbit" /><span className="empty-orbit orbit-inner" /></div>
                  <div><h3>A fresh start, full of potential.</h3><p>Create a focused AI agent with its own instructions and tools. You can always change it later.</p></div>
                  <button className="button button-dark" type="button" onClick={openCreateEditor}><Icon name="plus" size={17} /> Create your first agent</button>
                </div>
              )}
            </section>
            <div className="content-footer"><span>Made for curious minds.</span><span>Orchestra AI workspace <i /> Private and secure</span></div>
          </div>
        )}

        {screen === 'agents' && (
          <div className="content agents-content">
            <section className="page-heading-row">
              <div>
                <div className="eyebrow"><span className="eyebrow-dash" /> YOUR WORKSPACE</div>
                <h1>My <em>agents.</em></h1>
                <p>Focused helpers, each with a job to do.</p>
              </div>
              <button className="button button-dark" type="button" onClick={openCreateEditor}><Icon name="plus" size={17} /> Create agent</button>
            </section>
            <div className="agent-toolbar">
              <span>{agents.length} {agents.length === 1 ? 'agent' : 'agents'}</span>
              <label className="search-field"><Icon name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find an agent" aria-label="Find an agent" /></label>
            </div>
            {filteredAgents.length ? (
              <div className="agent-grid agent-grid-large">
                {filteredAgents.map((agent, index) => (
                  <AgentCard key={agent._id} agent={agent} index={index} onChat={openChat} onEdit={openEditEditor} onDelete={setDeleteTarget} />
                ))}
              </div>
            ) : (
              <div className="empty-state empty-search">
                <div className="empty-art"><Icon name="search" size={25} /></div>
                <div><h3>{agents.length ? 'No agents found.' : 'Your team starts here.'}</h3><p>{agents.length ? 'Try another name or clear your search.' : 'Create your first agent and give it a clear, focused role.'}</p></div>
                {agents.length === 0 && <button className="button button-dark" type="button" onClick={openCreateEditor}><Icon name="plus" size={17} /> Create an agent</button>}
              </div>
            )}
          </div>
        )}

        {screen === 'chat' && selectedAgent && (
          <section className="chat-screen">
            <div className="chat-heading">
              <button className="back-button" type="button" onClick={() => setScreen('agents')}><Icon name="back" size={17} /> All agents</button>
              <div className="chat-agent-title">
                <span className={`agent-avatar hue-${agents.findIndex((agent) => agent._id === selectedAgent._id) % 5}`}><Icon name="spark" size={20} /></span>
                <div><h1>{selectedAgent.name}</h1><p><i className={`mini-status ${selectedAgent.status || 'draft'}`} /> {selectedAgent.status === 'active' ? 'Ready to help' : `${selectedAgent.status || 'draft'} agent`}<span>·</span>{selectedAgent.tools?.filter((tool) => tool.enabled !== false).length || 0} tools enabled</p></div>
              </div>
              <button className="icon-button chat-edit-button" type="button" aria-label="Edit agent" onClick={() => openEditEditor(selectedAgent)}><Icon name="edit" size={17} /></button>
            </div>
            <div className="chat-thread">
              {messages.length === 0 ? (
                <div className="chat-welcome">
                  <div className={`chat-welcome-icon hue-${agents.findIndex((agent) => agent._id === selectedAgent._id) % 5}`}><Icon name="spark" size={25} /></div>
                  <span className="eyebrow">YOUR CONVERSATION STARTS HERE</span>
                  <h2>Hi, I'm {selectedAgent.name}.</h2>
                  <p>{selectedAgent.description || 'I’m ready to help. What would you like to work on?'}</p>
                  <span className="suggestion-label">A good place to start</span>
                  <button className="suggestion-chip" type="button" onClick={() => setDraftMessage(`What can you help me with?`)}>“What can you help me with?” <Icon name="arrow" size={14} /></button>
                </div>
              ) : (
                <div className="message-list" aria-live="polite">
                  {messages.map((message, index) => (
                    <div className={`message-row ${message.role}`} key={`${message.role}-${index}`}>
                      {message.role === 'assistant' && <span className="message-avatar"><Icon name="spark" size={14} /></span>}
                      <div className={`message-bubble ${message.role === 'assistant' ? 'markdown-bubble' : ''}`}>
                        {message.role === 'assistant' && <span className="message-author">{selectedAgent.name}</span>}
                        {message.role === 'assistant'
                          ? <ReactMarkdown>{message.content}</ReactMarkdown>
                          : <p>{message.content}</p>}
                      </div>
                    </div>
                  ))}
                  {sending && <div className="message-row assistant"><span className="message-avatar"><Icon name="spark" size={14} /></span><div className="message-bubble"><ThinkingIndicator /></div></div>}
                  {pendingTool && (
                    <div className="approval-card">
                      <span className="approval-icon"><Icon name="lock" size={17} /></span>
                      <div className="approval-copy"><strong>Permission needed</strong><p>{selectedAgent.name} wants to use <b>{pendingTool.name === 'tavily_search' ? 'Web research' : pendingTool.name.replaceAll('_', ' ')}</b> to continue. You can review this request before it runs.</p></div>
                      <button className="button button-dark approval-button" type="button" onClick={approveTool} disabled={approvingTool}>{approvingTool ? 'Continuing…' : 'Approve & continue'} {!approvingTool && <Icon name="arrow" size={15} />}</button>
                    </div>
                  )}
                  {approvingTool && <div className="message-row assistant"><span className="message-avatar"><Icon name="spark" size={14} /></span><div className="message-bubble"><ThinkingIndicator startAt={1} /></div></div>}
                  {chatError && <p className="chat-error" role="alert">{chatError}</p>}
                </div>
              )}
            </div>
            <form className="composer" onSubmit={sendMessage}>
              <textarea value={draftMessage} onChange={(event) => setDraftMessage(event.target.value)} placeholder={pendingTool ? 'Approve the requested tool to continue…' : `Message ${selectedAgent.name}…`} aria-label={`Message ${selectedAgent.name}`} rows={1} disabled={Boolean(pendingTool)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); event.currentTarget.form.requestSubmit() } }} />
              <div className="composer-bottom"><span><Icon name="lock" size={13} /> Only you and this agent can see this conversation</span><button className="send-button" type="submit" aria-label="Send message" disabled={!draftMessage.trim() || sending || Boolean(pendingTool)}><Icon name="send" size={17} /></button></div>
            </form>
          </section>
        )}
      </main>

      {editorOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditorOpen(false) }}>
          <section className="editor-modal" role="dialog" aria-modal="true" aria-labelledby="editor-title">
            <div className="modal-heading">
              <div><span className="eyebrow">{editingAgent ? 'REFINE YOUR TEAM' : 'GIVE AN IDEA A JOB'}</span><h2 id="editor-title">{editingAgent ? 'Edit your agent' : 'Create an agent'}</h2><p>A little context goes a long way.</p></div>
              <button className="modal-close" type="button" aria-label="Close" onClick={() => setEditorOpen(false)}>×</button>
            </div>
            {formError && <p className="form-alert" role="alert">{formError}</p>}
            <form className="agent-form" onSubmit={saveAgent}>
              <label><span>Agent name <b>*</b></span><input value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Research companion" required maxLength={70} /></label>
              <label><span>Short description</span><input value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="What should this agent help with?" maxLength={180} /></label>
              <label><span>Instructions <b>*</b></span><textarea value={form.instructions} onChange={(event) => setForm((current) => ({ ...current, instructions: event.target.value }))} placeholder="Describe the agent's role, how it should work, and what a good answer looks like." required rows={5} /></label>
              <div className="form-columns">
                <label><span>Model provider</span><select value={form.model.provider} onChange={(event) => setForm((current) => ({ ...current, model: { ...current.model, provider: event.target.value } }))}><option value="google">Google</option><option value="openai">OpenAI</option><option value="groq">Groq</option><option value="openrouter">OpenRouter</option></select></label>
                <label><span>Model ID</span><input value={form.model.modelId} onChange={(event) => setForm((current) => ({ ...current, model: { ...current.model, modelId: event.target.value } }))} placeholder="gemini-2.5-flash" required /></label>
              </div>
              <fieldset className="tool-options">
                <legend>Give your agent tools <span>Optional</span></legend>
                {availableTools.map((tool) => {
                  const enabled = form.tools.some((item) => item.toolId === tool.id && item.enabled !== false)
                  return (
                    <label className="tool-option" key={tool.id}>
                      <span className="tool-checkbox"><input type="checkbox" checked={enabled} onChange={(event) => setForm((current) => ({
                        ...current,
                        tools: event.target.checked
                          ? [...current.tools.filter((item) => item.toolId !== tool.id), { toolId: tool.id, enabled: true }]
                          : current.tools.filter((item) => item.toolId !== tool.id),
                      }))} /><i><Icon name="check" size={13} /></i></span>
                      <span className="tool-option-copy"><strong>{tool.name}</strong><small>{tool.detail}</small></span>
                      <span className={enabled ? 'tool-state enabled' : 'tool-state'}>{enabled ? 'On' : 'Off'}</span>
                    </label>
                  )
                })}
              </fieldset>
              <label className="status-field"><span>Status</span><select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}><option value="active">Active — ready to work</option><option value="draft">Draft — still a work in progress</option><option value="paused">Paused — take a break</option></select></label>
              <div className="modal-actions"><button className="button button-light" type="button" onClick={() => setEditorOpen(false)}>Cancel</button><button className="button button-dark" type="submit" disabled={savingAgent}>{savingAgent ? 'Saving…' : editingAgent ? 'Save changes' : 'Create agent'} {!savingAgent && <Icon name="arrow" size={16} />}</button></div>
            </form>
          </section>
        </div>
      )}

      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDeleteTarget(null) }}>
          <section className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="delete-title">
            <span className="confirm-icon"><Icon name="trash" size={21} /></span>
            <h2 id="delete-title">Delete {deleteTarget.name}?</h2>
            <p>This agent will be removed from your workspace. This action can't be undone.</p>
            <div className="modal-actions"><button className="button button-light" type="button" onClick={() => setDeleteTarget(null)}>Keep agent</button><button className="button button-danger" type="button" onClick={deleteAgent}>Delete agent</button></div>
          </section>
        </div>
      )}
    </div>
  )
}

function ThinkingIndicator({ startAt = 0 }) {
  const [stageIndex, setStageIndex] = useState(startAt)

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStageIndex((current) => Math.min(current + 1, workflowStages.length - 1))
    }, 2200)

    return () => {
      window.clearInterval(timer)
    }
  }, [])

  return (
    <div className="thinking-indicator" role="status" aria-live="polite">
      <span className="thinking-dots" aria-hidden="true"><i /><i /><i /></span>
      <span>{workflowStages[stageIndex]}…</span>
    </div>
  )
}

function AgentCard({ agent, index, onChat, onEdit, onDelete }) {
  const enabledTools = agent.tools?.filter((tool) => tool.enabled !== false) || []

  return (
    <article className="agent-card">
      <div className="agent-card-top">
        <span className={`agent-avatar hue-${index % 5}`}><Icon name="spark" size={20} /></span>
        <span className={`status-tag ${agent.status || 'draft'}`}><i />{agent.status || 'draft'}</span>
        <div className="card-menu">
          <button className="icon-button" type="button" aria-label={`Edit ${agent.name}`} onClick={() => onEdit(agent)}><Icon name="edit" size={16} /></button>
          <button className="icon-button delete-icon" type="button" aria-label={`Delete ${agent.name}`} onClick={() => onDelete(agent)}><Icon name="trash" size={16} /></button>
        </div>
      </div>
      <h3>{agent.name}</h3>
      <p className="agent-description">{agent.description || 'A focused AI agent, ready to help you get things done.'}</p>
      <div className="agent-card-meta">
        <span><Icon name="spark" size={14} /> {enabledTools.length ? `${enabledTools.length} ${enabledTools.length === 1 ? 'tool' : 'tools'}` : 'No tools added'}</span>
        <span><Icon name="clock" size={14} /> {agent.updatedAt ? new Date(agent.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now'}</span>
      </div>
      <button className="agent-open-button" type="button" onClick={() => onChat(agent)}>Start a conversation <Icon name="arrow" size={16} /></button>
    </article>
  )
}

export default App
