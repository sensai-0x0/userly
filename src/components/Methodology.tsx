import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import methodology from 'sensai-uiux/docs/RESEARCH-METHODOLOGY.md?raw';
import architecture from 'sensai-uiux/docs/ARCHITECTURE.md?raw';
import memory from 'sensai-uiux/docs/MEMORY.md?raw';
import decisions from 'sensai-uiux/docs/adr/0001-m0-deterministic-validation.md?raw';
import { downloadText } from '@src/research/drafts';

const documents = {
  methods: { label: 'Research methods', filename: 'RESEARCH-METHODOLOGY.md', content: methodology, href: '#library/methodology' },
  architecture: { label: 'Architecture', filename: 'ARCHITECTURE.md', content: architecture, href: '#settings/engine/architecture' },
  memory: { label: 'Memory model', filename: 'MEMORY.md', content: memory, href: '#settings/engine/memory' },
  decisions: { label: 'Validation decision record', filename: '0001-m0-deterministic-validation.md', content: decisions, href: '#settings/engine/decisions' },
};

/** Research engine documents that only matter to the people building Userly. */
export const engineDocuments = ['architecture', 'memory', 'decisions'] as const;

/**
 * The Library shows the research methods only. The engine's architecture, memory
 * and decision notes are developer reference and open from Settings.
 */
export function Methodology({ section, developer = false }: { section?: string; developer?: boolean }) {
  const page: keyof typeof documents = developer
    ? (engineDocuments as readonly string[]).includes(section ?? '') ? section as keyof typeof documents : 'architecture'
    : 'methods';
  const document = documents[page];

  return (
    <div className="project-page">
      <div className="page-heading"><div><h1>{developer ? 'Research engine notes' : 'Research methods'}</h1>
        <p className="page-lede">{developer ? 'How the research engine stores, validates and reasons about research. For the people building Userly.' : 'Research types, sampling and the evidence each method can support.'}</p></div></div>
      {developer && (
        <nav className="work-nav" aria-label="Engine documents">
          {engineDocuments.map((id) => (
            <a key={id} href={documents[id].href} aria-current={id === page ? 'page' : undefined}>{documents[id].label}</a>
          ))}
        </nav>
      )}
      <article className="work-card">
        <div className="work-heading"><h2>{developer ? document.label : 'How research is done here'}</h2><button onClick={() => downloadText(document.filename, document.content, 'text/markdown')}>Download source</button></div>
        <div className="work-content reference-markdown" tabIndex={0} role="region" aria-label="Document text">
          <Markdown remarkPlugins={[remarkGfm]} components={{
            h1: ({ children }) => <h3>{children}</h3>,
            a: ({ href, children }) => {
              if (href?.includes('adr/0001')) return <a href={documents.decisions.href}>{children}</a>;
              if (href?.includes('RESEARCH-METHODOLOGY.md')) return <a href={documents.methods.href}>{children}</a>;
              if (href?.includes('ARCHITECTURE.md')) return <a href={documents.architecture.href}>{children}</a>;
              if (href?.includes('MEMORY.md')) return <a href={documents.memory.href}>{children}</a>;
              return href?.startsWith('https://') ? <a href={href} target="_blank" rel="noreferrer">{children}</a> : <span>{children}</span>;
            },
          }}>{document.content.replace(/^# .+\r?\n(?:\r?\n)?/, '')}</Markdown>
        </div>
      </article>
    </div>
  );
}
