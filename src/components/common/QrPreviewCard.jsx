import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, ExternalLink } from 'lucide-react';
import { buildPublicQrUrl, generateQrSvg } from '../../utils/qrGenerator';

export default function QrPreviewCard({ identifier, targetType = 'GHAT', title, subtitle }) {
  const [svg, setSvg] = useState('');
  const [copied, setCopied] = useState(false);

  const relativePath =
    targetType === 'FACILITY'
      ? `/qr/${encodeURIComponent(identifier)}`
      : `/g/${encodeURIComponent(identifier)}`;
  const fullUrl = buildPublicQrUrl(identifier, targetType);

  useEffect(() => {
    let mounted = true;
    generateQrSvg(fullUrl)
      .then((markup) => {
        if (mounted) setSvg(markup);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [fullUrl]);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm flex flex-col items-center text-center gap-2">
      <div className="text-xs font-semibold uppercase tracking-wide text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
        {targetType === 'FACILITY' ? 'Facility QR' : 'Ghat QR'} • {identifier}
      </div>
      <div>
        <h4 className="text-sm font-semibold text-stone-900">{title}</h4>
        {subtitle && <p className="text-xs text-stone-500">{subtitle}</p>}
      </div>

      <div
        className="h-36 w-36 rounded-lg border border-stone-200 bg-white p-1.5 flex items-center justify-center [&>svg]:h-full [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: svg }}
      />

      <div className="flex w-full items-center gap-1.5 pt-1">
        <button
          type="button"
          onClick={handleCopy}
          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-300 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? 'Copied' : 'Copy URL'}
        </button>
        <Link
          to={relativePath}
          className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-amber-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-amber-800"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Open
        </Link>
      </div>
    </div>
  );
}
