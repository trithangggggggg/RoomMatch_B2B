import React, { useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import api from '../../apis/axiosClient';
import { Signature, SignatureForm } from './Signature';
import './document.css';
import { printElement } from '../../utils/printElement';
import { maskedIdentityCard } from '../../utils/identityCard';
import { useAuth } from '../../store/AuthContext';
import { Printer, X } from 'lucide-react';

// Inline styles also travel with the document into the print iframe.
const paragraphStyle: React.CSSProperties = { textIndent: '1.5em', margin: '0 0 0.5em' };
const partyStyle: React.CSSProperties = { paddingInlineStart: '1.5em', breakInside: 'avoid', marginBottom: '1em' };

interface ContractDetailModalProps {
  open: boolean;
  contract: any;
  onClose: () => void;

  preview?: boolean;
  onSign?: (ink: string) => Promise<void>;
  showTerminate?: boolean;
  onTerminate?: (id: number) => void;
}

const statusMap: Record<string, string> = {
  PENDING_CONFIRM: 'Chờ người thuê ký',
  PENDING: 'Chờ xác nhận',
  ACTIVE: 'Đang hiệu lực',
  EXPIRED: 'Đã hết hạn',
  TERMINATED: 'Đã hủy hợp đồng',
};

export const ContractDetailModal: React.FC<ContractDetailModalProps> = ({
  open,
  contract: summary,
  preview = false,
  onSign,
  onClose,
  showTerminate = false,
  onTerminate,
}) => {
  const detailPrintRef = useRef<HTMLDivElement>(null);
  const { user } = useAuth();

  const fetchDocument = !!(open && summary && (summary.documentStyle || user?.role === 'ADMIN') && !preview);
  const doc = useQuery({
    queryKey: ['contract-document', user?.id, summary?.id, summary?.status],
    enabled: fetchDocument,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => api.get('/v1/contracts/' + summary.id, { signal }).then(r => r.data),
  });
  if (!open || !summary) return null;
  if (fetchDocument && (!doc.data || doc.isError)) return <div className="modal-overlay">
    <div className="modal-content" role="dialog" style={{ padding: 20 }}>
      {doc.isError ? 'Không thể mở hợp đồng. Hãy kiểm tra quyền truy cập và thử lại.' : 'Đang mở hợp đồng…'}
      <button className="btn btn-outline" onClick={onClose}>Đóng</button>
    </div>
  </div>;
  const contract = fetchDocument ? doc.data : summary;
  const modern = contract.documentStyle === 'modern';
  const minimal = contract.documentStyle === 'minimal';
  const ownCard = user?.role === 'ADMIN' || (user?.id != null && user.id === contract.tenantId);

  const handlePrintDetail = () => {
    printElement(detailPrintRef.current, preview ? "Dự thảo hợp đồng" : `Hợp đồng #${contract.id}`);
  };

  return (
    <div className="agreement-dialog" role="dialog" aria-modal="true" aria-label="Hợp đồng thuê phòng" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.7)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1100, padding: '1rem'
    }}>
      <div className="auth-card" style={{
        width: '100%', maxWidth: '800px', margin: '0',
        height: '90vh', display: 'flex', flexDirection: 'column'
      }}>
        <div className="agreement-bar">
          <h3>{preview ? 'Xem trước và ký' : 'Hợp đồng #' + contract.id}</h3>
          <div>
            <button className="btn btn-primary btn-sm" onClick={handlePrintDetail} style={{ backgroundColor: '#28a745', borderColor: '#28a745' }}>
                <Printer size={16} /> In / Xuất PDF
              </button>
            {showTerminate && contract.status === 'ACTIVE' && (
              <button
                className="btn btn-outline btn-sm"
                style={{ color: '#dc3545', borderColor: '#dc3545' }}
                onClick={() => onTerminate && onTerminate(contract.id)}
              >
                <X size={16} /> Hủy hợp đồng
              </button>
            )}
            <button className="btn btn-outline btn-sm" onClick={onClose}>
              <X size={16} /> Đóng
            </button>
          </div>
        </div>

        <div className="agreement-scroll">
          <div className="contract-paper" ref={detailPrintRef} style={{
            backgroundColor: 'white', padding: 'clamp(16px,4vw,48px)', overflowWrap: 'anywhere', borderTop: modern ? '7px solid #136643' : 'none',
            fontFamily: modern || minimal ? 'Arial, sans-serif' : '"Times New Roman", Times, serif', fontSize: 'clamp(14px,2vw,16px)',
            color: 'black', lineHeight: '1.6', textAlign: 'left',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)', minHeight: '100%'
          }}>
            {!minimal && <div style={{ textAlign: 'center', fontWeight: 'bold', marginBottom: '20px' }}>
              CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM<br />
              Độc lập – Tự do – Hạnh phúc<br />
              ---o0o---
            </div>}

            <h2 style={{ textAlign: 'center', fontSize: '16pt', color: modern ? '#136643' : '#111', fontWeight: 'bold', margin: '24px 0 20px' }}>{contract.documentTitle || 'HỢP ĐỒNG THUÊ PHÒNG TRỌ'}</h2>

            <div style={{ marginBottom: '20px' }}>
              <p style={paragraphStyle}>Ngày lập: {preview ? 'Dự thảo' : contract.createdAt ? new Date(contract.createdAt).toLocaleDateString('vi-VN') : ''} tại địa chỉ: {contract.roomAddress}</p>
              <p style={paragraphStyle}>Chúng tôi gồm:</p>
            </div>

            <div style={partyStyle}>
              <p style={{ fontWeight: 'bold', marginInlineStart: '-1.5em' }}>1. Đại diện bên cho thuê phòng trọ (Bên A):</p>
              <p>Ông/bà: {contract.landlordName}</p>
              {contract.landlordDob && <p>Sinh ngày: {contract.landlordDob}</p>}
              <p>Nơi đăng ký HK: {contract.landlordHktt}</p>
              <p>CMND/CCCD số: {contract.landlordCmnd}
                {contract.landlordCmndDate && <> cấp ngày {contract.landlordCmndDate}</>}
                {contract.landlordCmndPlace && <> tại {contract.landlordCmndPlace}</>}
              </p>
              <p>Số điện thoại: {contract.landlordPhone}</p>
            </div>

            <div style={partyStyle}>
              <p style={{ fontWeight: 'bold', marginInlineStart: '-1.5em' }}>2. Bên thuê phòng trọ (Bên B):</p>
              <p>Ông/bà: {contract.tenantName}</p>
              {contract.tenantDob && <p>Sinh ngày: {contract.tenantDob}</p>}
              <p>Nơi đăng ký HK thường trú: {contract.tenantHktt}</p>
              <p>Số CMND/CCCD: {(ownCard ? contract.tenantCmnd : maskedIdentityCard(contract.tenantCmnd)) || 'Chưa cập nhật'}
                {ownCard && contract.tenantCmndDate && <> cấp ngày {contract.tenantCmndDate}</>}
                {ownCard && contract.tenantCmndPlace && <> tại {contract.tenantCmndPlace}</>}
              </p>
              <p>Số điện thoại: {contract.tenantPhone}</p>
            </div>

            <div style={{ marginBottom: '20px' }}>
              <p style={paragraphStyle}>Sau khi bàn bạc trên tinh thần dân chủ, hai bên cùng có lợi, cùng thống nhất như sau:</p>
              <p style={paragraphStyle}>Bên A đồng ý cho bên B thuê 01 phòng ở (Phòng: {contract.roomNumber}, Tầng: {contract.floorNumber}) tại địa chỉ: {contract.roomAddress}</p>
              <p>Giá thuê: <strong>{contract.monthlyRent?.toLocaleString('vi-VN')} đ/tháng</strong></p>
              <p>Hình thức thanh toán: {contract.paymentMethod}</p>
              <p style={paragraphStyle}>Tiền điện {contract.electricityPrice?.toLocaleString('vi-VN')} đ/kWh tính theo chỉ số công tơ, thanh toán vào cuối các tháng.</p>
              <p style={paragraphStyle}>Tiền nước: {contract.waterPrice?.toLocaleString('vi-VN')} đ/người thanh toán vào đầu các tháng.</p>
              <p>Tiền đặt cọc: {contract.depositAmount?.toLocaleString('vi-VN')} đ</p>
              <p style={paragraphStyle}>Hợp đồng có giá trị kể từ ngày <strong>{contract.startDate}</strong> đến ngày <strong>{contract.endDate}</strong></p>
              <p>
                Trạng thái:{' '}
                <strong>
                  {statusMap[contract.status] || contract.status}
                </strong>
              </p>
              {!contract.documentStyle && contract.notes && <p>Ghi chú: {contract.notes}</p>}
            </div>

            {contract.customTerms || contract.documentPages?.length ? <>
              {contract.customTerms?.split(/\r?\n/).map((line: string, index: number) => (
                <p key={index} style={{ ...paragraphStyle, whiteSpace: 'pre-wrap', minHeight: '1em' }}>{line}</p>
              ))}
              {contract.documentPages?.map((page: string, index: number) =>
                <figure key={index} style={{ margin: '14px 0', breakBefore: 'page', breakInside: 'avoid' }}>
                  <figcaption>Trang tài liệu {index + 1}/{contract.documentPages.length}</figcaption>
                  <img src={'data:image/jpeg;base64,' + page} alt={'Trang ' + (index + 1)} style={{ width: '100%', maxHeight: '245mm', objectFit: 'contain' }} />
                </figure>)}
            </> : <><div style={{ marginBottom: '20px' }}>
              <p style={{ fontWeight: 'bold' }}>TRÁCH NHIỆM CỦA CÁC BÊN</p>
              <p style={{ fontWeight: 'bold', textDecoration: 'underline' }}>* Trách nhiệm của bên A:</p>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                <li>Tạo mọi điều kiện thuận lợi để bên B thực hiện theo hợp đồng.</li>
                <li>Cung cấp nguồn điện, nước, wifi cho bên B sử dụng.</li>
              </ul>
              <p style={{ fontWeight: 'bold', textDecoration: 'underline', marginTop: '10px' }}>* Trách nhiệm của bên B:</p>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                <li>Thanh toán đầy đủ các khoản tiền theo đúng thỏa thuận.</li>
                <li>Bảo quản các trang thiết bị và cơ sở vật chất của bên A trang bị cho ban đầu (làm hỏng phải sửa, mất phải đền).</li>
                <li>Không được tự ý sửa chữa, cải tạo cơ sở vật chất khi chưa được sự đồng ý của bên A.</li>
                <li>Giữ gìn vệ sinh trong và ngoài khuôn viên của phòng trọ.</li>
                <li>Bên B phải chấp hành mọi quy định của pháp luật Nhà nước và quy định của địa phương.</li>
                <li>Nếu bên B cho khách ở qua đêm thì phải báo và được sự đồng ý của chủ nhà đồng thời phải chịu trách nhiệm về các hành vi vi phạm pháp luật của khách trong thời gian ở lại.</li>
              </ul>
            </div>

            <div style={{ marginBottom: '40px' }}>
              <p style={{ fontWeight: 'bold' }}>TRÁCH NHIỆM CHUNG</p>
              <ul style={{ margin: 0, paddingLeft: '20px' }}>
                <li>Hai bên phải tạo điều kiện cho nhau thực hiện hợp đồng.</li>
                <li>Trong thời gian hợp đồng còn hiệu lực nếu bên nào vi phạm các điều khoản đã thỏa thuận thì bên còn lại có quyền đơn phương chấm dứt hợp đồng; nếu sự vi phạm hợp đồng đó gây tổn thất cho bên bị vi phạm hợp đồng thì bên vi phạm hợp đồng phải bồi thường thiệt hại.</li>
                <li>Một trong hai bên muốn chấm dứt hợp đồng trước thời hạn thì phải báo trước cho bên kia ít nhất 30 ngày và hai bên phải có sự thống nhất.</li>
                <li>Bên A phải trả lại tiền đặt cọc cho bên B.</li>
                <li>Bên nào vi phạm điều khoản chung thì phải chịu trách nhiệm trước pháp luật.</li>
                <li>Hợp đồng được lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ một bản.</li>
              </ul>
            </div>

            </>}
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, breakInside: 'avoid', marginTop: 24 }}>
              <div style={{ textAlign: 'center', flex: 1 }}>
                <p style={{ fontWeight: 'bold' }}>ĐẠI DIỆN BÊN B</p>
                <p style={{ fontStyle: 'italic', fontSize: '10pt' }}>(Ký, ghi rõ họ tên)</p>
                <Signature ink={contract.tenantInk} when={contract.tenantSignedAt} />
                <p style={{ fontWeight: 'bold' }}>{contract.tenantName}</p>
              </div>
              <div style={{ textAlign: 'center', flex: 1 }}>
                <p style={{ fontWeight: 'bold' }}>ĐẠI DIỆN BÊN A</p>
                <p style={{ fontStyle: 'italic', fontSize: '10pt' }}>(Ký, ghi rõ họ tên)</p>
                <Signature ink={contract.landlordInk} when={contract.landlordSignedAt} />
                <p style={{ fontWeight: 'bold' }}>{contract.landlordName}</p>
              </div>
            </div>
          </div>
          {onSign && (preview || contract.status === 'PENDING_CONFIRM') &&
            <SignatureForm key={contract.id ?? 'draft'} landlord={preview} onSign={onSign} />}
        </div>
      </div>
    </div>
  );
};
