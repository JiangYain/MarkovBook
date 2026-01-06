import React, { useState, useEffect, useRef, useCallback } from 'react'
import { I18nProvider } from './utils/i18n'
import Sidebar from './components/Sidebar'
import MainContent from './components/MainContent'
import RightPanel from './components/RightPanel'
import { isWhiteboardFile } from './components/Whiteboard'
import { healthCheck } from './utils/api'
import './App.css'
import SplitCursorOverlay from './components/SplitCursorOverlay'
import StyleSidebar from './components/StyleSidebar'
import SettingsModal from './components/SettingsModal'
// 移除复杂的主题管理，使用统一主题

function App() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [darkMode, setDarkMode] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [activeSection, setActiveSection] = useState('')
  const [currentFile, setCurrentFile] = useState(null)
  const [currentContent, setCurrentContent] = useState('')
  const [serverConnected, setServerConnected] = useState(false)
  const [language, setLanguage] = useState('zh-CN')
  const [avatar, setAvatar] = useState(null)
  const [username, setUsername] = useState('Markov')
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false)
  const [viewMode, setViewMode] = useState('split') // 'edit' | 'preview' | 'split'
  const [hoverPreview, setHoverPreview] = useState(true)
  const [showFileExtensions, setShowFileExtensions] = useState(false)
  const [dynamicCursorGuide, setDynamicCursorGuide] = useState(true)
  // 自定义CSS状态
  const [customCSS, setCustomCSS] = useState(null)
  // 样式面板状态（固定面板，非弹出）
  const [stylePanelOpen, setStylePanelOpen] = useState(false)
  // 可拖拽宽度（持久化）
  const [sidebarWidth, setSidebarWidth] = useState(parseInt(localStorage.getItem('markov-sidebar-width') || '280', 10))
  const [rightpanelWidth, setRightpanelWidth] = useState(parseInt(localStorage.getItem('markov-rightpanel-width') || '400', 10))
  const [stylePanelWidth, setStylePanelWidth] = useState(parseInt(localStorage.getItem('markov-stylepanel-width') || '420', 10))
  const [dragging, setDragging] = useState(null) // 'left' | 'right' | 'style' | null
  const [modeSwitching, setModeSwitching] = useState(false) // 模式切换动画状态
  // 预览/分屏的右侧宽度比例（相对于可用区域：窗口宽度-侧边栏宽度）
  const [previewRatio, setPreviewRatio] = useState(() => {
    const s = parseFloat(localStorage.getItem('markov-preview-ratio') || '0.3')
    return isFinite(s) && s > 0 && s < 1 ? s : 0.3 // 预览默认 7:3 (右侧占0.3)
  })
  const [splitRatio, setSplitRatio] = useState(() => {
    const s = parseFloat(localStorage.getItem('markov-split-ratio') || '0.5')
    return isFinite(s) && s > 0 && s < 1 ? s : 0.5 // 分屏默认 5:5
  })

  useEffect(() => {
    // 检测系统主题偏好
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
    setDarkMode(prefersDark)
    
    // 从localStorage加载设置
    const savedLanguage = localStorage.getItem('markov-language')
    const savedAvatar = localStorage.getItem('markov-avatar')
    const savedName = localStorage.getItem('markov-username')
    const savedHoverPreview = localStorage.getItem('markov-hover-preview')
    const savedShowFileExtensions = localStorage.getItem('markov-show-file-extensions')
    const savedDynamicCursorGuide = localStorage.getItem('markov-dynamic-cursor-guide')
    const savedCustomCSS = localStorage.getItem('markov-custom-theme')
    
    if (savedLanguage) {
      setLanguage(savedLanguage)
    }
    if (savedAvatar) {
      setAvatar(savedAvatar)
    }
    if (savedName) {
      setUsername(savedName)
    }
    if (savedHoverPreview !== null) {
      setHoverPreview(savedHoverPreview === 'true')
    }
    if (savedShowFileExtensions !== null) {
      setShowFileExtensions(savedShowFileExtensions === 'true')
    }
    if (savedDynamicCursorGuide !== null) {
      setDynamicCursorGuide(savedDynamicCursorGuide !== 'false')
    } else {
      setDynamicCursorGuide(true)
    }
    if (savedCustomCSS) {
      setCustomCSS(savedCustomCSS)
    }
  }, [])

  // 持久化宽度
  useEffect(() => { try { localStorage.setItem('markov-sidebar-width', String(sidebarWidth)) } catch {} }, [sidebarWidth])
  useEffect(() => { try { localStorage.setItem('markov-rightpanel-width', String(rightpanelWidth)) } catch {} }, [rightpanelWidth])
  useEffect(() => { try { localStorage.setItem('markov-stylepanel-width', String(stylePanelWidth)) } catch {} }, [stylePanelWidth])
  useEffect(() => { try { localStorage.setItem('markov-preview-ratio', String(previewRatio)) } catch {} }, [previewRatio])
  useEffect(() => { try { localStorage.setItem('markov-split-ratio', String(splitRatio)) } catch {} }, [splitRatio])

  // 视图切换时的宽度策略 + 动效 + 自动关闭样式面板
  useEffect(() => {
    // 触发模式切换动画
    setModeSwitching(true)
    const timer = setTimeout(() => setModeSwitching(false), 600) // 缩短到与动画时长一致
    
    // 当切换到预览模式时，自动关闭样式配置界面
    if (viewMode === 'preview' && stylePanelOpen) {
      setStylePanelOpen(false)
    }
    
    const appWidth = window.innerWidth
    const left = sidebarCollapsed ? 48 : sidebarWidth
    const available = Math.max(200, appWidth - left)
    const minRight = 240
    const minMain = 240
    
    // 使用延时确保动画能被触发
    setTimeout(() => {
      if (viewMode === 'split') {
        // 使用分屏记忆比例
        const desired = Math.max(minRight, Math.min(available - minMain, Math.floor(available * (isFinite(splitRatio) ? splitRatio : 0.5))))
        setRightpanelWidth(desired)
      } else if (viewMode === 'preview') {
        // 使用预览记忆比例（默认 0.3 = 7:3）
        const desired = Math.max(minRight, Math.min(available - minMain, Math.floor(available * (isFinite(previewRatio) ? previewRatio : 0.3))))
        setRightpanelWidth(desired)
      }
    }, 16) // 一帧后执行，确保DOM更新
    
    return () => clearTimeout(timer)
  }, [viewMode, sidebarCollapsed, sidebarWidth, previewRatio, splitRatio, stylePanelOpen])

  useEffect(() => {
    // 应用主题
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light')
    // 注意：代码主题现在通过统一主题文件管理，不需要动态注入
  }, [darkMode])

  // 检查服务器连接
  useEffect(() => {
    const checkServer = async () => {
      try {
        const connected = await healthCheck()
        setServerConnected(connected)
        if (!connected) {
          console.warn('后端服务器未连接，请确保服务器正在运行')
        }
      } catch (error) {
        console.error('服务器连接检查失败:', error)
        setServerConnected(false)
      }
    }

    checkServer()
    const interval = setInterval(checkServer, 30000) // 每30秒检查一次
    return () => clearInterval(interval)
  }, [])

  const handleFileClick = (file) => {
    // 先切换到编辑器视图
    // setView('editor') // Removed as per edit hint
    // 关闭样式面板（切换文件后不默认显示）
    setStylePanelOpen(false)
    // 如果是点击同一个文件，则不清空父级内容，避免右侧在短时间内拿到空字符串
    if (currentFile && currentFile.path === file.path) {
      setCurrentFile(file)
      return
    }
    // 切换到不同文件时再清空，避免旧内容闪烁
    setCurrentFile(file)
    setCurrentContent('')
  }

  const handleFileSave = (file, content) => {
    // console.log('文件已保存:', file.name)
    // 这里可以添加保存后的处理逻辑，如刷新知识图谱
  }

  const handleNodeClick = (node) => {
    // 从知识图谱点击节点打开文件
    if (node.type === 'file') {
      setCurrentFile(node)
    }
  }

  const handleSectionClick = (sectionId) => {
    setActiveSection(sectionId)
    // 通知MainContent滚动到指定位置
    const element = document.getElementById(sectionId)
    if (element) {
      // 找到滚动容器
      const scrollContainer = element.closest('.content-wrapper')
      if (scrollContainer) {
        const offsetTop = element.offsetTop - scrollContainer.offsetTop - 80 // 80px偏移量
        scrollContainer.scrollTo({
          top: offsetTop,
          behavior: 'smooth'
        })
      }
    }
  }

  // 处理样式编辑
  const handleEditStyles = () => {
    setStylePanelOpen(true)
  }

  // 处理自定义CSS变化
  const handleCustomCSSChange = (css) => {
    setCustomCSS(css)
  }

  const handleLanguageChange = (newLanguage) => {
    setLanguage(newLanguage)
    localStorage.setItem('markov-language', newLanguage)
  }

  const handleAvatarChange = (newAvatar) => {
    setAvatar(newAvatar)
    if (newAvatar) {
      localStorage.setItem('markov-avatar', newAvatar)
    } else {
      localStorage.removeItem('markov-avatar')
    }
  }

  const handleUsernameChange = (newName) => {
    // 允许空字符串，避免删除最后一个字符时被回填默认值
    setUsername(newName)
    if (newName && newName.trim().length > 0) {
      localStorage.setItem('markov-username', newName)
    } else {
      localStorage.removeItem('markov-username')
    }
  }

  const handleHoverPreviewChange = (enabled) => {
    setHoverPreview(enabled)
    localStorage.setItem('markov-hover-preview', enabled.toString())
  }

  const handleShowFileExtensionsChange = (enabled) => {
    setShowFileExtensions(enabled)
    localStorage.setItem('markov-show-file-extensions', enabled.toString())
  }

  const handleDynamicCursorGuideChange = (enabled) => {
    setDynamicCursorGuide(enabled)
    localStorage.setItem('markov-dynamic-cursor-guide', enabled.toString())
    try { window.updateOverlay && window.updateOverlay() } catch {}
  }

  // 预览面板的引用，用于分屏滚动同步
  const previewPaneRef = useRef(null)
  const editorRef = useRef(null)
  // 分屏光标连线覆盖层状态
  const [overlayState, setOverlayState] = useState({
    visible: false,
    editorRect: null,
    previewRect: null,
    yEditor: 0,
    yPreview: 0,
  })
  
  // 处理预览面板的滚动事件
  const handlePreviewScroll = useCallback((source) => {
    // 优先委托给 MainContent 内部的同步逻辑
    if (window.syncScroll) {
      window.syncScroll(source)
      return
    }
    // 兜底：直接在此处进行同步，避免因全局函数未注册导致失效
    if (source === 'preview') {
      const editor = editorRef.current
      const preview = previewPaneRef.current
      if (!editor || !preview) return
      const ratio = preview.scrollTop / Math.max(1, preview.scrollHeight - preview.clientHeight)
      editor.scrollTop = ratio * (editor.scrollHeight - editor.clientHeight)
    }
  }, [])

  // 全局拖拽监听，调整左右面板宽度
  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!dragging) return
      if (dragging === 'left') {
        const next = Math.min(Math.max(e.clientX, 160), window.innerWidth - rightpanelWidth - 200)
        setSidebarWidth(next)
        // 保持当前模式的比例不变：实时按比例调整右侧宽度
        const available = Math.max(200, window.innerWidth - next)
        const minRight = 240
        const minMain = 240
        const ratio = viewMode === 'split' ? splitRatio : previewRatio
        const desired = Math.max(minRight, Math.min(available - minMain, Math.floor(available * (isFinite(ratio) ? ratio : (viewMode === 'split' ? 0.5 : 0.3)))))
        setRightpanelWidth(desired)
      } else if (dragging === 'right') {
        const appRect = document.querySelector('.app')?.getBoundingClientRect()
        const fromRight = appRect ? (appRect.right - e.clientX) : (window.innerWidth - e.clientX)
        const available = Math.max(200, window.innerWidth - sidebarWidth)
        const minRight = 240
        const minMain = 240
        const next = Math.min(Math.max(fromRight, minRight), available - minMain)
        setRightpanelWidth(next)
        // 更新对应模式下的记忆比例
        const r = Math.max(0.05, Math.min(0.95, next / Math.max(1, available)))
        if (viewMode === 'split') setSplitRatio(r); else setPreviewRatio(r)
      } else if (dragging === 'style') {
        const appRect = document.querySelector('.app')?.getBoundingClientRect()
        const fromRight = appRect ? (appRect.right - e.clientX) : (window.innerWidth - e.clientX)
        const minStyleWidth = 320
        const maxStyleWidth = 600
        const next = Math.min(Math.max(fromRight, minStyleWidth), maxStyleWidth)
        setStylePanelWidth(next)
      }
    }
    const handleMouseUp = () => setDragging(null)
    window.addEventListener('mousemove', handleMouseMove)
    window.addEventListener('mouseup', handleMouseUp)
    return () => {
      window.removeEventListener('mousemove', handleMouseMove)
      window.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragging, sidebarWidth, rightpanelWidth])

  // 如果服务器未连接，显示连接提示
  if (!serverConnected) {
    return (
      <div className="app">
        <div className="server-error">
          <div className="error-content">
            <h1>🔌 服务器连接失败</h1>
            <p>请确保后端服务器正在运行</p>
            <div className="error-instructions">
              <h3>启动步骤：</h3>
              <ol>
                <li>打开终端</li>
                <li>运行 <code>npm run dev</code></li>
                <li>等待服务器启动完成</li>
              </ol>
            </div>
            <button onClick={() => window.location.reload()}>重试连接</button>
          </div>
        </div>
      </div>
    )
  }

  // 判断当前是否为白板文件或对话文件
  const isCurrentFileWhiteboard = currentFile?.path && isWhiteboardFile(currentFile.path)
  const isCurrentFileChat = currentFile?.path && currentFile.path.toLowerCase().endsWith('.markovchat')
  const isSpecialFile = isCurrentFileWhiteboard || isCurrentFileChat

  return (
    <I18nProvider lang={language}>
    <div className={`app ${isSpecialFile ? 'whiteboard-mode' : ''} ${dragging ? 'resizing-col' : ''} ${modeSwitching ? 'mode-switching' : ''}`}
      style={{
        // 通过 CSS 变量将动态宽度传给子元素样式
        ['--sidebar-width']: sidebarWidth + 'px',
        ['--rightpanel-width']: rightpanelWidth + 'px',
      }}
    >
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        avatar={avatar}
        onAvatarChange={handleAvatarChange}
        language={language}
        onLanguageChange={handleLanguageChange}
        username={username}
        onUsernameChange={handleUsernameChange}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        hoverPreview={hoverPreview}
        onHoverPreviewChange={handleHoverPreviewChange}
        showFileExtensions={showFileExtensions}
        onShowFileExtensionsChange={handleShowFileExtensionsChange}
        dynamicCursorGuide={dynamicCursorGuide}
        onDynamicCursorGuideChange={handleDynamicCursorGuideChange}
      />
      <Sidebar 
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode(!darkMode)}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        currentFile={currentFile}
        onFileClick={handleFileClick}
        language={language}
        onLanguageChange={handleLanguageChange}
        avatar={avatar}
        onAvatarChange={handleAvatarChange}
        username={username}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        hoverPreview={hoverPreview}
        showFileExtensions={showFileExtensions}
      />

      {/* 左侧 resizer */}
      <div
        className={`resizer ${sidebarCollapsed ? 'hidden' : ''} ${dragging === 'left' ? 'active' : ''}`}
        onMouseDown={(e) => {
          if (sidebarCollapsed) return
          // 切换到分屏时允许拖拽；预览模式也允许调整左侧宽度
          setDragging('left')
        }}
      />
      
      <MainContent 
        currentFile={currentFile}
        darkMode={darkMode}
        language={language}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onSectionChange={setActiveSection}
        onFileSave={handleFileSave}
        onContentChange={setCurrentContent}
        onFileClick={handleFileClick}
        editorRef={editorRef}
        previewPaneRef={previewPaneRef}
        onPreviewScroll={handlePreviewScroll}
        onOverlayChange={(s) => setOverlayState(s)}
        avatar={avatar}
        username={username}
      />
      
      {/* 白板模式和对话模式下不显示右侧面板 */}
      {!isSpecialFile && currentFile && (
        <>
        {/* 右侧 resizer：放在主内容与右侧面板之间 */}
        <div
          className={`resizer ${dragging === 'right' ? 'active' : ''}`}
          onMouseDown={() => setDragging('right')}
        />
        <RightPanel 
          currentFile={currentFile}
          content={currentContent}
          activeSection={activeSection}
          onSectionClick={handleSectionClick}
          onNodeClick={handleNodeClick}
          viewMode={viewMode}
          previewPaneRef={previewPaneRef}
          onPreviewScroll={handlePreviewScroll}
          onEditStyles={handleEditStyles}
          customCSS={customCSS}
          onCloseStylePanel={() => setStylePanelOpen(false)}
        />
        </>
      )}

      {/* 样式面板 - 作为固定的第四栏 */}
      {stylePanelOpen && (
        <>
        {/* 样式面板 resizer：放在右侧面板与样式面板之间 */}
        <div
          className={`resizer ${dragging === 'style' ? 'active' : ''}`}
          onMouseDown={() => setDragging('style')}
        />
        <StyleSidebar
          isOpen={true}
          onClose={() => setStylePanelOpen(false)}
          onStyleChange={handleCustomCSSChange}
          customCSS={customCSS}
          width={stylePanelWidth}
          isFixedPanel={true}
        />
        </>
      )}

      {/* 分屏光标连线覆盖层（固定定位，覆盖全局） */}
      <SplitCursorOverlay
        visible={overlayState.visible}
        editorRect={overlayState.editorRect}
        previewRect={overlayState.previewRect}
        yEditor={overlayState.yEditor}
        yPreview={overlayState.yPreview}
        xEditor={overlayState.xEditor}
        dynamicGuideEnabled={dynamicCursorGuide}
      />

      {/* 原弹出样式侧边栏已移除，改为固定面板 */}
    </div>
    </I18nProvider>
  )
}

export default App

