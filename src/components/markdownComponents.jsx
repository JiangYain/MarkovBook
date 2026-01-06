import React from 'react'

export const buildMarkdownComponents = () => {
  return {
    h1: ({ children, ...props }) => (
      <h1 className="heading heading-1" {...props}>{children}</h1>
    ),
    h2: ({ children, ...props }) => (
      <h2 className="heading heading-2" {...props}>{children}</h2>
    ),
    h3: ({ children, ...props }) => (
      <h3 className="heading heading-3" {...props}>{children}</h3>
    ),
    h4: ({ children, ...props }) => (
      <h4 className="heading heading-4" {...props}>{children}</h4>
    ),
    h5: ({ children, ...props }) => (
      <h5 className="heading heading-5" {...props}>{children}</h5>
    ),
    h6: ({ children, ...props }) => (
      <h6 className="heading heading-6" {...props}>{children}</h6>
    ),
    code: ({ inline, className, children, ...props }) => {
      if (inline) {
        return <code className="inline-code" {...props}>{children}</code>
      }
      return (
        <code className={className} {...props}>{children}</code>
      )
    },
    pre: ({ children, ...props }) => {
      const [copyState, setCopyState] = React.useState('idle') // 'idle' | 'copied' | 'error'
      let raw = ''
      try {
        const codeChild = Array.isArray(children) ? children[0] : children
        if (codeChild && codeChild.props && codeChild.props.children) {
          const cc = codeChild.props.children
          raw = Array.isArray(cc) ? cc.join('') : (cc || '')
        }
      } catch {}
      const handleCopy = async () => {
        try {
          await navigator.clipboard.writeText(raw)
          setCopyState('copied')
        } catch (_) {
          setCopyState('error')
        } finally {
          setTimeout(() => setCopyState('idle'), 1400)
        }
      }
      return (
        <div className="code-block-wrapper">
          <pre className="code-block" {...props}>{children}</pre>
          <button
            className={`copy-code-btn ${copyState === 'copied' ? 'copied' : ''} ${copyState === 'error' ? 'copy-error' : ''}`}
            onClick={handleCopy}
            title={copyState === 'copied' ? '已复制' : (copyState === 'error' ? '复制失败' : '复制代码')}
          >{copyState === 'copied' ? '已复制' : (copyState === 'error' ? '复制失败' : '复制')}</button>
        </div>
      )
    },
    blockquote: ({ children, ...props }) => (
      <blockquote className="blockquote" {...props}>{children}</blockquote>
    ),
    ul: ({ children, ...props }) => (
      <ul className="list list-unordered" {...props}>{children}</ul>
    ),
    ol: ({ children, ...props }) => (
      <ol className="list list-ordered" {...props}>{children}</ol>
    ),
    li: ({ children, ...props }) => (
      <li className="list-item" {...props}>{children}</li>
    ),
    table: ({ children, ...props }) => (
      <div className="table-wrapper">
        <table className="table" {...props}>{children}</table>
      </div>
    ),
    a: ({ children, href, ...props }) => (
      <a className="link" href={href} {...props}>{children}</a>
    ),
  }
}
