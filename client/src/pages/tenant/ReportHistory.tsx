import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import api from '../../apis/axiosClient';
import { useAuth } from '../../store/AuthContext';
import { useState } from 'react';

const labels = { PENDING: 'Chờ xử lý', RESOLVED: 'Đã xác nhận vi phạm', REJECTED: 'Không xác nhận vi phạm' };
type Report = { id: number; roomName: string; reason: string; createdAt: string;
  status: keyof typeof labels; reply?: string; processedAt?: string };

export function ReportHistory() {
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ['portal', 'reports', user?.id, page],
    queryFn: async ({ signal }) => (await api.get<{ content: Report[]; totalPages: number }>(
      '/reports/mine', { params: { page }, signal })).data,
    refetchOnMount: 'always',
    staleTime: 0,
  });
  return <section className="report-history">
    <div className="portal-title-row"><h2>Báo cáo của tôi</h2>
      <Link to="/tenant/requests" className="btn btn-outline">Lịch hẹn</Link></div>
    {isError && <p role="alert">Chưa tải được báo cáo.</p>}
    {isPending ? <p>Đang tải…</p> : !isError && !data?.content.length && <p>Bạn chưa gửi báo cáo nào.</p>}
    {data?.content.map(report => <article key={report.id}>
      <small>#{report.id} · {new Date(report.createdAt).toLocaleString('vi-VN')}</small>
      <h3>{report.roomName}</h3>
      <p>{report.reason}</p>
      <strong>{labels[report.status]}</strong>
      {report.processedAt && <small> · {new Date(report.processedAt).toLocaleString('vi-VN')}</small>}
      {report.reply && <p className="report-answer">{report.reply}</p>}
    </article>)}
    <div className="report-actions">
      {page > 0 && <button className="btn btn-outline" onClick={() => setPage(page - 1)}>Trước</button>}
      <button className="btn btn-outline" disabled={isFetching} onClick={() => void refetch()}>Cập nhật</button>
      {data && page + 1 < data.totalPages && <button className="btn btn-primary" onClick={() => setPage(page + 1)}>Tiếp</button>}
    </div>
  </section>;
}
