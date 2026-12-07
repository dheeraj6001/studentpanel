import DOMPurify from 'dompurify'
import { useEffect, useMemo, useRef } from 'react'

// Renders HTML authored in the admin panel (questions, solutions, blog posts),
// sanitised with DOMPurify, and typesets any TeX in it with MathJax, which is
// loaded once on demand.
let mathjax
function loadMathJax() {
  if (!mathjax) {
    window.MathJax = {
      tex: { inlineMath: [['\\(', '\\)'], ['$', '$']], displayMath: [['\\[', '\\]'], ['$$', '$$']] },
      options: { skipHtmlTags: ['script', 'noscript', 'style', 'textarea', 'pre'] },
      startup: { typeset: false },
    }
    mathjax = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/mathjax/3.2.2/es5/tex-mml-chtml.js'
      s.async = true
      s.onload = () => window.MathJax.startup.promise.then(resolve)
      s.onerror = reject
      document.head.appendChild(s)
    })
  }
  return mathjax
}

const hasMath = (html) => /\\\(|\\\[|\$/.test(html || '')

const FORBID = ['style', 'form', 'input', 'button', 'iframe', 'object', 'embed']

export default function RichHtml({ html, className = '', as: Tag = 'div' }) {
  const ref = useRef(null)
  const clean = useMemo(() => DOMPurify.sanitize(String(html || ''), { FORBID_TAGS: FORBID }), [html])
  useEffect(() => {
    if (!hasMath(clean) || !ref.current) return
    const el = ref.current
    loadMathJax()
      .then(() => window.MathJax.typesetPromise([el]))
      .catch(() => {})
  }, [clean])
  return <Tag ref={ref} className={`rich ${className}`} dangerouslySetInnerHTML={{ __html: clean }} />
}
