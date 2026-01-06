import React from 'react'

function EditorOverlay({
  layerRef,
  highlightRef,
  renderHtml,
  mentionActive,
  mentionMode,
  isMentionCandidate,
  mentionPos,
  aiStatus,
  aiPos,
  selectedFiles = [],
}) {
  return (
    <div className="editor-layer" ref={layerRef}>
      <div className="editor-highlight" ref={highlightRef} dangerouslySetInnerHTML={{ __html: renderHtml }} />
      {mentionActive && (
        <div className="mention-hint" style={{ ['--mention-left']: `${mentionPos.left}px`, ['--mention-top']: `${mentionPos.top}px` }}>
          {mentionMode === 'initial' && isMentionCandidate && '@markov · Tab 接受 / Enter 换行 / Ctrl+Enter 发送'}
          {mentionMode === 'accepted' && (
            <div>
              {selectedFiles.length === 0 ? (
                'Enter 换行 / 使用"/File"来附加文件 / Ctrl+Enter 发送'
              ) : (
                'Enter 换行 / Ctrl+Enter 发送'
              )}
              {selectedFiles.length > 0 && (
                <div className="selected-files">
                  已选择文件 ({selectedFiles.length}): {selectedFiles.map(f => f.name).join(', ')}
                </div>
              )}
            </div>
          )}
          {mentionMode === 'file-selection' && '/File - 正在选择文件...'}
        </div>
      )}
      {aiStatus === 'streaming' && (
        <div className="ai-stream-hint" style={{ ['--ai-left']: `${aiPos.left}px`, ['--ai-top']: `${aiPos.top}px` }}>
          <span className="ai-thinking-label">Markov&nbsp;Thinking</span>
          <span className="dot"/><span className="dot"/><span className="dot"/>
        </div>
      )}
    </div>
  )
}

export default EditorOverlay


