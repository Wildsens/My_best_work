export default function FormatCover() {
  return <div className="format-art" aria-hidden="true">
    {['MOV','MP4'].map(ext => <span key={ext}>{ext}</span>)}
    <i>→</i>
  </div>;
}
