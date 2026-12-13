import { TableSearch } from '../../components/common/TableControls';
import React, { useEffect, useState } from "react";
import { Eye, Star, Users, ChevronLeft, ChevronRight, CheckCircle, XCircle } from "lucide-react";
import Swal from "sweetalert2";
import api from "../../apis/axiosClient";
import { useAuth } from "../../store/AuthContext";
import { ContractDetailModal } from "../../components/contracts/ContractDetailModal";
import { ReviewModal } from "../../components/review/ReviewModal";
import { RoommateManagerModal } from "../../components/contracts/RoommateManagerModal";

export const TenantContracts: React.FC = () => {
  const { showToast } = useAuth();

  const [contracts, setContracts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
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

  const handleConfirmContract = async (contractId: number) => {
    const result = await Swal.fire({
      title: "Xác nhận ký hợp đồng?",
      text: "Sau khi xác nhận, hợp đồng sẽ có hiệu lực và hóa đơn kỳ đầu tiên sẽ được tạo.",
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Đồng ý ký hợp đồng",
      cancelButtonText: "Xem lại",
      confirmButtonColor: "#10b981",
    });
    if (!result.isConfirmed) return;
    try {
      await api.put(`/v1/contracts/tenant/${contractId}/confirm`);
      showToast("Ký xác nhận hợp đồng thành công!", "success");
      fetchContracts();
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
      fetchContracts();
    } catch (err: any) {
      showToast(err.response?.data?.message || "Không thể từ chối hợp đồng", "error");
    }
  };

  const fetchContracts = async () => {
    try {
      const res = await api.get(`/v1/contracts/tenant?size=1000`);
      setContracts(res.data.content || []);
    } catch {
      showToast("Không thể tải danh sách hợp đồng", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchContracts();
  }, []);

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

  const handleReviewSuccess = () => {
    showToast("Đánh giá thành công", "success");

    setContracts((prev) =>
      prev.map((item) =>
        item.id === reviewContract.id
          ? {
              ...item,
              reviewed: true,
            }
          : item,
      ),
    );

    setShowReviewModal(false);
    setReviewContract(null);
  };

  if (loading) {
    return <div style={{ padding: "2rem" }}>Đang tải...</div>;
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
                <th>Phòng</th>
                <th style={{ width: '180px' }}>Thời hạn</th>
                <th style={{ width: '120px' }}>Tiền cọc</th>
                <th style={{ width: '140px' }}>Trạng thái</th>
                <th style={{ width: '220px' }}>Thao tác</th>
              </tr>
            </thead>

            <tbody>
              {displayedContracts.map((contract) => (
                <tr key={contract.id}>
                  <td>
                    <strong>Phòng {contract.roomNumber || '—'}</strong>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-heading)', marginTop: '2px' }}>{contract.roomName}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{contract.roomAddress}</div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "#666",
                        marginTop: '4px'
                      }}
                    >
                      Chủ trọ: {contract.landlordName}
                    </div>
                  </td>

                  <td>
                    {contract.startDate} đến {contract.endDate}
                  </td>

                  <td>{contract.depositAmount?.toLocaleString("vi-VN")} đ</td>

                  <td>
                    <span className={`card-badge ${getContractStatusBadge(contract.status)}`} style={{ position: 'relative', top: 0, left: 0 }}>
                      {statusMap[contract.status] || contract.status}
                    </span>
                  </td>

                  <td>
                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <button
                        className="btn btn-outline btn-sm"
                        onClick={() => {
                          setSelectedContract(contract);
                          setShowDetailPreview(true);
                        }}
                      >
                        <Eye size={16} />
                        Xem chi tiết
                      </button>

                      {contract.status === 'PENDING_CONFIRM' && (
                        <>
                          <button
                            className="btn btn-primary btn-sm"
                            style={{ backgroundColor: '#10b981', borderColor: '#10b981' }}
                            onClick={() => handleConfirmContract(contract.id)}
                          >
                            <CheckCircle size={15} />
                            Ký xác nhận
                          </button>
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ color: '#ef4444', borderColor: '#ef4444' }}
                            onClick={() => handleRejectContract(contract.id)}
                          >
                            <XCircle size={15} />
                            Từ chối
                          </button>
                        </>
                      )}

                      {contract.status === 'ACTIVE' && (
                        <button
                          className="btn btn-outline btn-sm"
                          onClick={() => setRoommateContractId(contract.id)}
                        >
                          <Users size={16} />
                          Nhân khẩu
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
              ))}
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
        onClose={() => {
          setShowDetailPreview(false);
          setSelectedContract(null);
        }}
      />

      <RoommateManagerModal
        open={!!roommateContractId}
        contractId={roommateContractId}
        onClose={() => setRoommateContractId(null)}
      />

       <ReviewModal
        open={showReviewModal}
        roomId={reviewContract?.roomId}
        contractId={reviewContract?.id}
        onClose={() => {
          setShowReviewModal(false);
          setReviewContract(null);
        }}
        onSuccess={handleReviewSuccess}
      />
    </div>
  );
};
