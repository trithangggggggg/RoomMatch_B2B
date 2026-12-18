import { TableSkeleton } from '../../components/skeleton/TableSkeleton';
import React, { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { Star, Send, ChevronDown, ChevronUp, MessageCircle } from 'lucide-react';
import api from '../../apis/axiosClient';

interface Room {
  id: number;
  roomName: string;
  address: string;
}

interface Review {
  id: number;
  tenant: {
    fullName: string;
    email: string;
  };
  rating: number;
  comment: string;
  replyContent?: string;
  createdAt: string;
  repliedAt?: string;
}

export const LandlordReviews: React.FC = () => {
  const { showToast } = useAuth();
  
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);

  // Accordion & Reviews state
  const [expandedRoomId, setExpandedRoomId] = useState<number | null>(null);
  const [reviewsMap, setReviewsMap] = useState<Record<number, Review[]>>({});
  const [loadingMap, setLoadingMap] = useState<Record<number, boolean>>({});

  // Reply form state
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [replyLoadingMap, setReplyLoadingMap] = useState<Record<number, boolean>>({});

  useEffect(() => {
    const fetchRooms = async () => {
      try {
        const res = await api.get('/rooms/my-listings?size=100');
        setRooms(res.data.content || []);
      } catch (err) {
        console.error(err);
        showToast('Không thể tải danh sách phòng', 'error');
      } finally {
        setLoading(false);
      }
    };
    fetchRooms();
  }, [showToast]);

  const toggleRoomAccordion = async (roomId: number) => {
    if (expandedRoomId === roomId) {
      setExpandedRoomId(null);
      return;
    }

    setExpandedRoomId(roomId);

    // Fetch reviews if not already loaded
    if (!reviewsMap[roomId]) {
      setLoadingMap(prev => ({ ...prev, [roomId]: true }));
      try {
        const res = await api.get(`/reviews/room/${roomId}`);
        setReviewsMap(prev => ({ ...prev, [roomId]: res.data }));
      } catch (err) {
        console.error(err);
        showToast('Không thể tải đánh giá của phòng này', 'error');
      } finally {
        setLoadingMap(prev => ({ ...prev, [roomId]: false }));
      }
    }
  };

  const handleReplyChange = (reviewId: number, value: string) => {
    setReplies(prev => ({ ...prev, [reviewId]: value }));
  };

  const handleReplySubmit = async (roomId: number, reviewId: number, e: React.FormEvent) => {
    e.preventDefault();
    if (replyLoadingMap[reviewId]) return;
    const replyContent = replies[reviewId]?.trim();
    if (!replyContent || !replyContent.trim()) {
      showToast('Nội dung phản hồi không được để trống', 'warning');
      return;
    }

    setReplyLoadingMap(prev => ({ ...prev, [reviewId]: true }));
    try {
      await api.put(`/reviews/${reviewId}/reply`, { replyContent });
      showToast('Đã gửi phản hồi đánh giá', 'success');
      
      // Clear input & refresh reviews for this room
      setReplies(prev => {
        const next = { ...prev };
        delete next[reviewId];
        return next;
      });
      
      const res = await api.get(`/reviews/room/${roomId}`);
      setReviewsMap(prev => ({ ...prev, [roomId]: res.data }));
    } catch (err: any) {
      showToast(err.response?.data?.message || 'Gửi phản hồi thất bại', 'error');
    } finally {
      setReplyLoadingMap(prev => ({ ...prev, [reviewId]: false }));
    }
  };

  if (loading) {
    return <TableSkeleton />;
  }

  return (
    <div>
      <div className="portal-title-row">
        <h2>Phản hồi đánh giá của khách thuê</h2>
      </div>

      {rooms.length === 0 ? (
        <div style={{ padding: '4rem 2rem', textAlign: 'center', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '12px', color: 'var(--text-muted)' }}>
          Bạn chưa đăng phòng trọ nào để nhận đánh giá.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {rooms.map(room => {
            const isExpanded = expandedRoomId === room.id;
            const roomReviews = reviewsMap[room.id];
            const isLoading = loadingMap[room.id];
            
            // Đếm số review chưa reply (nếu đã load)
            const unrepliedCount = roomReviews ? roomReviews.filter(r => !r.replyContent).length : 0;

            return (
              <div 
                key={room.id} 
                style={{
                  backgroundColor: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  boxShadow: 'var(--shadow-sm)',
                  overflow: 'hidden'
                }}
              >
                {/* Accordion Header */}
                <button 
                  onClick={() => toggleRoomAccordion(room.id)}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '1.25rem 1.5rem',
                    backgroundColor: isExpanded ? 'var(--bg-hover)' : 'transparent',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'background-color var(--duration-fast) ease'
                  }}
                >
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, color: 'var(--text-heading)', fontSize: '1.05rem' }}>
                      {room.roomName}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      {room.address}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    {roomReviews && (
                      <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                        {roomReviews.length} đánh giá
                        {unrepliedCount > 0 && (
                          <span style={{ 
                            marginLeft: '0.5rem', 
                            padding: '0.15rem 0.5rem', 
                            backgroundColor: 'var(--danger-light)', 
                            color: 'var(--danger)', 
                            borderRadius: '1rem', 
                            fontSize: '0.75rem',
                            fontWeight: 600
                          }}>
                            {unrepliedCount} chưa phản hồi
                          </span>
                        )}
                      </span>
                    )}
                    {isExpanded ? <ChevronUp size={20} color="var(--text-muted)" /> : <ChevronDown size={20} color="var(--text-muted)" />}
                  </div>
                </button>

                {/* Accordion Body */}
                {isExpanded && (
                  <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)', backgroundColor: 'var(--bg-app)' }}>
                    {isLoading ? (
                      <TableSkeleton />
                    ) : !roomReviews || roomReviews.length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '1rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
                        <MessageCircle size={32} style={{ opacity: 0.5 }} />
                        <span>Phòng này chưa có đánh giá nào.</span>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                        {roomReviews.map(rev => (
                          <div key={rev.id} style={{
                            padding: '1.25rem',
                            backgroundColor: 'var(--bg-card)',
                            border: '1px solid var(--border-light)',
                            borderRadius: '8px',
                          }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                              <div>
                                <span style={{ fontWeight: 600, color: 'var(--text-heading)' }}>{rev.tenant.fullName}</span>
                                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                  {rev.tenant.email} • {new Date(rev.createdAt).toLocaleDateString('vi-VN')}
                                </div>
                              </div>
                              <div style={{ display: 'flex' }}>
                                {Array.from({ length: 5 }).map((_, i) => (
                                  <Star key={i} size={14} fill={i < rev.rating ? "var(--warning)" : "transparent"} color={i < rev.rating ? "var(--warning)" : "var(--border-color)"} />
                                ))}
                              </div>
                            </div>

                            <p style={{ fontSize: '0.95rem', color: 'var(--text-main)', marginBottom: '1rem' }}>{rev.comment}</p>

                            {/* Existing reply */}
                            {rev.replyContent ? (
                              <div style={{
                                padding: '0.875rem 1rem',
                                backgroundColor: 'var(--primary-light)',
                                borderLeft: '3px solid var(--primary)',
                                borderRadius: '0 8px 8px 0',
                                fontSize: '0.9rem'
                              }}>
                                <div style={{ fontWeight: 600, color: 'var(--text-heading)', marginBottom: '0.25rem' }}>
                                  Phản hồi của bạn
                                  {rev.repliedAt && (
                                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 'normal' }}>
                                      {' '}• {new Date(rev.repliedAt).toLocaleDateString('vi-VN')}
                                    </span>
                                  )}
                                </div>
                                <p style={{ color: 'var(--text-main)' }}>{rev.replyContent}</p>
                              </div>
                            ) : (
                              /* Send reply form */
                              <form className="review-reply" onSubmit={(e) => handleReplySubmit(room.id, rev.id, e)}>
                                        <textarea rows={2} maxLength={1000} aria-label="Trả lời công khai"
                                  className="input-control"
                                  placeholder="Trả lời công khai đánh giá này…"
                                  value={replies[rev.id] || ''}
                                  onChange={(e) => handleReplyChange(rev.id, e.target.value)}
                                  disabled={replyLoadingMap[rev.id]}
                                  style={{ flex: 1 }}
                                />
                                <small>{replies[rev.id]?.length || 0}/1000</small>
                                        <button type="submit" className="btn btn-primary" disabled={replyLoadingMap[rev.id] || !replies[rev.id]?.trim()}>
                                  <Send size={14} /> Gửi
                                </button>
                              </form>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
