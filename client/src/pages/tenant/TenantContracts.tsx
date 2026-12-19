import { DisputeDialog } from '../../components/modals/DisputeDialog';
import { usePortalQuery, type PortalPage } from '../../hooks/usePortalQuery';
import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import { TableSearch } from '../../components/common/TableControls';
import React, { useEffect, useState } from "react";
import { Eye, Star, Users, ChevronLeft, ChevronRight, CheckCircle, XCircle } from "lucide-react";
import Swal from "sweetalert2";
import api from "../../apis/axiosClient";
import { useAuth } from "../../store/AuthContext";
import { ContractDetailModal } from "../../components/contracts/ContractDetailModal";
import { contractDeviceHeaders } from "../../utils/contractDevice";
import { ReviewModal } from "../../components/review/ReviewModal";
import { RoommateManagerModal } from "../../components/contracts/RoommateManagerModal";

export const TenantContracts: React.FC = () => {
  const { showToast } = useAuth();

  const [tableFilter, setTableFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const [selectedContract, setSelectedContract] = useState<any>(null);
  const [showDetailPreview, setShowDetailPreview] = useState(false);

  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewContract, setReviewContract] = useState<any>(null);
  const [roommateContractId, setRoommateContractId] = useState<number | null>(null);

  const statusMap: Record<string, string> = {
    PENDING_CONFIRM: "Chờ bạn ký xác nhận",
    ACTIVE: "Đang hiệu lực",
    EXPIRED: "Đã hết hạn",
    TERMINATED: "Đã hủy hợp đồng",
  };

  const getContractStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING_CONFIRM':
        return 'badge-pending';
      case 'ACTIVE':
        return 'badge-displaying';
      case 'EXPIRED':
        return 'badge-hidden';
      case 'TERMINATED':
        return 'badge-rented';
      default:
        return 'badge-hidden';
    }
  };

  const handleConfirmContract = async (contractId: number, commercial: boolean) => {
    const result = await Swal.fire({
      title: "Xác nhận ký hợp đồng?",
      text: "Sau khi xác nhận, hợp đồng sẽ có hiệu lực và hóa đơn kỳ đầu tiên sẽ được tạo."
        + (commercial ? " Quà dọn phòng nếu đủ điều kiện sẽ được trừ trực tiếp trên hóa đơn này." : ""),
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng ý ký hợp đồng",
      cancelButtonText: "Xem lại",
      confirmButtonColor: "#10b981",
    });
    if (!result.isConfirmed) return;
    try {
      await api.put(`/v1/contracts/tenant/${contractId}/confirm`, undefined, { headers: commercial ? contractDeviceHeaders() : {} });
      showToast("Ký xác nhận hợp đồng thành công!", "success");
    } catch (err: any) {
      showToast(err.response?.data?.message || "Không thể xác nhận hợp đồng", "error");
    }
  };

  const handleRejectContract = async (contractId: number) => {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: "Từ chối dự thảo hợp đồng?",
      input: "text",
      inputPlaceholder: "Nhập lý do từ chối (không bắt buộc)...",
      showCancelButton: true,
      confirmButtonText: "Từ chối",
      cancelButtonText: "Hủy",
      confirmButtonColor: "#ef4444",
    });
    if (!isConfirmed) return;
    try {
      await api.put(`/v1/contracts/tenant/${contractId}/reject`, null, { params: { reason } });
      showToast("Đã từ chối dự thảo hợp đồng", "info");
    } catch (err: any) {
      showToast(err.response?.data?.message || "Không thể từ chối hợp đồng", "error");
    }
  };

  const handleConfirmDepositSettlement = async (contract: any) => {
    const res = await Swal.fire({
      title: `Đồng ý thanh lý cọc HĐ #${contract.id}?`,
      text: `Chủ trọ đề xuất khấu trừ ${(contract.settlementDeductionAmount || 0).toLocaleString('vi-VN')} đ (${contract.settlementReason || 'không ghi chú'}). Sàn sẽ hoàn ${(contract.settlementRefundAmount || 0).toLocaleString('vi-VN')} đ về cho bạn.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Đồng ý hoàn cọc',
      cancelButtonText: 'Xem lại',
      confirmButtonColor: '#087c28',
    });
    if (!res.isConfirmed) return;
    try {
      await api.put(`/v1/contracts/${contract.id}/deposit/tenant-confirm`);
      showToast('Đã đồng ý thanh lý! Sàn sẽ chuyển khoản hoàn cọc cho bạn.', 'success');
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Không thể xác nhận thanh lý', 'error');
    }
  };

  const [dispute, setDispute] = useState<{ id: number; settlementDeductionAmount?: number } | null>(null);

  const { data, isPending: loading, refetch } = usePortalQuery<PortalPage<any>>('contracts', `/v1/contracts/tenant?size=1000`);
  const contracts = data?.content ?? [];

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const filteredContracts = contracts.filter(c => !tableFilter || (c.status) === tableFilter).filter(c => 
    !searchQuery ||
    c.landlordName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.roomName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.roomNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    c.roomAddress?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalPages = Math.ceil(filteredContracts.length / ITEMS_PER_PAGE);
  const displayedContracts = filteredContracts.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );


  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div className="animate-fadeIn">
      <div className="portal-title-row">
        <h2>Hợp đồng của tôi</h2>
      </div>

      {contracts.length > 0 && (
        <TableSearch query={searchQuery} onQuery={setSearchQuery} placeholder="Tìm theo chủ trọ, phòng, địa chỉ..."
            filter={tableFilter} onFilter={value => { setTableFilter(value); setCurrentPage(1); }}
            label="Tất cả trạng thái" options={statusMap} />
      )}

      {contracts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">📄</div>
          <h3>Chưa có hợp đồng</h3>
          <p>Bạn chưa có hợp đồng nào.</p>
        </div>
      ) : filteredContracts.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">🔎</div>
          <h3>Không tìm thấy kết quả</h3>
          <p>Không có hợp đồng nào phù hợp với từ khóa tìm kiếm.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="portal-table">
            <thead>
              <tr>
                <th>Hợp đồng & Phòng trọ</th>
                <th>Chủ trọ</th>
                <th>Thời hạn</th>
                <th>Giá thuê & Cọc</th>
                <th>Trạng thái</th>
                <th style={{ textAlign: 'right' }}>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {displayedContracts.map((contract) => {
                const fmtDate = (d?: string) => {
                  if (!d) return '—';
                  const m = d.match(/^(\d{4})-(\d{2})-(\d{2})/);
                  return m ? `${m[3]}/${m[2]}/${m[1]}` : d;
                };
                return (
                <tr key={contract.id}>
                  <td data-mobile="title">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--primary)', background: 'var(--primary-light)', padding: '1px 6px', borderRadius: '6px', flexShrink: 0 }}>
                        #{contract.id}
                      </span>
                      <strong style={{ color: 'var(--text-heading)' }}>Phòng {contract.roomNumber || '—'} · {contract.roomName}</strong>
                    </div>
                    <div className="table-subtext">{contract.roomAddress}</div>
                  </td>

                  <td data-label="Chủ trọ" className="table-cell-nowrap">
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{contract.landlordName || '—'}</div>
                    {contract.landlordPhone && <div className="table-subtext">📞 {contract.landlordPhone}</div>}
                  </td>

                  <td data-label="Thời hạn" className="table-cell-nowrap">
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)' }}>
                      {fmtDate(contract.startDate)} → {fmtDate(contract.endDate)}
                    </div>
                    <div className="table-subtext">{contract.paymentMethod || 'Chuyển khoản'}</div>
                  </td>

                  <td data-mobile="amount" data-label="Giá thuê và cọc" className="table-cell-nowrap">
                    <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {contract.monthlyRent ? `${contract.monthlyRent.toLocaleString("vi-VN")} đ/tháng` : '—'}
                    </div>
                    <div className="table-subtext">Cọc: {contract.depositAmount?.toLocaleString("vi-VN") || '0'} đ</div>
                    {contract.depositCustodyStatus && contract.depositCustodyStatus !== 'NOT_HELD' && (
                      <div className="table-subtext" style={{ color: contract.depositCustodyStatus === 'DISPUTED' ? 'var(--danger)' : 'var(--primary)', fontWeight: 600 }}>
                        {contract.depositCustodyStatus === 'HELD_BY_PLATFORM' && `🛡️ Sàn giữ hộ ${(contract.heldDepositAmount || 0).toLocaleString('vi-VN')} đ`}
                        {contract.depositCustodyStatus === 'SETTLEMENT_PROPOSED' && `Chủ đề xuất trừ ${(contract.settlementDeductionAmount || 0).toLocaleString('vi-VN')} đ · Hoàn ${(contract.settlementRefundAmount || 0).toLocaleString('vi-VN')} đ`}
                        {contract.depositCustodyStatus === 'DISPUTED' && '⚠️ Đang chờ Admin phân xử cọc'}
                        {contract.depositCustodyStatus === 'READY_TO_RELEASE' && `✅ Chờ Sàn hoàn ${(contract.settlementRefundAmount || 0).toLocaleString('vi-VN')} đ`}
                        {contract.depositCustodyStatus === 'RELEASED' && `✓ Đã hoàn ${(contract.settlementRefundAmount || 0).toLocaleString('vi-VN')} đ`}
                      </div>
                    )}
                  </td>

                  <td data-mobile="state" className="table-cell-nowrap">
                    <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {statusMap[contract.status] || contract.status}
                    </span>
                  </td>

                  <td data-mobile="actions" style={{ textAlign: 'right' }}>
                    <div className="table-action-group" style={{ justifyContent: 'flex-end' }}>
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setSelectedContract(contract);
                          setShowDetailPreview(true);
                        }}
                      >
                        <Eye size={14} /> Chi tiết
                      </button>

                      {contract.status === 'PENDING_CONFIRM' && (
                        <>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              if (!contract.documentStyle) return handleConfirmContract(contract.id, contract.commercialFeesEnabled);
                              setSelectedContract(contract);
                              setShowDetailPreview(true);
                            }}
                          >
                            <CheckCircle size={14} /> Ký xác nhận
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: '#ef4444', borderColor: '#ef4444' }}
                            onClick={() => handleRejectContract(contract.id)}
                          >
                            <XCircle size={14} /> Từ chối
                          </button>
                        </>
                      )}

                      {contract.depositCustodyStatus === 'SETTLEMENT_PROPOSED' && (
                        <>
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleConfirmDepositSettlement(contract)}
                          >
                            <CheckCircle size={14} /> Đồng ý hoàn cọc
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: '#ef4444', borderColor: '#ef4444' }}
                            onClick={() => setDispute(contract)}
                          >
                            <XCircle size={14} /> Khiếu nại
                          </button>
                        </>
                      )}

                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setRoommateContractId(contract.id)}
                        >
                          <Users size={14} /> Nhân khẩu
                        </button>
                      )}

                      {(contract.status === "TERMINATED" ||
                        contract.status === "EXPIRED") &&
                        (contract.reviewed ? (
                          <button className="btn btn-secondary btn-sm" disabled>
                            Đã đánh giá
                          </button>
                        ) : (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setReviewContract(contract);
                              setShowReviewModal(true);
                            }}
                          >
                            <Star size={16} />
                            Đánh giá
                          </button>
                        ))}
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '2rem' }}>
          <button 
            disabled={currentPage === 1} 
            onClick={() => setCurrentPage(currentPage - 1)}
            className="btn btn-outline btn-sm"
          >
            <ChevronLeft size={16} /> Trước
          </button>
          <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
            Trang {currentPage} / {totalPages}
          </span>
          <button 
            disabled={currentPage === totalPages} 
            onClick={() => setCurrentPage(currentPage + 1)}
            className="btn btn-outline btn-sm"
          >
            Sau <ChevronRight size={16} />
          </button>
        </div>
      )}
      <ContractDetailModal
        open={showDetailPreview}
        contract={selectedContract}
        onSign={selectedContract?.documentStyle ? async ink => {
          await api.put('/v1/contracts/tenant/' + selectedContract.id + '/confirm', { ink },
            { headers: selectedContract.commercialFeesEnabled ? contractDeviceHeaders() : {} });
          setShowDetailPreview(false);
          setSelectedContract(null);
          showToast('Đã ký hợp đồng và tạo hóa đơn kỳ đầu.', 'success');
          void refetch();
        } : undefined}
        onClose={() => {
          setShowDetailPreview(false);
          setSelectedContract(null);
        }}
      />

      <RoommateManagerModal
        key={roommateContractId}
        contract={contracts.find(c => c.id === roommateContractId)}
        onClose={() => setRoommateContractId(null)}
      />

       {dispute && <DisputeDialog title="Khiếu nại khấu trừ cọc" context={'Hợp đồng #' + dispute.id}
        explanation={'Chủ trọ đề xuất khấu trừ ' + (dispute.settlementDeductionAmount || 0).toLocaleString('vi-VN') + ' đ. Admin sẽ xem xét lý do bạn không đồng ý trước khi xử lý cọc.'}
        close={() => setDispute(null)} send={async reason => {
          await api.put('/v1/contracts/' + dispute.id + '/deposit/tenant-dispute', { reason });
          showToast('Đã gửi khiếu nại thanh lý cọc tới Admin Trozi.', 'info');
        }}/>}
      <ReviewModal
        open={showReviewModal}
        roomId={reviewContract?.roomId}
        contractId={reviewContract?.id}
        onClose={() => {
          setShowReviewModal(false);
          setReviewContract(null);
        }}
      />
    </div>
  );
};
