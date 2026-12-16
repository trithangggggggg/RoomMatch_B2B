import React, { useState } from 'react';
import { Calculator, ShieldCheck, Users, Wallet } from 'lucide-react';
import './TenantCostEstimator.css';

interface TenantCostEstimatorProps {
  price: number;
  depositAmount?: number | null;
  electricityPrice?: number | null;
  waterPrice?: number | null;
  internetPrice?: number | null;
  cleaningFee?: number | null;
  parkingFee?: number | null;
  maxCapacity?: number | null;
}

type UsageLevel = 'low' | 'medium' | 'high';

const USAGE_PRESETS: Record<UsageLevel, { label: string; baseKwh: number }> = {
  low: { label: 'Ít', baseKwh: 60 },
  medium: { label: 'Vừa', baseKwh: 100 },
  high: { label: 'Nhiều', baseKwh: 160 },
};

const fmt = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

export const TenantCostEstimator: React.FC<TenantCostEstimatorProps> = ({
  price,
  depositAmount,
  electricityPrice,
  waterPrice,
  internetPrice,
  cleaningFee,
  parkingFee,
  maxCapacity,
}) => {
  const maxPeople = Math.max(1, Math.min(4, maxCapacity || 4));
  const [people, setPeople] = useState(1);
  const [usage, setUsage] = useState<UsageLevel>('medium');

  const effectivePeople = Math.min(people, maxPeople);
  const deposit = depositAmount != null ? depositAmount : price;
  const moveInTotal = price + deposit;

  const elecUnit = electricityPrice != null ? electricityPrice : 3500;
  const waterUnit = waterPrice != null ? waterPrice : 25000;
  const estimatedKwh = USAGE_PRESETS[usage].baseKwh + (effectivePeople - 1) * 35;
  const estimatedWaterM3 = effectivePeople * 3;

  const elecCost = estimatedKwh * elecUnit;
  const waterCost = estimatedWaterM3 * waterUnit;
  const fixedExtras = (internetPrice || 0) + (cleaningFee || 0) + (parkingFee || 0) * effectivePeople;

  const monthlyTotal = price + elecCost + waterCost + fixedExtras;
  const perPerson = monthlyTotal / effectivePeople;

  return (
    <section className="tenant-estimator" aria-label="Dự toán chi phí cho người thuê">
      <div className="tenant-estimator-header">
        <h3 className="tenant-estimator-title">
          <Calculator size={18} style={{ color: 'var(--primary)' }} />
          Dự toán chi phí cho Người thuê
        </h3>
        <span className="tenant-estimator-badge">
          <ShieldCheck size={14} /> 0% phí môi giới
        </span>
      </div>

      <div className="tenant-estimator-grid">
        {/* Khối 1: Chi phí dọn vào ở kỳ đầu */}
        <div className="tenant-estimator-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h4>
              <Wallet size={15} style={{ color: 'var(--primary)' }} />
              Cần chuẩn bị khi dọn vào ở (Kỳ 1)
            </h4>
            <div className="tenant-estimator-rows">
              <div className="tenant-estimator-row">
                <span>Tiền phòng tháng đầu</span>
                <strong>{fmt(price)}</strong>
              </div>
              <div className="tenant-estimator-row">
                <span>
                  Tiền đặt cọc {depositAmount == null ? '(ước tính 1 tháng)' : '(hoàn lại cuối HĐ)'}
                </span>
                <strong>{fmt(deposit)}</strong>
              </div>
              <div className="tenant-estimator-row">
                <span>Phí môi giới / Sàn</span>
                <strong style={{ color: 'var(--primary)' }}>0 đ (Miễn phí)</strong>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div className="tenant-estimator-total">
              <strong>Tổng cần chuẩn bị</strong>
              <strong>{fmt(moveInTotal)}</strong>
            </div>
            <p className="tenant-estimator-note">
              Cọc xem phòng <strong>50.000 đ</strong> (nếu đặt lịch qua Sàn) được khấu trừ 100% vào tiền cọc hợp đồng — không mất thêm.
            </p>
          </div>
        </div>

        {/* Khối 2: Ước tính chi phí hàng tháng & chia tiền ở ghép */}
        <div className="tenant-estimator-card">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <h4>
              <Users size={15} style={{ color: 'var(--primary)' }} />
              Ước tính hàng tháng (từ tháng 2)
            </h4>

            <div className="tenant-estimator-controls">
              <div className="tenant-estimator-control-group">
                <span className="tenant-estimator-control-label">Số người ở</span>
                <div className="tenant-estimator-pills">
                  {Array.from({ length: maxPeople }, (_, idx) => idx + 1).map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`tenant-estimator-pill ${effectivePeople === n ? 'active' : ''}`}
                      onClick={() => setPeople(n)}
                    >
                      {n} người
                    </button>
                  ))}
                </div>
              </div>

              <div className="tenant-estimator-control-group">
                <span className="tenant-estimator-control-label">Mức dùng điện</span>
                <div className="tenant-estimator-pills">
                  {(Object.keys(USAGE_PRESETS) as UsageLevel[]).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={`tenant-estimator-pill ${usage === level ? 'active' : ''}`}
                      onClick={() => setUsage(level)}
                    >
                      {USAGE_PRESETS[level].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="tenant-estimator-rows">
              <div className="tenant-estimator-row">
                <span>Tiền phòng cố định</span>
                <strong>{fmt(price)}</strong>
              </div>
              <div className="tenant-estimator-row">
                <span>
                  Điện (~{estimatedKwh} kWh{electricityPrice == null ? ', tạm tính' : ''})
                </span>
                <strong>{fmt(elecCost)}</strong>
              </div>
              <div className="tenant-estimator-row">
                <span>
                  Nước (~{estimatedWaterM3} m³{waterPrice == null ? ', tạm tính' : ''})
                </span>
                <strong>{fmt(waterCost)}</strong>
              </div>
              {fixedExtras > 0 && (
                <div className="tenant-estimator-row">
                  <span>Internet, vệ sinh & gửi xe</span>
                  <strong>{fmt(fixedExtras)}</strong>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
            <div className="tenant-estimator-total">
              <strong>Tổng dự kiến / tháng</strong>
              <strong>{fmt(monthlyTotal)}</strong>
            </div>
            {effectivePeople > 1 && (
              <div className="tenant-estimator-split">
                <span>Chia bình quân ({effectivePeople} người)</span>
                <strong>{fmt(perPerson)} / người</strong>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
