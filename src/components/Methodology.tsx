import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import methodology from 'sensai-uiux/docs/RESEARCH-METHODOLOGY.md?raw';
import architecture from 'sensai-uiux/docs/ARCHITECTURE.md?raw';
import memory from 'sensai-uiux/docs/MEMORY.md?raw';
import decisions from 'sensai-uiux/docs/adr/0001-m0-deterministic-validation.md?raw';
import { downloadText } from '@src/research/drafts';

const documents = {
  methods: { label: 'Research methodology', filename: 'RESEARCH-METHODOLOGY.md', content: methodology },
  architecture: { label: 'Architecture', filename: 'ARCHITECTURE.md', content: architecture },
  memory: { label: 'Memory model', filename: 'MEMORY.md', content: memory },
  decisions: { label: 'Validation ADR', filename: '0001-m0-deterministic-validation.md', content: decisions },
};

export function Methodology({ section }: { section: string }) {
  const page = Object.hasOwn(documents, section) ? section as keyof typeof documents : 'methods';
  const document = documents[page];

  return (
    <div className="project-page">
      <div className="page-heading"><h1>Sensai reference</h1></div>
      <nav className="work-nav" aria-label="Reference documents">
        {Object.entries(documents).map(([id, item]) => (
          <a key={id} href={`#methodology/${id}`} aria-current={id === page ? 'page' : undefined}>{item.label}</a>
        ))}
      </nav>
      <article className="work-card">
        <div className="work-heading"><h2>{document.label}</h2><button onClick={() => downloadText(document.filename, document.content, 'text/markdown')}>Download source</button></div>
        <div className="work-content reference-markdown">
          <Markdown remarkPlugins={[remarkGfm]} components={{
            h1: ({ children }) => <h3>{children}</h3>,
            a: ({ href, children }) => {
              if (href?.includes('adr/0001')) return <a href="#methodology/decisions">{children}</a>;
              if (href?.includes('RESEARCH-METHODOLOGY.md')) return <a href="#methodology/methods">{children}</a>;
              if (href?.includes('ARCHITECTURE.md')) return <a href="#methodology/architecture">{children}</a>;
              if (href?.includes('MEMORY.md')) return <a href="#methodology/memory">{children}</a>;
              return href?.startsWith('https://') ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>;
            },
          }}>{document.content.replace(/^# .+\r?\n(?:\r?\n)?/, '')}</Markdown>
        </div>
      </article>
    </div>
  );
}
