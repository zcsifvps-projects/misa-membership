import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface MembershipCertificateProps {
  memberName: string;
  membershipCategory: string;
  membershipTier: string;
  memberId: string;
  validFrom: string;
  validTo: string;
  signatory1Name: string;
  signatory1Title: string;
  signatory1Script?: string;
  signatory2Name?: string;
  signatory2Title?: string;
  signatory2Script?: string;
}

export const MembershipCertificate = ({
  memberName,
  membershipCategory,
  memberId,
  validFrom,
  validTo,
  signatory1Name,
  signatory1Title,
}: MembershipCertificateProps) => {
  return (
    <div className="flex flex-col items-center">
      <div className="cert-scale-wrap">
        <div className="certificate-wrapper">
          <div className="certificate-outer">
            <div className="cert-accent-top"></div>
            <div className="cert-body">
              <div className="cert-header">
                <img
                  src="/misa-logo.png"
                  alt="MISA Zambia"
                  className="cert-logo"
                  onError={(e) => (e.currentTarget.style.display = 'none')}
                />
                <div className="cert-org">
                  <p className="cert-org-name">Media Institute of Southern Africa</p>
                  <p className="cert-org-sub">MISA Zambia Chapter</p>
                </div>
              </div>

              <div className="cert-main">
                <p className="cert-awarded">This certificate is awarded to</p>
                <h1 className="cert-name">{memberName}</h1>
                <p className="cert-line">for being a bonafide member of MISA Zambia in the</p>
                <p className="cert-tier">{(membershipCategory || 'Individual').toUpperCase()} MEMBERSHIP CATEGORY</p>
                <p className="cert-desc">
                  This certificate serves as a symbol of recognition for their dedication and
                  contribution to a free, independent and pluralistic media in Zambia.
                </p>
              </div>

              <div className="cert-footer">
                <div className="cert-sig">
                  <p className="cert-sig-name">{signatory1Name}</p>
                  <p className="cert-sig-title">{signatory1Title}</p>
                  <p className="cert-sig-org">MISA Zambia</p>
                </div>
                <div className="official-seal">
                  <div className="seal-ring">
                    <div className="seal-center">
                      <span className="seal-t1">MISA</span>
                      <span className="seal-t2">ZAMBIA</span>
                      <span className="seal-diamond">◆</span>
                      <span className="seal-t3">OFFICIAL</span>
                      <span className="seal-t4">MEMBER</span>
                    </div>
                  </div>
                </div>
                <div className="cert-validity">
                  <p className="cert-validity-dates">{validFrom} — {validTo}</p>
                  <p className="cert-validity-label">Valid Period</p>
                  {memberId && memberId.startsWith('MZ-') && (
                    <>
                      <p className="cert-memberid">{memberId}</p>
                      <p className="cert-memberid-label">Member ID</p>
                    </>
                  )}
                </div>
              </div>

            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-4 mt-6 mb-8 print:hidden no-print">
        <Button onClick={() => window.print()} className="bg-slate-900 hover:bg-slate-800 text-white min-w-[160px] h-12 gap-2 shadow-lg transition-all hover:-translate-y-1">
          <Printer className="w-5 h-5" />
          Print / PDF
        </Button>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        :root {
          --misa-blue: #1e3a8a;
          --misa-blue-light: #3b82f6;
          --cert-gray: #e5e7eb;
          --cert-gray-line: #d1d5db;
        }
        .cert-scale-wrap { width: 100%; display: flex; justify-content: center; padding: 6mm 0; overflow: hidden; }
        .certificate-wrapper { transform-origin: top center; }
        .certificate-outer { width: 297mm; height: 210mm; background: #ffffff; border: 0.4mm solid var(--cert-gray-line); box-sizing: border-box; position: relative; font-family: 'Georgia', 'Times New Roman', serif; overflow: hidden; }
        .cert-accent-top { height: 7mm; width: 100%; background: linear-gradient(90deg, var(--misa-blue) 0%, var(--misa-blue-light) 100%); }
        .cert-body { padding: 18mm 26mm 16mm; height: calc(100% - 7mm); display: flex; flex-direction: column; box-sizing: border-box; }
        .cert-header { display: flex; align-items: center; gap: 7mm; padding-bottom: 11mm; border-bottom: 0.3mm solid var(--cert-gray); }
        .cert-logo { height: 22mm; width: auto; object-fit: contain; flex-shrink: 0; }
        .cert-org-name { font-size: 15pt; font-weight: 700; color: var(--misa-blue); margin: 0; line-height: 1.2; white-space: nowrap; }
        .cert-org-sub { font-size: 11pt; color: #6b7280; margin: 1.5mm 0 0; letter-spacing: 0.5px; }
        .cert-main { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 6mm 0; }
        .cert-awarded { font-size: 15pt; color: #4b5563; margin: 0 0 8mm; }
        .cert-name { font-size: 40pt; font-weight: 700; color: var(--misa-blue); margin: 0 0 6mm; letter-spacing: 0.5px; white-space: nowrap; }
        .cert-line { font-size: 13pt; color: #4b5563; margin: 4mm 0 2mm; }
        .cert-tier { font-size: 16pt; font-weight: 700; color: var(--misa-blue-light); letter-spacing: 1.5px; margin: 0 0 8mm; }
        .cert-desc { font-size: 12pt; color: #6b7280; max-width: 190mm; line-height: 1.6; margin: 0; }
        .cert-footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 8mm; padding-top: 12mm; border-top: 0.3mm solid var(--cert-gray); }
        .cert-sig { text-align: left; flex: 1; }
        .cert-sig-line { width: 65mm; border-bottom: 0.4mm solid #374151; margin-bottom: 2mm; }
        .cert-sig-name { font-size: 13pt; font-weight: 700; color: #111827; margin: 0; }
        .cert-sig-title { font-size: 10.5pt; color: #6b7280; margin: 0.5mm 0 0; }
        .cert-sig-org { font-size: 10.5pt; color: #6b7280; margin: 0; }
        .cert-validity { text-align: right; flex: 1; }
        .cert-validity-dates { font-size: 13pt; font-weight: 700; color: #111827; margin: 0; }
        .cert-validity-label { font-size: 10pt; color: #9ca3af; margin: 0.5mm 0 5mm; }
        .cert-memberid { font-size: 12pt; font-weight: 700; color: var(--misa-blue); margin: 0; letter-spacing: 0.5px; }
        .cert-memberid-label { font-size: 10pt; color: #9ca3af; margin: 0.5mm 0 0; }
        .official-seal { width: 32mm; height: 32mm; flex-shrink: 0; align-self: center; }
        .seal-ring { width: 100%; height: 100%; border-radius: 50%; background: repeating-conic-gradient(from 0deg, rgba(255,255,255,0.10) 0deg 6deg, rgba(255,255,255,0) 6deg 12deg), radial-gradient(circle at 50% 45%, #3b60c4 0%, var(--misa-blue) 55%, #16296b 100%); border: 1.4mm solid var(--misa-blue); box-shadow: 0 0 0 1mm #fff, 0 0 0 1.6mm var(--misa-blue-light), 0 1.5mm 4mm rgba(30,58,138,0.35); display: flex; align-items: center; justify-content: center; }
        .seal-center { width: 74%; height: 74%; border-radius: 50%; border: 0.4mm solid rgba(255,255,255,0.5); display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; text-align: center; line-height: 1.35; }
        .seal-t1 { font-size: 9pt; font-weight: 800; letter-spacing: 2px; }
        .seal-t2 { font-size: 6.5pt; letter-spacing: 3px; }
        .seal-diamond { font-size: 6pt; margin: 0.6mm 0; color: #cfe0ff; }
        .seal-t3 { font-size: 6.5pt; font-weight: 700; letter-spacing: 1.5px; }
        .seal-t4 { font-size: 6.5pt; letter-spacing: 1.5px; }
        @media screen { .certificate-wrapper { transform: scale(var(--cert-scale, 0.62)); } .cert-scale-wrap { height: calc(210mm * var(--cert-scale, 0.62) + 12mm); } }
        @media screen and (min-width: 1280px) { .certificate-wrapper { --cert-scale: 0.72; } .cert-scale-wrap { --cert-scale: 0.72; } }
        @media screen and (max-width: 1024px) { .certificate-wrapper { --cert-scale: 0.52; } .cert-scale-wrap { --cert-scale: 0.52; } }
        @media screen and (max-width: 768px)  { .certificate-wrapper { --cert-scale: 0.40; } .cert-scale-wrap { --cert-scale: 0.40; } }
        @media screen and (max-width: 480px)  { .certificate-wrapper { --cert-scale: 0.30; } .cert-scale-wrap { --cert-scale: 0.30; } }
        @media print {
          @page { size: A4 landscape; margin: 0; }
          html, body { padding: 0 !important; margin: 0 !important; background: #fff !important; width: 297mm; height: 210mm; }
          .no-print { display: none !important; }
          .cert-scale-wrap { height: auto !important; padding: 0 !important; overflow: visible !important; }
          .certificate-wrapper { transform: none !important; margin: 0 !important; }
          .certificate-outer { width: 297mm !important; height: 210mm !important; border: none !important; page-break-inside: avoid !important; break-inside: avoid !important; box-shadow: none !important; }
          * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
        }
      `}} />
    </div>
  );
};
