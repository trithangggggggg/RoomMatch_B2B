import { HoldSummary } from './HoldActions';
import React from 'react';
import { RoomSummaryCard } from '../common/RoomSummaryCard';
import { StatusBadge } from '../common/StatusBadge';
import { MessageCircle, X } from 'lucide-react';

interface ViewingRequestDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  loading?: boolean;
  requestDetail: any;
  userRole?: 'TENANT' | 'LANDLORD' | 'ADMIN';
  onStartChat?: (partnerId: number, roomId: number) => void;
}

export const ViewingRequestDetailModal: React.FC<ViewingRequestDetailModalProps> = ({
  isOpen,
  onClose,
  loading = false,
  requestDetail,
  userRole = 'TENANT',
  onStartChat
}) => {
  if (!isOpen) return null;

  const formatViewingTime = (timeStr?: string) => {
    if (!timeStr) return 'Sớm nhất có thể';
    try {
      return new Date(timeStr).toLocaleString('vi-VN');
    } catch {
      return timeStr;
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" style={{ maxWidth: '720px' }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 style={{ margin: 0 }}>Chi tiết lịch hẹn</h3>
          <button type="button" className="close-btn" aria-label="Đóng" onClick={onClose}><X size={16} /></button>
        </div>

        <div className="modal-body">
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Đang tải...</div>
          ) : requestDetail ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1.25rem' }}>
              {/* Left Column: Room & Message Info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <strong style={{ display: 'block', marginBottom: '0.35rem' }}>Phòng trọ: </strong>
                  {requestDetail.room && <RoomSummaryCard room={requestDetail.room} />}
                </div>

                <div>
                  <strong>Thời gian hẹn xem: </strong> {formatViewingTime(requestDetail.preferredViewingTime)}
                </div>

                <div>
                  <strong>Lời nhắn: </strong>
                  <div style={{ padding: '8px', backgroundColor: 'var(--bg-body)', borderRadius: '4px', marginTop: '4px', fontSize: '0.85rem' }}>
                    {requestDetail.message || 'Không có lời nhắn'}
                  </div>
                </div>
              </div>

              {/* Right Column: Status & Contact Info */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <strong>Trạng thái:</strong>
                  <StatusBadge status={requestDetail.status} type="request" />
                    <HoldSummary item={requestDetail} />
                </div>

                {requestDetail.status === 'REJECTED' && requestDetail.rejectReason && (
                  <div style={{ padding: '0.75rem', backgroundColor: 'var(--danger-light)', borderRadius: '8px', border: '1px solid var(--danger)', fontSize: '0.85rem' }}>
                    <strong style={{ color: 'var(--danger)' }}>Lý do từ chối: </strong>
                    {requestDetail.rejectReason}
                  </div>
                )}

                {/* Landlord View -> Tenant Contact */}
                {userRole === 'LANDLORD' && requestDetail.tenant && (
                  <div>
                    <strong>Khách thuê: </strong>
                    <div style={{ marginTop: '0.5rem', padding: '0.75rem', backgroundColor: 'var(--bg-body)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                      <div style={{ fontWeight: 600, fontSize: '0.95rem' }}>{requestDetail.tenant.fullName}</div>
                      {requestDetail.tenant.phoneNumber && <div style={{ fontSize: '0.85rem', color: 'var(--text-main)', marginTop: '0.25rem' }}>📞 {requestDetail.tenant.phoneNumber}</div>}
                      {requestDetail.tenant.email && <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>✉️ {requestDetail.tenant.email}</div>}
                      {onStartChat && requestDetail.tenant.id && (
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ width: '100%', marginTop: '0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                          onClick={() => {
                            onClose();
                            onStartChat(requestDetail.tenant.id, requestDetail.room.id);
                          }}
                        >
                          <MessageCircle size={16} /> Nhắn tin ngay cho khách thuê
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Tenant View -> Landlord Contact */}
                {userRole === 'TENANT' && (requestDetail.status === 'ACCEPTED' || requestDetail.status === 'DEPOSIT_SUBMITTED' || requestDetail.status === 'DEPOSIT_CONFIRMED' || requestDetail.room?.landlord?.id) && (
                  <div style={{ padding: '1rem', backgroundColor: 'var(--bg-body)', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                    <strong style={{ color: 'var(--success)' }}>Thông tin liên hệ chủ trọ:</strong>
                    {requestDetail.landlordName && <div style={{ marginTop: '0.5rem', fontSize: '0.85rem' }}>Họ tên: <strong>{requestDetail.landlordName}</strong></div>}
                    {requestDetail.landlordPhone && <div style={{ fontSize: '0.85rem' }}>📞 SĐT: <strong>{requestDetail.landlordPhone}</strong></div>}
                    {requestDetail.landlordEmail && <div style={{ fontSize: '0.85rem' }}>✉️ Email: <strong>{requestDetail.landlordEmail}</strong></div>}
                    {onStartChat && requestDetail.room?.landlord?.id && (
                      <button
                        className="btn btn-primary btn-sm"
                        style={{ width: '100%', marginTop: '0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                        onClick={() => {
                          onClose();
                          onStartChat(requestDetail.room.landlord.id, requestDetail.room.id);
                        }}
                      >
                        <MessageCircle size={16} /> Nhắn tin ngay cho Chủ trọ
                      </button>
                    )}
                  </div>
                )}

                <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 'auto' }}>
                  Ngày tạo: {new Date(requestDetail.createdAt).toLocaleString('vi-VN')}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)' }}>Không thể tải thông tin.</div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline btn-sm" onClick={onClose}>
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
