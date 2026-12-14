import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ShieldAlert, Sparkles, X } from 'lucide-react';
import './OnboardingTour.css';

interface TourStep {
  selector?: string;
  title: string;
  description: string;
  warning?: string;
  actionLabel?: string;
  actionPath?: string;
}

interface OnboardingTourProps {
  role: 'TENANT' | 'LANDLORD';
  userId: number;
  ekycStatus?: string;
  open: boolean;
  onClose: () => void;
}

function getSteps(role: 'TENANT' | 'LANDLORD', isVerified: boolean): TourStep[] {
  if (role === 'LANDLORD') {
    return [
      {
        title: 'Chào mừng Chủ trọ mới đến với RoomMatch!',
        description:
          'Hãy dành 30 giây xem nhanh chức năng của từng mục trên bảng điều khiển để bạn đăng phòng và quản lý khách thuê thuận tiện nhất.',
        warning: isVerified
          ? undefined
          : 'Lưu ý quan trọng: Tài khoản Chủ trọ bắt buộc phải xác thực danh tính (eKYC) và được Admin duyệt trước khi được phép đăng tin phòng trọ.',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/profile"]',
        title: '1. Hồ sơ cá nhân & Xác thực eKYC (Bắt buộc)',
        description:
          'Đây là nơi bạn tải ảnh CCCD để xác thực chủ trọ và cập nhật số tài khoản ngân hàng nhận tiền cọc/tiền phòng. Sau khi được duyệt tích xanh, bạn sẽ mở khóa quyền đăng tin.',
        warning: isVerified
          ? undefined
          : 'Bạn chưa xác thực eKYC — hãy vào mục này hoàn tất ngay để bắt đầu đăng phòng nhé!',
        actionLabel: isVerified ? undefined : 'Đi tới Xác thực eKYC',
        actionPath: isVerified ? undefined : '/landlord/profile',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/rooms"]',
        title: '2. Quản lý phòng trọ',
        description:
          'Ô này dùng để đăng tin phòng mới, thêm ảnh/video thực tế, ghim chính xác vị trí trên bản đồ và bật/tắt trạng thái hiển thị của từng phòng.',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/requests"]',
        title: '3. Lịch hẹn xem phòng & Yêu cầu thuê',
        description:
          'Khi có khách muốn qua xem phòng hoặc đăng ký thuê, toàn bộ yêu cầu sẽ đổ về đây để bạn duyệt lịch hẹn hoặc trao đổi trực tiếp.',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/contracts"]',
        title: '4. Quản lý hợp đồng điện tử',
        description:
          'Tạo hợp đồng thuê phòng minh bạch, gửi khách ký xác nhận 2 chiều ngay trên web và lưu trữ điều khoản cọc an toàn.',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/tenants"]',
        title: '5. Quản lý khách thuê & Người ở ghép',
        description:
          'Theo dõi danh sách khách đang thuê từng phòng, thông tin liên hệ và thành viên ở ghép trong cùng phòng.',
      },
      {
        selector: '.portal-sidebar a[href="/landlord/invoices"]',
        title: '6. Quản lý hóa đơn & Doanh thu',
        description:
          'Lập hóa đơn tiền phòng, điện, nước hàng tháng kèm mã QR chuyển khoản cho khách và xem thống kê doanh thu tại mục Tổng quan.',
      },
    ];
  }

  return [
    {
      title: 'Chào mừng Khách thuê mới đến với RoomMatch!',
      description:
        'Cùng xem nhanh từng mục trên không gian cá nhân để bạn tìm phòng, đặt lịch xem và ký hợp đồng dễ dàng hơn nhé.',
    },
    {
      selector: '.navbar a[href="/rooms"]',
      title: '1. Tìm phòng & Bản đồ bán kính',
      description:
        'Ô này mở trang tìm phòng với đầy đủ bộ lọc (giá, diện tích, loại phòng, chủ trọ đã xác thực) và bản đồ tìm phòng quanh vị trí hiện tại hoặc địa điểm bạn ghim.',
    },
    {
      selector: '.portal-sidebar a[href="/tenant/favorites"]',
      title: '2. Phòng yêu thích',
      description:
        'Mọi phòng bạn bấm biểu tượng trái tim sẽ được lưu vào đây để bạn dễ dàng xem lại và so sánh trước khi chốt.',
    },
    {
      selector: '.portal-sidebar a[href="/tenant/requests"]',
      title: '3. Lịch hẹn xem phòng',
      description:
        'Theo dõi các lịch hẹn xem phòng bạn đã gửi cho chủ trọ — xem trạng thái Chờ duyệt, Đã chấp nhận hoặc hủy lịch khi cần.',
    },
    {
      selector: '.portal-sidebar a[href="/tenant/contracts"]',
      title: '4. Hợp đồng của tôi',
      description:
        'Xem chi tiết và ký xác nhận Hợp đồng điện tử 2 chiều với chủ trọ một cách minh bạch, rõ ràng điều khoản tiền cọc.',
    },
    {
      selector: '.portal-sidebar a[href="/tenant/invoices"]',
      title: '5. Hóa đơn / Thanh toán',
      description:
        'Nhận thông báo hóa đơn tiền phòng, điện, nước mỗi tháng và thanh toán nhanh qua mã VietQR tích hợp sẵn.',
    },
    {
      selector: '.portal-sidebar a[href="/tenant/profile"]',
      title: '6. Hồ sơ cá nhân & Xác thực eKYC',
      description:
        'Cập nhật số điện thoại, thông tin cá nhân và xác minh CCCD (eKYC) để tăng độ tin cậy khi đặt lịch và đủ điều kiện ký hợp đồng thuê phòng.',
      actionLabel: isVerified ? undefined : 'Cập nhật hồ sơ ngay',
      actionPath: isVerified ? undefined : '/tenant/profile',
    },
  ];
}

export function getTourStorageKey(role: 'TENANT' | 'LANDLORD', userId: number) {
  return `roommatch_onboarding_v2_${role}_${userId}`;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  role,
  userId,
  ekycStatus,
  open,
  onClose,
}) => {
  const navigate = useNavigate();
  const isVerified = ekycStatus === 'VERIFIED';
  const steps = getSteps(role, isVerified);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);

  const current = steps[stepIndex];

  const finish = useCallback(() => {
    localStorage.setItem(getTourStorageKey(role, userId), 'done');
    onClose();
  }, [role, userId, onClose]);

  useEffect(() => {
    if (open) setStepIndex(0);
  }, [open]);

  const measure = useCallback(() => {
    if (!open || !current?.selector) {
      setRect(null);
      return;
    }
    const el = document.querySelector<HTMLElement>(current.selector);
    if (!el) {
      setRect(null);
      return;
    }
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) {
      setRect(null);
      return;
    }
    setRect(box);
  }, [open, current?.selector]);

  useLayoutEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish();
      else if (e.key === 'ArrowRight') {
        if (stepIndex < steps.length - 1) setStepIndex(i => i + 1);
        else finish();
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        setStepIndex(i => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, stepIndex, steps.length, finish]);

  if (!open || !current) return null;

  const cardWidth = Math.min(360, window.innerWidth - 24);
  const estimatedHeight = 250;
  let cardStyle: React.CSSProperties;

  if (rect) {
    const spaceRight = window.innerWidth - rect.right;
    const spaceBottom = window.innerHeight - rect.bottom;
    if (spaceRight >= cardWidth + 24) {
      cardStyle = {
        left: rect.right + 16,
        top: Math.max(16, Math.min(rect.top - 8, window.innerHeight - estimatedHeight - 16)),
      };
    } else if (spaceBottom >= estimatedHeight + 24) {
      cardStyle = {
        left: Math.max(12, Math.min(rect.left, window.innerWidth - cardWidth - 12)),
        top: rect.bottom + 14,
      };
    } else {
      cardStyle = {
        left: '50%',
        top: '50%',
        transform: 'translate(-50%, -50%)',
      };
    }
  } else {
    cardStyle = {
      left: '50%',
      top: '50%',
      transform: 'translate(-50%, -50%)',
    };
  }

  return (
    <div className="tour-overlay" role="dialog" aria-modal="true" aria-label="Hướng dẫn sử dụng">
      {rect ? (
        <div
          className="tour-spotlight"
          style={{
            top: rect.top - 4,
            left: rect.left - 4,
            width: rect.width + 8,
            height: rect.height + 8,
          }}
        />
      ) : (
        <div className="tour-backdrop-plain" />
      )}

      <div className="tour-card" style={cardStyle}>
        <div className="tour-card-top">
          <span className={`tour-step-pill${current.warning ? ' is-warning' : ''}`}>
            <Sparkles size={13} /> Bước {stepIndex + 1} / {steps.length}
          </span>
          <button type="button" className="tour-close" aria-label="Đóng hướng dẫn" onClick={finish}>
            <X size={15} />
          </button>
        </div>

        <h3>{current.title}</h3>
        <p>{current.description}</p>

        {current.warning && (
          <div className="tour-alert">
            <ShieldAlert size={16} />
            <span>{current.warning}</span>
          </div>
        )}

        {current.actionLabel && current.actionPath && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => {
              finish();
              navigate(current.actionPath!);
            }}
          >
            {current.actionLabel}
          </button>
        )}

        <div className="tour-dots" aria-hidden="true">
          {steps.map((_, idx) => (
            <span key={idx} className={`tour-dot${idx === stepIndex ? ' active' : ''}`} />
          ))}
        </div>

        <div className="tour-footer">
          <button type="button" className="tour-skip-btn" onClick={finish}>
            Bỏ qua
          </button>
          <div className="tour-nav-btns">
            {stepIndex > 0 && (
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setStepIndex(i => i - 1)}>
                <ChevronLeft size={14} /> Trước
              </button>
            )}
            {stepIndex < steps.length - 1 ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setStepIndex(i => i + 1)}>
                Tiếp theo <ChevronRight size={14} />
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-sm" onClick={finish}>
                Đã hiểu, bắt đầu!
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
