export function AnnouncementText({ text }: { text: string }) {
  return <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
    {text.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
      i % 2 ? <strong key={i}>{part.slice(2,-2)}</strong> : part)}
  </span>
}
