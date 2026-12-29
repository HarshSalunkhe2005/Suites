import { useObjectUrl } from './useObjectUrl';

export default function Thumb({ file }) {
  const url = useObjectUrl(file);
  return <span className="thumb">{url && <img src={url} alt="" decoding="async" />}</span>;
}
