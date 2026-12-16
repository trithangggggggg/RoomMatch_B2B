import React from 'react';

interface StatusBadgeProps {
  status: string;
  type?: 'request' | 'contract' | 'invoice' | 'room' | 'user';
  customLabel?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  type = 'request',
  customLabel,
  className = '',
  style
}) => {
  const getBadgeConfig = () => {
    if (customLabel) {
      return { class: 'badge-displaying', label: customLabel };
    }

    switch (status?.toUpperCase()) {
      // Request Statuses
      case 'PENDING':
        return { class: 'badge-draft', label: 'Chờ duyệt' };
      case 'ACCEPTED':
        return { class: 'badge-displaying', label: 'Chủ trọ đồng ý' };
      case 'REJECTED':
        return { class: 'badge-rented', label: 'Từ chối' };
      case 'DEPOSIT_SUBMITTED':
        return { class: 'badge-draft', label: 'Đã gửi cọc' };
      case 'DISBURSED': return { class:'badge-displaying', label:'Đã gộp vào kỳ đầu' };
      case 'REFUNDED': return { class:'badge-hidden', label:'Đã hoàn cọc' };
      case 'DEPOSIT_CONFIRMED':
        return { class: 'badge-displaying', label: 'Đã cọc giữ phòng' };
      case 'CANCELLED':
        return { class: 'badge-hidden', label: 'Đã hủy' };

      // Contract Statuses
      case 'ACTIVE':
        return { class: 'badge-displaying', label: type === 'user' ? 'Hoạt động' : 'Đang hiệu lực' };
      case 'TERMINATED':
      case 'EXPIRED':
        return { class: 'badge-rented', label: type === 'contract' ? 'Đã thanh lý' : 'Hết hạn' };
      case 'DRAFT':
        return { class: 'badge-draft', label: 'Bản nháp' };

      // Invoice Statuses
      case 'PAID':
        return { class: 'badge-displaying', label: 'Đã thanh toán' };
      case 'UNPAID':
      case 'OVERDUE':
        return { class: 'badge-rented', label: status === 'OVERDUE' ? 'Quá hạn' : 'Chưa thanh toán' };

      // Room Statuses
      case 'DISPLAYING':
      case 'AVAILABLE':
        return { class: 'badge-displaying', label: 'Đang hiển thị' };
      case 'RENTED':
        return { class: 'badge-rented', label: 'Đã cho thuê' };
      case 'TEMPORARILY_HIDDEN':
        return { class: 'badge-hidden', label: 'Đang tạm ẩn' };
      case 'HIDDEN':
        return { class: 'badge-hidden', label: 'Đã ẩn' };
      case 'INACTIVE':
        return { class: 'badge-hidden', label: 'Ngừng hoạt động' };

      // User Statuses
      case 'LOCKED':
        return { class: 'badge-rented', label: 'Bị khóa' };

      default:
        return { class: 'badge-hidden', label: status || 'Không rõ' };
    }
  };

  const config = getBadgeConfig();

  return (
    <span className={`card-badge ${config.class} ${className}`.trim()} style={style}>
      {config.label}
    </span>
  );
};
