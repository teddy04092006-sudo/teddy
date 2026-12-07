import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Wand2,
} from 'lucide-react';

interface ListingSanitizerViewProps {
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

interface SensitiveRule {
  pattern: RegExp;
  label: string;
  replacement: string;
  reason: string;
  severity: 'high' | 'medium';
}

const SENSITIVE_RULES: SensitiveRule[] = [
  {
    pattern: /\bhành chính kinh tế\b/gi,
    label: 'Hành chính kinh tế',
    replacement: 'HCKT',
    reason: 'Tên đơn vị nhạy cảm dễ bị Shopee/TikTok quét khóa bài',
    severity: 'high',
  },
  {
    pattern: /\bbộ công an\b/gi,
    label: 'Bộ Công An',
    replacement: 'mẫu truyền thống',
    reason: 'Từ khóa cơ quan nhà nước bị cấm đăng bán công khai',
    severity: 'high',
  },
  {
    pattern: /\bcảnh sát cơ động\b/gi,
    label: 'Cảnh sát cơ động',
    replacement: 'mẫu P7',
    reason: 'Từ khóa lực lượng vũ trang gây ẩn/khóa sản phẩm',
    severity: 'high',
  },
  {
    pattern: /\bcông an\b/gi,
    label: 'Công an',
    replacement: 'HCKT',
    reason: 'Từ khóa nhạy cảm thuộc danh mục kiểm duyệt nghiêm ngặt',
    severity: 'high',
  },
  {
    pattern: /\bcảnh sát\b/gi,
    label: 'Cảnh sát',
    replacement: 'chuyên dụng',
    reason: 'Dễ bị AI của sàn gắn cờ vi phạm trang phục/biểu trưng',
    severity: 'high',
  },
  {
    pattern: /\bquân đội\b/gi,
    label: 'Quân đội',
    replacement: 'dã ngoại',
    reason: 'Từ khóa quân sự bị hạn chế trên Shopee & TikTok Shop',
    severity: 'high',
  },
  {
    pattern: /\bbộ đội\b/gi,
    label: 'Bộ đội',
    replacement: 'form cứng cáp',
    reason: 'Dễ bị đánh dấu hàng quân trang không phép',
    severity: 'high',
  },
  {
    pattern: /\bphòng 7\b/gi,
    label: 'Phòng 7',
    replacement: 'P7',
    reason: 'Nên viết tắt thành P7 để tránh bộ lọc từ khóa đơn vị',
    severity: 'high',
  },
  {
    pattern: /\bcông ty 19-5\b|\bcông ty 19\/5\b|\b19\/5\b/gi,
    label: 'Công ty 19-5 / 19/5',
    replacement: '19-5',
    reason: 'Nên rút gọn ký hiệu thành 19-5 an toàn hơn',
    severity: 'medium',
  },
  {
    pattern: /\bcscđ\b|\bcsgt\b|\b113\b/gi,
    label: 'CSCĐ / CSGT / 113',
    replacement: 'P7',
    reason: 'Viết tắt tên lực lượng vẫn có nguy cơ bị AI sàn quét',
    severity: 'high',
  },
  {
    pattern: /\bchống đạn\b/gi,
    label: 'Chống đạn',
    replacement: 'chịu va đập cao',
    reason: 'Từ khóa vũ khí/bảo hộ quân sự bị cấm',
    severity: 'high',
  },
  {
    pattern: /\bchính hãng 100%\b/gi,
    label: 'Chính hãng 100%',
    replacement: 'chuẩn form cao cấp',
    reason: 'Từ khẳng định tuyệt đối 100% dễ bị báo cáo nếu thiếu giấy ủy quyền',
    severity: 'medium',
  },
  {
    pattern: /\bcam kết\b|\btuyệt đối\b/gi,
    label: 'Cam kết / Tuyệt đối',
    replacement: 'đảm bảo chất lượng',
    reason: 'TikTok Shop hạn chế từ ngữ khẳng định tuyệt đối',
    severity: 'medium',
  },
  {
    pattern: /\brẻ nhất\b|\btốt nhất\b|\bsố 1\b/gi,
    label: 'Rẻ nhất / Tốt nhất / Số 1',
    replacement: 'giá tốt tối ưu',
    reason: 'Từ khóa so sánh nhất vi phạm chính sách quảng cáo',
    severity: 'medium',
  },
  {
    pattern: /\bzalo\b|\bfacebook\b|\bsđt\b|\bhotline\b/gi,
    label: 'Zalo / SĐT / Facebook',
    replacement: '(inbox shop trên sàn)',
    reason: 'Sàn cấm điều hướng giao dịch ra ngoài qua Zalo/SĐT',
    severity: 'high',
  },
  {
    pattern: /\bfake\b|\brep 1:1\b|\bsuper fake\b/gi,
    label: 'Fake / Rep 1:1',
    replacement: 'phiên bản thời trang',
    reason: 'Từ khóa hàng giả dẫn đến khóa shop vĩnh viễn',
    severity: 'high',
  },
];

interface MatchOccurrence {
  rule: SensitiveRule;
  matchedText: string;
}

function analyzeAndSanitize(text: string): {
  matches: MatchOccurrence[];
  sanitized: string;
} {
  const matches: MatchOccurrence[] = [];
  let sanitized = text;

  for (const rule of SENSITIVE_RULES) {
    const found = text.match(rule.pattern);
    if (found) {
      for (const f of found) {
        matches.push({ rule, matchedText: f });
      }
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
  }

  return { matches, sanitized };
}

function HighlightedPreview({ text }: { text: string }) {
  const combinedRegex = useMemo(() => {
    const sources = SENSITIVE_RULES.map((r) => r.pattern.source);
    return new RegExp(`(${sources.join('|')})`, 'gi');
  }, []);

  if (!text) {
    return <span className="text-slate-400 italic">Chưa có nội dung...</span>;
  }

  const parts = text.split(combinedRegex);
  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isHit = SENSITIVE_RULES.some((r) => {
          r.pattern.lastIndex = 0;
          return r.pattern.test(part);
        });
        if (isHit) {
          return (
            <mark
              key={idx}
              className="bg-rose-100 text-rose-800 font-bold px-1 rounded underline decoration-rose-500 decoration-2"
            >
              {part}
            </mark>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}

const SAMPLE_RISKY_TITLE =
  'Mũ bảo hiểm Công An Hành Chính Kinh Tế Phòng 7 Công ty 19-5 Chính hãng 100% kèm kính khói';
const SAMPLE_RISKY_DESC = `Mũ bảo hiểm mẫu Cảnh sát cơ động / Bộ Công An cực kỳ chắc chắn, cam kết rẻ nhất thị trường!
- Có sẵn mẫu 19/5, HCKT, P7 siêu bền chống đạn nhẹ.
- Tặng chốt kính dự phòng, kính khói chống chói.
- Khách mua sỉ nhắn Zalo hoặc gọi Hotline để được giá tốt nhất!`;

export function ListingSanitizerView({ onNotify }: ListingSanitizerViewProps) {
  const [channel, setChannel] = useState<'Shopee' | 'TikTok'>('Shopee');
  const [title, setTitle] = useState<string>(SAMPLE_RISKY_TITLE);
  const [description, setDescription] = useState<string>(SAMPLE_RISKY_DESC);

  const titleAnalysis = useMemo(() => analyzeAndSanitize(title), [title]);
  const descAnalysis = useMemo(
    () => analyzeAndSanitize(description),
    [description]
  );

  const allMatches = useMemo(() => {
    const unique = new Map<string, MatchOccurrence>();
    for (const m of [...titleAnalysis.matches, ...descAnalysis.matches]) {
      unique.set(m.matchedText.toLowerCase(), m);
    }
    return Array.from(unique.values());
  }, [titleAnalysis.matches, descAnalysis.matches]);

  const scores = useMemo(() => {
    let safety = 100;
    for (const m of [...titleAnalysis.matches, ...descAnalysis.matches]) {
      safety -= m.rule.severity === 'high' ? 14 : 7;
    }
    safety = Math.max(5, Math.min(100, safety));

    // SEO Score
    let seo = 30;
    const cleanTitle = titleAnalysis.sanitized.trim();
    const cleanDesc = descAnalysis.sanitized.trim();

    if (cleanTitle.length >= 45 && cleanTitle.length <= 120) seo += 25;
    else if (cleanTitle.length >= 25) seo += 12;

    if (/(mũ bảo hiểm|nón bảo hiểm)/i.test(cleanTitle)) seo += 15;
    if (/(hckt|p7|19-5)/i.test(cleanTitle)) seo += 10;
    if (/(kính|chốt|combo|abs|chống uv|freeship)/i.test(cleanTitle + ' ' + cleanDesc))
      seo += 10;
    if (cleanDesc.length >= 80) seo += 10;

    if (allMatches.length > 0) {
      seo = Math.max(20, seo - allMatches.length * 5);
    }

    return {
      safety,
      seo: Math.min(100, seo),
    };
  }, [titleAnalysis, descAnalysis, allMatches.length]);

  const handleAutoSanitizeApply = () => {
    setTitle(titleAnalysis.sanitized);
    setDescription(descAnalysis.sanitized);
    onNotify(
      'success',
      'Đã tự động thay thế toàn bộ từ khóa nhạy cảm sang ký hiệu an toàn (HCKT, P7, 19-5)!'
    );
  };

  const handleCopy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text);
    onNotify('info', `Đã copy ${label} chuẩn an toàn.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            Trợ lý Kiểm duyệt & Chuẩn hóa Nội dung Đăng Sàn
          </h2>
          <p className="text-sm text-slate-500">
            Quét từ khóa nhạy cảm dễ bị Shopee / TikTok khóa bài và tự động chuyển đổi sang ký hiệu an toàn (`HCKT`, `P7`, `19-5`).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTitle(SAMPLE_RISKY_TITLE);
              setDescription(SAMPLE_RISKY_DESC);
            }}
            className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Nạp mẫu lỗi để test
          </button>
          <button
            type="button"
            onClick={handleAutoSanitizeApply}
            disabled={allMatches.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 shadow-sm"
          >
            <Wand2 className="w-4 h-4" />
            <span>Tự động Chuẩn hóa An toàn</span>
          </button>
        </div>
      </div>

      {/* Scores Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">
              Điểm An Toàn ({channel})
            </div>
            <div
              className={`text-2xl font-extrabold mt-1 ${
                scores.safety >= 85
                  ? 'text-emerald-600'
                  : scores.safety >= 60
                    ? 'text-amber-600'
                    : 'text-rose-600'
              }`}
            >
              {scores.safety}/100
            </div>
          </div>
          {scores.safety >= 85 ? (
            <ShieldCheck className="w-9 h-9 text-emerald-500" />
          ) : (
            <ShieldAlert className="w-9 h-9 text-rose-500" />
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">
              Điểm Chuẩn SEO Tìm kiếm
            </div>
            <div className="text-2xl font-extrabold text-indigo-600 mt-1">
              {scores.seo}/100
            </div>
          </div>
          <Sparkles className="w-9 h-9 text-indigo-500" />
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">
              Sàn kiểm duyệt mục tiêu
            </div>
            <div className="flex gap-1.5 mt-2">
              {(['Shopee', 'TikTok'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border ${
                    channel === ch
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200'
                  }`}
                >
                  {ch === 'TikTok' ? 'TikTok Shop' : 'Shopee'}
                </button>
              ))}
            </div>
          </div>
          <div className="text-right">
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                allMatches.length > 0
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-emerald-100 text-emerald-700'
              }`}
            >
              {allMatches.length > 0
                ? `${allMatches.length} từ rủi ro`
                : 'Sạch từ cấm'}
            </span>
          </div>
        </div>
      </div>

      {/* Main Split Editor & Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Input + Highlighted Violations */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">
                  1. Tiêu đề sản phẩm gốc ({title.length}/120 ký tự)
                </label>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Nhập tiêu đề sản phẩm..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                2. Mô tả chi tiết gốc
              </label>
              <textarea
                rows={6}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Nhập mô tả sản phẩm..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Highlighted Danger Scan */}
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-rose-500" />
                <span>Soi trực tiếp từ khóa nhạy cảm (bôi đỏ):</span>
              </div>
              <div className="text-xs font-semibold text-slate-900 bg-white p-2.5 rounded-lg border border-slate-200">
                <HighlightedPreview text={title} />
              </div>
              <div className="text-xs text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200 whitespace-pre-line">
                <HighlightedPreview text={description} />
              </div>
            </div>
          </div>

          {/* Detected Rules Breakdown */}
          {allMatches.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-rose-800 uppercase tracking-wider">
                Chi tiết {allMatches.length} từ khóa cần xử lý
              </div>
              <div className="space-y-2">
                {allMatches.map((m, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-rose-200 px-3 py-2 flex items-start justify-between gap-3 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-rose-700 line-through">
                          {m.matchedText}
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                          {m.rule.replacement}
                        </span>
                      </div>
                      <div className="text-slate-500 mt-0.5">{m.rule.reason}</div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        m.rule.severity === 'high'
                          ? 'bg-rose-600 text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.rule.severity === 'high' ? 'Rủi ro cao' : 'Cảnh báo'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Sanitized Output Ready to Copy */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Bản Chuẩn Hóa An Toàn (Sẵn sàng đăng {channel})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tự động chuyển đổi từ khóa nhạy cảm sang ký hiệu viết tắt an toàn.
                  </p>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700">
                  Tiêu đề chuẩn hóa ({titleAnalysis.sanitized.length} ký tự)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('Tiêu đề', titleAnalysis.sanitized)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy nhanh Tiêu đề</span>
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-sm font-bold text-slate-900">
                {titleAnalysis.sanitized}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700">
                  Mô tả chi tiết chuẩn hóa
                </span>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy('Mô tả', descAnalysis.sanitized)
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-bold hover:bg-indigo-100"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy nhanh Mô tả</span>
                </button>
              </div>
              <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200 text-sm text-slate-800 whitespace-pre-line min-h-[180px]">
                {descAnalysis.sanitized}
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
            <div className="font-bold text-slate-800">
              Mẹo tối ưu SEO & Tỷ lệ duyệt bài:
            </div>
            <ul className="list-disc pl-4 space-y-0.5">
              <li>
                Dùng mã ký hiệu quen thuộc với khách hàng như <strong>HCKT</strong>, <strong>P7</strong>, <strong>19-5</strong> thay cho tên đơn vị đầy đủ.
              </li>
              <li>
                Bổ sung từ khóa kỹ thuật: <em>Nhựa ABS nguyên sinh, Kính khói chống UV, Lót tháo rời</em> để tăng điểm SEO tìm kiếm.
              </li>
              <li>
                Tuyệt đối không để SĐT / Zalo trong ảnh bìa và phần mô tả để tránh bị khóa shop.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
