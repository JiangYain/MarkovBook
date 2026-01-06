import React, { useRef, useEffect, useState, useMemo } from 'react'
import ForceGraph3D from 'react-force-graph-3d'
import * as THREE from 'three'
import { ChevronRight, Hash, RefreshCw } from 'lucide-react'
import { knowledgeApi } from '../utils/api'
import MarkdownPreview from './MarkdownPreview'
import RichHtmlPreview from './RichHtmlPreview'
import ExportToolbar from './ExportToolbar'
import { buildMarkdownComponents } from './markdownComponents.jsx'
import './RightPanel.css'

function TableOfContents({ content, activeSection, onSectionClick }) {
  const [headings, setHeadings] = useState([])

  useEffect(() => {
    // 解析 markdown 内容提取标题
    const lines = content.split('\n')
    const extractedHeadings = []

    lines.forEach((line, index) => {
      const match = line.match(/^(#{1,6})\s+(.+)$/)
      if (match) {
        const level = match[1].length
        const text = match[2].trim()
        const id = text
          .toLowerCase()
          .replace(/[^\u4e00-\u9fa5a-z0-9\s-]/g, '')
          .replace(/\s+/g, '-')
          .replace(/-+/g, '-')
          .replace(/^-|-$/g, '')
          || `heading-${index}`

        extractedHeadings.push({
          level,
          text,
          id,
          line: index + 1
        })
      }
    })

    setHeadings(extractedHeadings)
  }, [content])

  const handleHeadingClick = (headingId) => {
    onSectionClick?.(headingId)
    // 閸忔粌绨抽弬瑙勵攳閿涙俺瀚㈤悥鍓侀獓閺堫亝绮撮崝顭掔礉鏉╂瑩鍣风亸婵婄槸閻╁瓨甯村姘З鐎圭懓娅?
    try {
      const el = document.getElementById(headingId)
      if (!el) return
      const container = el.closest('.content-wrapper')
      if (!container) return
      const offsetTop = el.offsetTop - container.offsetTop - 80
      container.scrollTo({ top: offsetTop, behavior: 'smooth' })
    } catch {}
  }

  return (
    <div className="table-of-contents">
      <div className="toc-header">
        <Hash size={16} />
        <span>目录</span>
      </div>
      <nav className="toc-nav">
        {headings.map((heading, index) => (
          <button
            key={index}
            className={`toc-item level-${heading.level} ${
              activeSection === heading.id ? 'active' : ''
            }`}
            onClick={() => handleHeadingClick(heading.id)}
            title={heading.text}
          >
            <span className="toc-text">{heading.text}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function KnowledgeGraph({ currentFile, onNodeClick }) {
  const graphRef = useRef()
  const containerRef = useRef(null)
  const [dimensions, setDimensions] = useState({ width: 380, height: 280 })
  const [graphData, setGraphData] = useState({ nodes: [], links: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // 妤傛ü瀵掗悩鑸碘偓渚婄礄閹剙浠犻�?
  const [hoverNode, setHoverNode] = useState(null)
  const [highlightNodes, setHighlightNodes] = useState(new Set())
  const [highlightLinks, setHighlightLinks] = useState(new Set())

  // 閸旂姾娴囬惌銉ㄧ槕閸ユ崘姘ㄩ弫鐗堝祦
  const loadGraph = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await knowledgeApi.getKnowledgeGraph()
      setGraphData(data)
    } catch (err) {
      console.error('閸旂姾娴囬惌銉ㄧ槕閸ユ崘姘ㄦ径杈�?', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadGraph()
  }, [])

  // 閼奉亪鈧倸绨茬€圭懓娅掔亸鍝勵嚟
  useEffect(() => {
    if (!containerRef.current) return
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect
        setDimensions({ width: Math.max(260, width), height: Math.max(220, height) })
      }
    })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  const handleNodeClick = (node) => {
    // 閻╁憡婧€閼辨氨鍔嶉崚鎵仯閸戞槒濡悙?
    if (graphRef.current) {
      const distance = 80
      const distRatio = 1 + distance / Math.hypot(node.x || 0, node.y || 0, node.z || 0)
      graphRef.current.cameraPosition(
        { x: (node.x || 0) * distRatio, y: (node.y || 0) * distRatio, z: (node.z || 0) * distRatio },
        node,
        800
      )
    }

    if (node.type === 'file' && node.path && onNodeClick) {
      onNodeClick({ path: node.path, name: node.name, type: 'file' })
    }
  }

  // 閹剙浠犻懕鏂垮З妤傛ü�?
  const handleNodeHover = (node) => {
    if (!graphRef.current) return

    setHoverNode(node || null)
    const newHighlightNodes = new Set()
    const newHighlightLinks = new Set()
    if (node) {
      newHighlightNodes.add(node)
      graphData.links.forEach((l) => {
        if (l.source === node || l.source?.id === node.id || l.source === node.id) {
          newHighlightNodes.add(typeof l.target === 'object' ? l.target : graphData.nodes.find((n) => n.id === l.target))
          newHighlightLinks.add(l)
        } else if (l.target === node || l.target?.id === node.id || l.target === node.id) {
          newHighlightNodes.add(typeof l.source === 'object' ? l.source : graphData.nodes.find((n) => n.id === l.source))
          newHighlightLinks.add(l)
        }
      })
    }
    setHighlightNodes(newHighlightNodes)
    setHighlightLinks(newHighlightLinks)

    // 鐟欙箑褰傞柌宥囩帛娴犮儱绨查悽銊ㄥ殰鐎规矮绠?three 鐎电钖勯惃鍕壉瀵繐褰夐崠?
    try { graphRef.current.refresh() } catch {}
  }

  // 娑撳搫缍嬮崜宥嗘瀮娴犺泛鐣炬担宥堫潒�?
  useEffect(() => {
    if (!currentFile || !graphRef.current) return
    const target = graphData.nodes.find((n) => n.path === currentFile.path)
    if (!target) return
    const distance = 100
    const distRatio = 1 + distance / Math.hypot(target.x || 0, target.y || 0, target.z || 0)
    graphRef.current.cameraPosition(
      { x: (target.x || 0) * distRatio, y: (target.y || 0) * distRatio, z: (target.z || 0) * distRatio },
      target,
      800
    )
  }, [currentFile, graphData])

  // 閻椻晝鎮婇崣鍌涙殶娴兼ê�?
  useEffect(() => {
    if (!graphRef.current) return
    const fg = graphRef.current
    // 闁剧偓甯寸捄婵堫瀲娓氭繃宓佺猾璇茬€?
    fg.d3Force('link')?.distance((link) => {
      const t = link.type || 'similarity'
      if (t === 'reference') return 60
      if (t === 'tag') return 120
      return 90
    })
    // 閺傘儱濮?
    fg.d3Force('charge')?.strength(-160)
  }, [graphData])

  const nodeColor = (node) => {
    const baseColors = { file: '#9bb7d4', concept: '#a8d4a8' }
    const base = baseColors[node.type] || '#c0c0c0'
    const isCurrent = currentFile && node.path === currentFile.path
    const isHighlighted = highlightNodes.size === 0 || highlightNodes.has(node) || isCurrent
    // 闂勫秳缍嗛張顏堢彯娴滎喖鍘撶槐鐘虫�?
    return isHighlighted ? (isCurrent ? '#b8a7d9' : base) : '#5a5a5a'
  }

  const linkColor = (link) => {
    const colors = {
      reference: 'rgba(184, 167, 217, 0.85)',
      similarity: 'rgba(155, 183, 212, 0.55)',
      tag: 'rgba(168, 212, 168, 0.65)'
    }
    const dimmed = {
      reference: 'rgba(184, 167, 217, 0.25)',
      similarity: 'rgba(155, 183, 212, 0.2)',
      tag: 'rgba(168, 212, 168, 0.25)'
    }
    const isHighlighted = highlightLinks.size === 0 || highlightLinks.has(link)
    return (isHighlighted ? colors[link.type] : dimmed[link.type]) || 'rgba(184, 167, 217, 0.3)'
  }

  if (loading) {
    return (
      <div className="knowledge-graph">
        <div className="graph-header">
          <ChevronRight size={16} />
          <span>知识关系图</span>
        </div>
        <div className="graph-loading">
          <RefreshCw size={24} className="spinning" />
          <p>閸掑棙鐎介弬鍥︽閸忓磭閮存�?..</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="knowledge-graph">
        <div className="graph-header">
          <ChevronRight size={16} />
          <span>知识关系图</span>
          <button className="refresh-btn" onClick={loadGraph}>
            <RefreshCw size={14} />
          </button>
        </div>
        <div className="graph-error">
          <p>加载失败: {error}</p>
          <button onClick={loadGraph}>重试</button>
        </div>
      </div>
    )
  }

  return (
    <div className="knowledge-graph">
      <div className="graph-header">
        <ChevronRight size={16} />
        <span>知识关系图</span>
        <div className="graph-stats">
          {graphData.nodes.length} 节点, {graphData.links.length} 连接
        </div>
        <button className="refresh-btn" onClick={loadGraph} title="刷新图谱">
          <RefreshCw size={14} />
        </button>
      </div>
      <div className="graph-container" ref={containerRef}>
        {graphData.nodes.length === 0 ? (
          <div className="graph-empty">
          <p>暂无知识关系</p>
          <small>创建一些 Markdown 文件，使用 [[链接]] 或 #标签</small>
          </div>
        ) : (
          <ForceGraph3D
            ref={graphRef}
            graphData={graphData}
            nodeLabel={(node) => `${node.name} (${node.type})`}
            nodeColor={nodeColor}
            linkColor={linkColor}
            nodeVal={(node) => node.size || 8}
            nodeRelSize={3}
            linkWidth={(link) => (highlightLinks.size === 0 || highlightLinks.has(link)) ? Math.max(0.5, Math.sqrt(link.strength * 3)) : 0.2}
            linkDirectionalParticles={(link) => link.type === 'reference' ? 2 : 0}
            linkDirectionalParticleSpeed={(link) => 0.002 + (link.strength || 0) * 0.01}
            linkDirectionalParticleWidth={2}
            linkDirectionalParticleColor={linkColor}
            linkDirectionalArrowRelPos={1}
            linkDirectionalArrowLength={(link) => link.type === 'reference' ? 3 : 0}
            linkCurvature={(link) => link.type === 'similarity' ? 0.25 : 0}
            onNodeClick={handleNodeClick}
            onNodeHover={handleNodeHover}
            onLinkHover={() => {}}
            onBackgroundClick={() => {
              setHoverNode(null)
              setHighlightNodes(new Set())
              setHighlightLinks(new Set())
              try { graphRef.current?.zoomToFit(400) } catch {}
              try { graphRef.current?.refresh() } catch {}
            }}
            nodeThreeObject={(node) => {
              const geometry = new THREE.SphereGeometry(node.size || 4, 16, 16)
              const material = new THREE.MeshLambertMaterial({ 
                color: nodeColor(node),
                transparent: true,
                opacity: (highlightNodes.size === 0 || highlightNodes.has(node) || (currentFile && node.path === currentFile.path)) ? 0.9 : 0.35
              })
              const sphere = new THREE.Mesh(geometry, material)
              
              // 濞ｈ濮為崣鎴濆帨閺佸牊鐏夌紒娆忕秼閸撳秹鈧鑵戦弬鍥︽�?
              if (currentFile && node.path === currentFile.path) {
                const glowGeometry = new THREE.SphereGeometry((node.size || 4) * 1.2, 16, 16)
                const glowMaterial = new THREE.MeshLambertMaterial({
                  color: '#b8a7d9',
                  transparent: true,
                  opacity: 0.3
                })
                const glow = new THREE.Mesh(glowGeometry, glowMaterial)
                sphere.add(glow)
              }
              
              return sphere
            }}
            nodeThreeObjectExtend={true}
            d3AlphaDecay={0.02}
            d3VelocityDecay={0.4}
            cooldownTicks={200}
            onEngineStop={() => {
              try { graphRef.current?.zoomToFit(400) } catch {}
            }}
            backgroundColor="rgba(0,0,0,0)"
            width={dimensions.width}
            height={dimensions.height}
            controlType="orbit"
            showNavInfo={false}
          />
        )}
      </div>
    </div>
  )
}

function RightPanel({ currentFile, content, activeSection, onSectionClick, onNodeClick, viewMode, previewPaneRef, onPreviewScroll, onEditStyles, customCSS, onCloseStylePanel }) {
  // 閼奉亜鐣炬稊?Markdown 濞撳弶鐓嬬紒鍕�?
  const components = useMemo(() => buildMarkdownComponents(), [])
  const [previewMode, setPreviewMode] = useState('markdown')
  
  // 处理预览模式变化，当切换到markdown预览时关闭样式面板
  const handlePreviewModeChange = (newMode) => {
    if (newMode === 'markdown' && onCloseStylePanel) {
      onCloseStylePanel()
    }
    setPreviewMode(newMode)
  }

  // 婢跺嫮鎮婃０鍕潔闂堛垺婢橀惃鍕泊閸斻劋绨ㄦ禒?
  const handlePreviewScroll = (e) => {
    if (viewMode === 'split') {
      onPreviewScroll?.('preview')
      // 通知覆盖层更新
      if (window.updateOverlay) {
        requestAnimationFrame(window.updateOverlay)
      }
    }
  }

  return (
    <aside className="right-panel">
      {viewMode === 'split' ? (
        // 閸掑棗鐫嗗Ο鈥崇础娑撳妯夌粈鍝勵嚤閸戝搫浼愰崗閿嬬埉閸滃矂顣╃憴?
        <div className="preview-panel">
          <ExportToolbar
            currentFile={currentFile}
            previewPaneRef={previewPaneRef}
            previewMode={previewMode}
            onChangePreviewMode={handlePreviewModeChange}
            onEditStyles={onEditStyles}
          />
          <div className="preview-content-wrapper" key={previewMode}>
            <div className={`preview-content-inner preview-${previewMode}`}>
              {previewMode === 'rich-html' ? (
                <RichHtmlPreview
                  content={content}
                  paneRef={previewPaneRef}
                  onScroll={handlePreviewScroll}
                  customCSS={customCSS}
                />
              ) : (
                <MarkdownPreview
                  content={content}
                  components={components}
                  paneRef={previewPaneRef}
                  onScroll={handlePreviewScroll}
                />
              )}
            </div>
          </div>
        </div>
      ) : (
        // 闂堢偛鍨庣仦蹇斈佸蹇庣瑓閺勫墽銇氶惌銉ㄧ槕閸忓磭閮撮崶鎯ф嫲閻╊喖缍?
        <>
          <KnowledgeGraph 
            currentFile={currentFile}
            onNodeClick={onNodeClick}
          />
          <TableOfContents 
            content={content} 
            activeSection={activeSection} 
            onSectionClick={onSectionClick} 
          />
        </>
      )}
    </aside>
  )
}

export default RightPanel