import React, { useState, useEffect, useRef, useCallback } from 'react'
import { ArrowUp, Plus, X, Loader2, StopCircle, Copy, Download } from 'lucide-react'
import { chatWithDifyStreaming, uploadFileToDify, uploadLocalFileContentToDify, getDifyApiKey, getDifyBaseUrl } from '../utils/dify'
import { Streamdown } from 'streamdown'
import remarkMath from 'remark-math'
import './ChatInterface.css'

/**
 * 自定义代码块组件，带复制和下载功能
 * 注意：此组件替换 <pre> 标签，children 包含已高亮的 <code> 元素
 */
const CustomCodeBlock = ({ children }) => {
  const [copyState, setCopyState] = useState('idle')
  const [codeContent, setCodeContent] = useState('')
  const [codeLang, setCodeLang] = useState('text')
  const codeContainerRef = useRef(null)

  const renderedCodeBlock = React.useMemo(() => {
    const nodes = React.Children.toArray(children).filter(Boolean)
    const streamdownContainer = nodes.find(
      (child) => React.isValidElement(child) && child.props?.['data-code-block-container']
    )

    if (streamdownContainer && React.isValidElement(streamdownContainer)) {
      const sanitizedChildren = React.Children.toArray(streamdownContainer.props.children).filter((child) => {
        return !(React.isValidElement(child) && child.props?.['data-code-block-header'])
      })

      const mergedClassName = ['streamdown-code-container', streamdownContainer.props.className]
        .filter(Boolean)
        .join(' ')

      return React.cloneElement(streamdownContainer, {
        ref: codeContainerRef,
        className: mergedClassName,
        children: sanitizedChildren
      })
    }

    return (
      <div ref={codeContainerRef} className="streamdown-code-container">
        {nodes}
      </div>
    )
  }, [children])

  const synchronizeMetadata = useCallback(() => {
    const container = codeContainerRef.current
    if (!container) {
      setCodeLang('text')
      setCodeContent('')
      return
    }

    const codeBlockElement = container.querySelector('[data-code-block]')
    const language =
      codeBlockElement?.getAttribute('data-language') ||
      codeBlockElement?.dataset?.language ||
      container.getAttribute('data-language') ||
      'text'

    const rawText = codeBlockElement?.textContent ?? container.textContent ?? ''
    const normalizedText = rawText.replace(/ /g, ' ')

    setCodeLang(language || 'text')
    setCodeContent(normalizedText)
  }, [])

  useEffect(() => {
    synchronizeMetadata()

    const container = codeContainerRef.current
    if (!container || typeof MutationObserver === 'undefined') {
      return
    }

    const observer = new MutationObserver(() => {
      synchronizeMetadata()
    })

    observer.observe(container, {
      subtree: true,
      childList: true,
      characterData: true
    })

    return () => observer.disconnect()
  }, [children, synchronizeMetadata])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(codeContent)
      setCopyState('copied')
      setTimeout(() => setCopyState('idle'), 2000)
    } catch (error) {
      console.error('Copy failed:', error)
      setCopyState('error')
      setTimeout(() => setCopyState('idle'), 2000)
    }
  }, [codeContent])

  const handleDownload = useCallback(() => {
    try {
      const safeLang = (codeLang || 'txt').toLowerCase().replace(/[^a-z0-9.+-]/g, '') || 'txt'
      const blob = new Blob([codeContent], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `code.${safeLang}`
      document.body.appendChild(anchor)
      anchor.click()
      document.body.removeChild(anchor)
      URL.revokeObjectURL(url)
    } catch (error) {
      console.error('Download failed:', error)
    }
  }, [codeContent, codeLang])

  const languageLabel = (codeLang || 'text').toUpperCase()

  return (
    <div className="code-block-wrapper">
      {/* 悬浮语言标签与操作按钮（不依赖标题栏） */}
      <span className="code-language-label">{languageLabel}</span>
      <div className="code-actions">
        <button
          className="code-action-btn"
          onClick={handleCopy}
          title={copyState === 'copied' ? 'Copied' : 'Copy code'}
        >
          <Copy size={14} />
        </button>
        <button className="code-action-btn" onClick={handleDownload} title="Download code">
          <Download size={14} />
        </button>
      </div>
      <div className="code-block-body">
        {renderedCodeBlock}
      </div>
    </div>
  )
}


/**
 * ChatInterface 组件
 * 用于 .markovchat 文件的对话界面
 * 设计风格：简单主义，iOS感，适度留白，精致排版
 */
function ChatInterface({ currentFile, darkMode, avatar, username }) {
  const [messages, setMessages] = useState([])
  const [inputValue, setInputValue] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [conversationId, setConversationId] = useState('')
  const [uploadedFiles, setUploadedFiles] = useState([])
  const [uploadingFiles, setUploadingFiles] = useState([]) // 正在上传的文件 { id, name, progress }
  const [streamingContent, setStreamingContent] = useState('') // 流式内容缓存
  const [isDragOver, setIsDragOver] = useState(false) // 拖拽悬停状态
  const [isThinking, setIsThinking] = useState(false) // Thinking 状态
  
  // 将 \[...\]/\(...\) 转为 $$...$$/$...$，并避免代码块被误处理
  const normalizeMathDelimiters = useCallback((text) => {
    if (!text) return ''
    // 分块：简单按代码围栏切分，奇偶位为代码块外部
    const parts = text.split(/(```[\s\S]*?```)/g)
    return parts
      .map((part, idx) => {
        // 代码块原样返回
        if (part.startsWith('```')) return part
        // 块级公式 \[ ... \] -> $$ ... $$
        let out = part.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${inner}$$`)
        // 行内公式 \( ... \) -> $ ... $
        out = out.replace(/\\\(([^\n]*?)\\\)/g, (_, inner) => `$${inner}$`)
        return out
      })
      .join('')
  }, [])
  
  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)
  const fileInputRef = useRef(null)
  const streamHandleRef = useRef(null) // 用于停止流式响应

  // 从文件内容加载对话历史
  useEffect(() => {
    const loadChatHistory = async () => {
      if (!currentFile?.path) return
      
      try {
        const { filesApi } = await import('../utils/api')
        const content = await filesApi.readFile(currentFile.path)
        
        if (content) {
          const data = JSON.parse(content)
          setMessages(data.messages || [])
          setConversationId(data.conversationId || '')
        } else {
          // 新建文件，初始化空对话
          setMessages([])
          setConversationId('')
        }
      } catch (error) {
        console.error('加载对话历史失败:', error)
        setMessages([])
        setConversationId('')
      }
    }
    
    loadChatHistory()
  }, [currentFile])

  // 保存对话历史到文件
  const saveChatHistory = useCallback(async (msgs, convId) => {
    if (!currentFile?.path) return
    
    try {
      const { filesApi } = await import('../utils/api')
      const data = {
        type: 'markovchat',
        version: 1,
        conversationId: convId,
        messages: msgs,
        updatedAt: new Date().toISOString()
      }
      await filesApi.saveFile(currentFile.path, JSON.stringify(data, null, 2))
    } catch (error) {
      console.error('保存对话历史失败:', error)
    }
  }, [currentFile])

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  // 处理文件上传
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    // 为每个文件创建上传中状态
    const uploadIds = files.map((_, idx) => `upload-${Date.now()}-${idx}`)
    setUploadingFiles(prev => [
      ...prev,
      ...files.map((file, idx) => ({
        id: uploadIds[idx],
        name: file.name,
        progress: 0
      }))
    ])

    // 逐个上传文件
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      const uploadId = uploadIds[i]
      
      try {
        // 模拟进度更新
        const progressInterval = setInterval(() => {
          setUploadingFiles(prev => prev.map(f => 
            f.id === uploadId ? { ...f, progress: Math.min(f.progress + 15, 90) } : f
          ))
        }, 150)
        
        const result = await uploadFileToDify(file)
        
        // 清除进度模拟
        clearInterval(progressInterval)
        
        // 移除上传中状态
        setUploadingFiles(prev => prev.filter(f => f.id !== uploadId))
        
        // 添加到已上传列表
        setUploadedFiles(prev => [...prev, {
          type: 'document',
          transfer_method: 'local_file',
          upload_file_id: result.id,
          name: result.name
        }])
      } catch (error) {
        console.error('上传文件失败:', error)
        // 移除失败的上传项
        setUploadingFiles(prev => prev.filter(f => f.id !== uploadId))
        alert(`上传文件 ${file.name} 失败: ${error.message}`)
      }
    }
  }

  // 移除已上传的文件
  const removeUploadedFile = (index) => {
    setUploadedFiles(prev => prev.filter((_, i) => i !== index))
  }

  // 处理拖拽进入输入区域
  const handleDragEnter = (e) => {
    e.preventDefault()
    e.stopPropagation()
    
    // 检查是否是从侧边栏拖拽的 md 文件
    const types = e.dataTransfer.types
    if (types.includes('text/plain')) {
      setIsDragOver(true)
    }
  }

  // 处理拖拽悬停
  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  // 处理拖拽离开
  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    
    // 只有当真正离开输入容器时才清除状态
    const container = e.currentTarget
    const relatedTarget = e.relatedTarget
    
    if (!container.contains(relatedTarget)) {
      setIsDragOver(false)
    }
  }

  // 处理文件拖拽放下
  const handleDrop = async (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragOver(false)
    
    try {
      // 尝试获取侧边栏拖拽的文件数据
      const dataText = e.dataTransfer.getData('text/plain')
      if (dataText) {
        const dragData = JSON.parse(dataText)
        
        // 检查是否是 md 文件
        if (dragData.isMarkdownFile && dragData.path) {
          // 立即显示上传中的文件
          const uploadId = `upload-${Date.now()}`
          setUploadingFiles(prev => [...prev, {
            id: uploadId,
            name: dragData.name,
            progress: 0
          }])
          
          try {
            // 模拟进度更新
            const progressInterval = setInterval(() => {
              setUploadingFiles(prev => prev.map(f => 
                f.id === uploadId ? { ...f, progress: Math.min(f.progress + 15, 90) } : f
              ))
            }, 150)
            
            // 读取文件内容
            const { filesApi } = await import('../utils/api')
            const content = await filesApi.readFile(dragData.path)
            
            // 上传到 Dify（与 md 编辑器一致的方法）
            const result = await uploadLocalFileContentToDify(dragData.name, content)
            
            // 清除进度模拟
            clearInterval(progressInterval)
            
            // 完成上传,移除上传中状态
            setUploadingFiles(prev => prev.filter(f => f.id !== uploadId))
            
            // 添加到已上传列表
            setUploadedFiles(prev => [...prev, {
              type: 'document',
              transfer_method: 'local_file',
              upload_file_id: result.id,
              name: result.name
            }])
          } catch (uploadError) {
            // 上传失败,移除上传中状态
            setUploadingFiles(prev => prev.filter(f => f.id !== uploadId))
            throw uploadError
          }
        }
      }
    } catch (error) {
      console.error('处理拖拽文件失败:', error)
      alert('添加文件失败: ' + error.message)
    }
  }

  // 发送消息 (流式)
  const handleSend = async () => {
    const query = inputValue.trim()
    if (!query && uploadedFiles.length === 0) return
    if (isLoading) return

    // 检查 API 配置
    const apiKey = getDifyApiKey()
    const baseUrl = getDifyBaseUrl()
    
    if (!apiKey) {
      alert('请先配置 Dify API Key（在浏览器控制台中使用 localStorage 设置）')
      return
    }

    // 添加用户消息
    const userMessage = {
      role: 'user',
      content: query || '[附件]',
      files: uploadedFiles.length > 0 ? [...uploadedFiles] : undefined,
      timestamp: new Date().toISOString()
    }

    const newMessages = [...messages, userMessage]
    setMessages(newMessages)
    setInputValue('')
    const filesToSend = uploadedFiles.length > 0 ? [...uploadedFiles] : undefined
    setUploadedFiles([])
    setIsLoading(true)
    setIsThinking(true) // 立即显示 Thinking 状态
    setStreamingContent('') // 重置流式内容

    let streamedText = ''
    let newConversationId = conversationId

    // 调用 Dify API (流式模式)
    try {
      const handle = chatWithDifyStreaming(
        {
          query,
          conversationId,
          files: filesToSend
        },
        (event) => {
          if (event.event === 'message') {
            // 累积流式文本
            setIsThinking(false) // 收到第一个内容就关闭 Thinking
            streamedText += event.answer || ''
            setStreamingContent(normalizeMathDelimiters(streamedText))
          } else if (event.event === 'message_end') {
            // 流式结束
            const aiMessage = {
              role: 'assistant',
              content: normalizeMathDelimiters(streamedText),
              timestamp: new Date().toISOString()
            }

            const updatedMessages = [...newMessages, aiMessage]
            setMessages(updatedMessages)
            setStreamingContent('')
            setIsLoading(false)
            setIsThinking(false)
            streamHandleRef.current = null

            // 保存对话ID
            if (event.conversation_id) {
              newConversationId = event.conversation_id
              setConversationId(newConversationId)
              saveChatHistory(updatedMessages, newConversationId)
            }
          } else if (event.event === 'error') {
            // 错误处理
            console.error('流式响应错误:', event)
            const errorMessage = {
              role: 'assistant',
              content: `错误: ${event.message}`,
              error: true,
              timestamp: new Date().toISOString()
            }
            setMessages([...newMessages, errorMessage])
            setStreamingContent('')
            setIsLoading(false)
            setIsThinking(false)
            streamHandleRef.current = null
          }
        }
      )

      streamHandleRef.current = handle
    } catch (error) {
      console.error('发送消息失败:', error)
      
      // 添加错误消息
      const errorMessage = {
        role: 'assistant',
        content: `错误: ${error.message}`,
        error: true,
        timestamp: new Date().toISOString()
      }
      
      setMessages([...newMessages, errorMessage])
      setStreamingContent('')
      setIsLoading(false)
      setIsThinking(false)
      streamHandleRef.current = null
    }
  }

  // 停止流式响应
  const handleStop = () => {
    if (streamHandleRef.current) {
      streamHandleRef.current.abort()
      streamHandleRef.current = null
      setIsLoading(false)
      setIsThinking(false)
      
      // 保存当前流式内容
      if (streamingContent) {
        const aiMessage = {
          role: 'assistant',
          content: streamingContent + '\n\n_[已停止]_',
          timestamp: new Date().toISOString()
        }
        const updatedMessages = [...messages, aiMessage]
        setMessages(updatedMessages)
        saveChatHistory(updatedMessages, conversationId)
      }
      
      setStreamingContent('')
    }
  }


  // 快捷键支持
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className={`chat-interface ${darkMode ? 'dark' : 'light'}`}>

      {/* 消息列表 */}
      <div className="chat-messages">
        {messages.length === 0 && !streamingContent ? (
          <div className="chat-empty">
            <div className="chat-empty-text">开始对话</div>
            <div className="chat-empty-hint">输入消息或上传文件与 Markov Book 对话</div>
          </div>
        ) : (
          <>
            {messages.map((msg, index) => (
              <div key={index} className={`chat-message ${msg.role} ${msg.error ? 'error' : ''}`}>
                {msg.role === 'assistant' && (
                  <div className="chat-message-avatar">
                    <img src="/favicon.svg" alt="AI" />
                  </div>
                )}
                <div className="chat-message-content">
                  <div className="chat-message-text">
                    {msg.role === 'assistant' ? (
                      <Streamdown 
                        className="markdown-content"
                        parseIncompleteMarkdown={false}
                        controls={false}
                        remarkPlugins={[[remarkMath, { singleDollarTextMath: true }]]}
                        components={{
                          pre: CustomCodeBlock
                        }}
                      >
                        {msg.content || '...'}
                      </Streamdown>
                    ) : (
                      msg.content || ''
                    )}
                  </div>
                  {msg.files && msg.files.length > 0 && (
                    <div className="chat-message-files">
                      {msg.files.map((file, i) => (
                        <div key={i} className="chat-uploaded-file" title={file.name}>
                          <span className="chat-uploaded-file-name">{file.name}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="chat-message-time">
                    {new Date(msg.timestamp).toLocaleTimeString('zh-CN', { 
                      hour: '2-digit', 
                      minute: '2-digit' 
                    })}
                  </div>
                </div>
                {msg.role === 'user' && (
                  <div className="chat-message-avatar">
                    {avatar ? (
                      <img src={avatar} alt={username || 'User'} />
                    ) : (
                      <img src="/favicon.svg" alt={username || 'User'} />
                    )}
                  </div>
                )}
              </div>
            ))}
            
            {/* Thinking 状态显示 */}
            {isThinking && !streamingContent && (
              <div className="chat-message assistant thinking">
                <div className="chat-message-avatar">
                  <img src="/favicon.svg" alt="AI" />
                </div>
                <div className="chat-message-content">
                  <div className="chat-message-text thinking-text">
                    Thinking...
                  </div>
                </div>
              </div>
            )}
            
            {/* 流式内容显示 */}
            {streamingContent && (
              <div className="chat-message assistant streaming">
                <div className="chat-message-avatar">
                  <img src="/favicon.svg" alt="AI" />
                </div>
                <div className="chat-message-content">
                  <div className="chat-message-text">
                    <Streamdown 
                      className="markdown-content"
                      parseIncompleteMarkdown={true}
                      controls={false}
                      remarkPlugins={[[remarkMath, { singleDollarTextMath: true }]]}
                      components={{
                        pre: CustomCodeBlock
                      }}
                    >
                      {streamingContent}
                    </Streamdown>
                  </div>
                  <div className="chat-message-time streaming-indicator">
                    <span className="streaming-dot"></span>
                    正在输入...
                  </div>
                </div>
              </div>
            )}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* 输入区域 */}
      <div 
        className="chat-input-container"
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {/* 已上传文件列表 + 上传中文件 */}
        {(uploadedFiles.length > 0 || uploadingFiles.length > 0) && (
          <div className="chat-uploaded-files">
            {/* 正在上传的文件 */}
            {uploadingFiles.map((file) => (
              <div key={file.id} className="chat-uploaded-file uploading">
                <div className="upload-progress-ring">
                  <svg width="20" height="20" viewBox="0 0 20 20">
                    <circle
                      cx="10"
                      cy="10"
                      r="8"
                      fill="none"
                      stroke="var(--border-subtle)"
                      strokeWidth="2"
                    />
                    <circle
                      cx="10"
                      cy="10"
                      r="8"
                      fill="none"
                      stroke="#b8a7d9"
                      strokeWidth="2"
                      strokeDasharray={`${2 * Math.PI * 8}`}
                      strokeDashoffset={`${2 * Math.PI * 8 * (1 - file.progress / 100)}`}
                      strokeLinecap="round"
                      transform="rotate(-90 10 10)"
                      style={{ transition: 'stroke-dashoffset 0.3s ease' }}
                    />
                  </svg>
                </div>
                <span className="chat-uploaded-file-name">{file.name}</span>
              </div>
            ))}
            
            {/* 已上传完成的文件 */}
            {uploadedFiles.map((file, index) => (
              <div key={index} className="chat-uploaded-file">
                <span className="chat-uploaded-file-name">{file.name}</span>
                <button 
                  className="chat-uploaded-file-remove"
                  onClick={() => removeUploadedFile(index)}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className={`chat-input-wrapper ${isDragOver ? 'drag-over' : ''}`}>
          <button 
            className="chat-input-action"
            onClick={() => fileInputRef.current?.click()}
            title="上传文件"
            disabled={isLoading}
          >
            <Plus size={18} />
          </button>
          
          <input
            type="file"
            ref={fileInputRef}
            style={{ display: 'none' }}
            multiple
            onChange={handleFileUpload}
          />

          <textarea
            ref={inputRef}
            className="chat-input"
            placeholder="Ask anything"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            rows={1}
          />

          <button 
            className={`chat-send-btn ${isLoading ? 'loading' : ''}`}
            onClick={isLoading ? handleStop : handleSend}
            disabled={!isLoading && (!inputValue.trim() && uploadedFiles.length === 0)}
            title={isLoading ? "停止生成" : "发送消息"}
          >
            {isLoading ? (
              <StopCircle size={18} strokeWidth={2.5} />
            ) : (
              <ArrowUp size={18} strokeWidth={2.5} />
            )}
          </button>
        </div>
      </div>
    </div>
  )
}

export default ChatInterface

