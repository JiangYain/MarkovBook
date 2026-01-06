import React, { useState, useEffect, useRef } from 'react'
import './SettingsModal.css'
import { User, Palette, Zap, X, Upload, Info } from 'lucide-react'
import { useI18n } from '../utils/i18n'
import { getDifyApiKey, getDifyBaseUrl, setDifyApiKey, setDifyBaseUrl, testDifyConnection } from '../utils/dify'
import { getMarkovBaseUrl, getMarkovApiKey, setMarkovBaseUrl, setMarkovApiKey, testMarkovConnection } from '../utils/markovImage'
import LanguageSelector from './LanguageSelector'
import Tooltip from './Tooltip'

const ProfileSettings = ({ avatar, onAvatarChange, username, onUsernameChange, language, onLanguageChange }) => {
  const { t } = useI18n()
  const fileInputRef = useRef(null)

  const handlePick = () => fileInputRef.current?.click()
  const handleFile = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => onAvatarChange?.(ev.target.result)
    reader.readAsDataURL(file)
  }

  return (
    <div className="settings-panel">
      <h1 className="panel-title">{t('settings.profile')}</h1>
      <div className="panel-section">
        <div className="profile-row">
          <div className="avatar-large">
            {avatar ? <img src={avatar} alt="Avatar" /> : <User size={32} />}
          </div>
          <div className="avatar-actions">
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFile} style={{ display: 'none' }} />
            <button className="btn" onClick={handlePick}>
              <Upload size={14}/> {t('settings.upload')}
            </button>
            {avatar && (
              <button className="btn btn-ghost" onClick={() => onAvatarChange?.(null)}>
                <X size={14}/> {t('settings.remove')}
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="panel-section">
        <div className="form-row">
          <div className="form-item">
            <label className="label">{t('settings.display_name')}</label>
            <input
              className="input"
              value={username || ''}
              onChange={(e)=> onUsernameChange?.(e.target.value)}
              placeholder={t('settings.placeholders.your_name')}
            />
          </div>
          <div className="form-item">
            <div className="label-with-tooltip">
              <label className="label">{t('settings.language')}</label>
              <Tooltip
                content={t('settings.lang_hint')}
                placement="top"
                delay={300}
              >
                <div className="info-icon">
                  <Info size={14} />
                </div>
              </Tooltip>
            </div>
            <LanguageSelector
              value={language || 'zh-CN'}
              onChange={onLanguageChange}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

const AppearanceSettings = ({ hoverPreview, onHoverPreviewChange, showFileExtensions, onShowFileExtensionsChange, dynamicCursorGuide, onDynamicCursorGuideChange }) => {
  const { t } = useI18n()
  return (
    <div className="settings-panel">
      <h1 className="panel-title">{t('settings.appearance')}</h1>
      <div className="panel-section">
        <div className="switch-item">
          <div className="switch-label">
            <p className="switch-title">{t('settings.appearance_enable_hover_preview') || 'Enable Hover Preview'}</p>
            <p className="switch-description">{t('settings.appearance_hover_preview_desc') || 'Show a preview of Markdown files when hovering in the sidebar.'}</p>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={hoverPreview}
              onChange={(e) => onHoverPreviewChange?.(e.target.checked)}
            />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="switch-item">
          <div className="switch-label">
            <p className="switch-title">{t('settings.appearance_show_extensions') || 'Show File Extensions'}</p>
            <p className="switch-description">{t('settings.appearance_show_extensions_desc') || 'Display file extensions like .md or .excalidraw in the sidebar.'}</p>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={showFileExtensions}
              onChange={(e) => onShowFileExtensionsChange?.(e.target.checked)}
            />
            <span className="slider round"></span>
          </label>
        </div>
        <div className="switch-item">
          <div className="switch-label">
            <p className="switch-title">{t('settings.appearance_dynamic_cursor_guide') || '动态虚线指向（分屏）'}</p>
            <p className="switch-description">{t('settings.appearance_dynamic_cursor_guide_desc') || '在分屏模式下，从编辑器光标指向预览的动态虚线与曲线。'}</p>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={!!dynamicCursorGuide}
              onChange={(e) => onDynamicCursorGuideChange?.(e.target.checked)}
            />
            <span className="slider round"></span>
          </label>
        </div>
      </div>
    </div>
  )
}

const IntegrationsSettings = () => {
  const { t } = useI18n()
  const [difyBaseUrl, setBaseUrl] = useState(() => getDifyBaseUrl())
  const [difyApiKey, setApiKey] = useState(() => getDifyApiKey())
  const [apiVisible, setApiVisible] = useState(false)
  const [connStatus, setConnStatus] = useState('')
  // Markov Image
  const [markovBaseUrl, setMarkovBase] = useState(() => getMarkovBaseUrl())
  const [markovApiKey, setMarkovKey] = useState(() => getMarkovApiKey())
  const [markovApiVisible, setMarkovApiVisible] = useState(false)
  const [markovConnStatus, setMarkovConnStatus] = useState('')

  return (
    <div className="settings-panel">
      <h1 className="panel-title">{t('settings.integrations')}</h1>
      <div className="panel-section">
        <h2 className="section-title">{t('settings.dify.title')}</h2>
        <div className="form-item">
          <label className="label">{t('settings.dify.base_url')}</label>
          <input
            className="input"
            placeholder={t('settings.placeholders.base_url')}
            value={difyBaseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            onBlur={() => setDifyBaseUrl(difyBaseUrl.trim())}
          />
        </div>
        <div className="form-item">
          <label className="label">{t('settings.dify.api_key')}</label>
          <div className="input-group">
            <input
              className="input"
              type={apiVisible ? 'text' : 'password'}
              placeholder="sk-..."
              value={difyApiKey}
              onChange={(e) => setApiKey(e.target.value)}
              onBlur={() => setDifyApiKey(difyApiKey.trim())}
            />
            <button className="btn btn-ghost" onClick={() => setApiVisible((v) => !v)}>
              {apiVisible ? t('settings.dify.hide') : t('settings.dify.show')}
            </button>
          </div>
          <p className="hint">{t('settings.dify.stored_hint')}</p>
        </div>
        <div className="form-item">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              className="btn"
              onClick={async () => {
                setDifyBaseUrl(difyBaseUrl.trim())
                setDifyApiKey(difyApiKey.trim())
                const r = await testDifyConnection(difyBaseUrl.trim(), difyApiKey.trim())
                setConnStatus(r.ok ? 'success' : `error:${r.error || 'Unknown Error'}`)
              }}
            >
              {t('settings.dify.test_connection')}
            </button>
            {connStatus && (
              <span className={`connection-status ${connStatus.startsWith('success') ? 'success' : 'error'}`}>
                {connStatus.startsWith('success')
                  ? t('settings.dify.connection_success')
                  : t('settings.dify.connection_failed', { msg: (connStatus.split(':')[1] || '').trim() })}
              </span>
            )}
          </div>
        </div>
      </div>
      <div className="panel-section">
        <h2 className="section-title">Markov 图像生成</h2>
        <div className="form-item">
          <label className="label">Base URL</label>
          <input
            className="input"
            placeholder="https://api.tu-zi.com/v1"
            value={markovBaseUrl}
            onChange={(e) => setMarkovBase(e.target.value)}
            onBlur={() => setMarkovBaseUrl(markovBaseUrl.trim())}
          />
        </div>
        <div className="form-item">
          <label className="label">API Key</label>
          <div className="input-group">
            <input
              className="input"
              type={markovApiVisible ? 'text' : 'password'}
              placeholder="sk-..."
              value={markovApiKey}
              onChange={(e) => setMarkovKey(e.target.value)}
              onBlur={() => setMarkovApiKey(markovApiKey.trim())}
            />
            <button className="btn btn-ghost" onClick={() => setMarkovApiVisible((v) => !v)}>
              {markovApiVisible ? t('settings.dify.hide') : t('settings.dify.show')}
            </button>
          </div>
        </div>
        <div className="form-item">
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            <button
              className="btn"
              onClick={async () => {
                setMarkovBaseUrl(markovBaseUrl.trim())
                setMarkovApiKey(markovApiKey.trim())
                const r = await testMarkovConnection(markovBaseUrl.trim(), markovApiKey.trim())
                setMarkovConnStatus(r.ok ? 'success' : `error:${r.error || 'Unknown Error'}`)
              }}
            >
              测试连接
            </button>
            {markovConnStatus && (
              <span className={`connection-status ${markovConnStatus.startsWith('success') ? 'success' : 'error'}`}>
                {markovConnStatus.startsWith('success') ? '连接成功' : `连接失败：${(markovConnStatus.split(':')[1] || '').trim()}`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

const SettingsModal = ({ isOpen, onClose, ...props }) => {
  const {
    avatar, onAvatarChange,
    language, onLanguageChange,
    username, onUsernameChange,
    hoverPreview, onHoverPreviewChange,
    showFileExtensions, onShowFileExtensionsChange,
    dynamicCursorGuide, onDynamicCursorGuideChange,
  } = props

  const [activeCategory, setActiveCategory] = useState('profile')
  const modalRef = useRef(null)
  const { t } = useI18n()

  useEffect(() => {
    const handleEsc = (event) => { if (event.key === 'Escape') onClose() }
    if (isOpen) document.addEventListener('keydown', handleEsc)
    return () => document.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

  if (!isOpen) return null

  const handleOverlayClick = (e) => { if (e.target === e.currentTarget) onClose() }

  const renderContent = () => {
    switch (activeCategory) {
      case 'profile':
        return (
          <ProfileSettings
            avatar={avatar}
            onAvatarChange={onAvatarChange}
            username={username}
            onUsernameChange={onUsernameChange}
            language={language}
            onLanguageChange={onLanguageChange}
          />
        )
      case 'appearance':
        return (
          <AppearanceSettings
            hoverPreview={hoverPreview}
            onHoverPreviewChange={onHoverPreviewChange}
            showFileExtensions={showFileExtensions}
            onShowFileExtensionsChange={onShowFileExtensionsChange}
            dynamicCursorGuide={dynamicCursorGuide}
            onDynamicCursorGuideChange={onDynamicCursorGuideChange}
          />
        )
      case 'integrations':
        return <IntegrationsSettings />
      default:
        return <div>—</div>
    }
  }

  return (
    <div className="settings-modal-overlay" onClick={handleOverlayClick}>
      <div className="settings-modal" ref={modalRef}>
        <button
          className="close-button"
          onClick={onClose}
          aria-label={t('main.close') || 'Close'}
          title={'ESC'}
        >
          <X size={16} />
        </button>
        <div className="settings-sidebar">
          <div className="sidebar-section">
            <p className="section-title">{t('settings.user_settings')}</p>
            <button
              className={`sidebar-item ${activeCategory === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveCategory('profile')}
            >
              <User size={16} />
              <span>{t('settings.profile')}</span>
            </button>
            <button
              className={`sidebar-item ${activeCategory === 'integrations' ? 'active' : ''}`}
              onClick={() => setActiveCategory('integrations')}
            >
              <Zap size={16} />
              <span>{t('settings.integrations')}</span>
            </button>
          </div>
          <div className="sidebar-section">
            <p className="section-title">{t('settings.app_settings')}</p>
            <button
              className={`sidebar-item ${activeCategory === 'appearance' ? 'active' : ''}`}
              onClick={() => setActiveCategory('appearance')}
            >
              <Palette size={16} />
              <span>{t('settings.appearance')}</span>
            </button>
          </div>
        </div>
        <div className="settings-content">
          {renderContent()}
        </div>
      </div>
    </div>
  )
}

export default SettingsModal
