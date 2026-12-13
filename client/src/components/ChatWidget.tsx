import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, User as UserIcon, Phone, Video, Minus, Image, Smile, Search, ChevronLeft, MoreHorizontal } from 'lucide-react';
import { useChat } from '../store/ChatContext';
import { useAuth } from '../store/AuthContext';
import { Link } from 'react-router-dom';
import './ChatWidget.css';

export const ChatWidget: React.FC = () => {
  const { user } = useAuth();
  const { 
    isChatOpen, 
    openChat, 
    closeChat, 
    conversations, 
    activeConversation, 
    setActiveConversation, 
    messages, 
    sendMessage,
    unreadTotal,
    fetchMessages,
    deleteConversation
  } = useChat();

  const [messageInput, setMessageInput] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeDropdownId, setActiveDropdownId] = useState<number | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = () => {
      setActiveDropdownId(null);
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isChatOpen, activeConversation]);

  if (!user) return null;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeConversation) return;

    sendMessage(activeConversation.partnerId, messageInput.trim(), activeConversation.roomId || undefined, 'TEXT', undefined, activeConversation.id);
    setMessageInput('');
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  const filteredConversations = conversations.filter(c => 
    c.partnerName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="chat-widget-container">
      {/* Floating Button */}
      {!isChatOpen && (
        <button className="chat-float-btn" onClick={() => openChat()}>
          <MessageSquare size={24} />
          {unreadTotal > 0 && <span className="chat-badge">{unreadTotal}</span>}
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div className="chat-window shadow-xl">
          {/* Header */}
          {activeConversation ? (
            <div className="chat-header">
              <div className="header-info">
                <button className="back-btn" onClick={() => setActiveConversation(null)}>
                  <ChevronLeft size={20} />
                </button>
                <div className="partner-avatar-wrapper">
                  {activeConversation.partnerAvatar ? (
                    <img src={activeConversation.partnerAvatar} alt="" className="partner-avatar" />
                  ) : (
                    <div className="partner-avatar-placeholder">
                      <UserIcon size={16} />
                    </div>
                  )}
                  <span className="active-badge"></span>
                </div>
                <div className="partner-meta">
                  <span className="partner-name">{activeConversation.partnerName}</span>
                  <span className="partner-status">Đang hoạt động</span>
                </div>
              </div>
              <div className="header-actions">
                <button className="action-btn" title="Bắt đầu cuộc gọi thoại"><Phone size={18} /></button>
                <button className="action-btn" title="Bắt đầu cuộc gọi video"><Video size={18} /></button>
                <button className="action-btn" title="Thu nhỏ" onClick={() => setActiveConversation(null)}><Minus size={18} /></button>
                <button className="close-btn" onClick={closeChat} title="Đóng"><X size={18} /></button>
              </div>
            </div>
          ) : (
            <div className="chat-header-list">
              <div className="list-title-row">
                <h3 className="list-title">Đoạn chat</h3>
                {unreadTotal > 0 && <span className="unread-badge-total">{unreadTotal}</span>}
              </div>
              <button className="close-btn" onClick={closeChat}><X size={20} /></button>
            </div>
          )}

          {/* Body */}
          <div className="chat-body">
            {!activeConversation ? (
              /* Conversation List */
              <>
                <div className="search-bar-container">
                  <Search size={16} className="search-icon" />
                  <input 
                    type="text" 
                    placeholder="Tìm kiếm trên Messenger" 
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                </div>
                <div className="conversation-list">
                  {filteredConversations.length === 0 ? (
                    <div className="empty-state">
                      {searchTerm ? 'Không tìm thấy cuộc hội thoại nào.' : (
                        <>
                          Chưa có tin nhắn nào.<br/><br/>
                          Hãy bấm nút <strong>"Nhắn tin"</strong> ở phần thông tin Chủ trọ trong trang Chi tiết phòng để bắt đầu trò chuyện nhé!
                        </>
                      )}
                    </div>
                  ) : (
                    filteredConversations.map(c => (
                      <div 
                        key={c.id} 
                        className={`conversation-item ${c.unreadCount > 0 ? 'unread' : ''}`}
                        onClick={() => {
                          setActiveConversation(c);
                          fetchMessages(c.id);
                        }}
                      >
                        <div className="avatar-container">
                          {c.partnerAvatar ? (
                            <img src={c.partnerAvatar} alt="" className="avatar" />
                          ) : (
                            <div className="avatar-placeholder">
                              <UserIcon size={20} />
                            </div>
                          )}
                          <span className="active-dot"></span>
                        </div>
                        <div className="info">
                          <div className="name-time">
                            <span className="name">{c.partnerName}</span>
                            <span className="time">{formatTime(c.updatedAt)}</span>
                          </div>
                          <div className="last-message-row">
                            <span className="last-message">
                              {c.lastMessage || 'Bắt đầu trò chuyện'}
                            </span>
                            {c.unreadCount > 0 && <span className="unread-indicator-dot"></span>}
                          </div>
                        </div>
                        
                        {/* Three-dot dropdown menu */}
                        <div className="more-menu-container" onClick={(e) => e.stopPropagation()}>
                          <button 
                            className="more-btn"
                            onClick={() => setActiveDropdownId(activeDropdownId === c.id ? null : c.id)}
                            title="Tùy chọn cuộc trò chuyện"
                          >
                            <MoreHorizontal size={18} />
                          </button>
                          {activeDropdownId === c.id && (
                            <div className="chat-dropdown-menu">
                              <button 
                                onClick={async () => {
                                  await deleteConversation(c.id);
                                  setActiveDropdownId(null);
                                }}
                                className="chat-dropdown-item delete"
                              >
                                Xóa cuộc trò chuyện
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            ) : (
              /* Chat Messages */
              <div className="message-list">
                {activeConversation.roomId && (
                  <div className="room-context text-sm text-center mb-4 p-2 bg-slate-100 rounded">
                    Đang trao đổi về: <strong>{activeConversation.roomName}</strong>
                  </div>
                )}
                
                {messages.map((m, idx) => {
                  const isMe = m.senderId === user.id;
                  return (
                    <div key={idx} className={`message-wrapper ${isMe ? 'me' : 'them'}`}>
                      {!isMe && (
                        <div className="message-partner-avatar">
                          {activeConversation.partnerAvatar ? (
                            <img src={activeConversation.partnerAvatar} alt="" />
                          ) : (
                            <div className="avatar-placeholder-sm">
                              <UserIcon size={12} />
                            </div>
                          )}
                        </div>
                      )}
                      <div className="message-bubble-container">
                        <div className="message-bubble">
                          {m.type === 'INVOICE' ? (
                            <div className="invoice-msg">
                              <strong>Hóa Đơn</strong>
                              <p className="text-sm mt-1">{m.content}</p>
                              <Link to={user?.role === 'TENANT' ? `/tenant/invoices?showDetail=${m.attachmentId}` : `/landlord/invoices?showDetail=${m.attachmentId}`} className="btn-view-invoice mt-2 inline-block">
                                Xem chi tiết hóa đơn
                              </Link>
                            </div>
                          ) : (
                            <p>{m.content}</p>
                          )}
                          <span className="time">{formatTime(m.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Footer (Input) */}
          {activeConversation && (
            <div className="chat-footer">
              <div className="footer-actions-left">
                <button type="button" className="footer-action-btn" title="Đính kèm hình ảnh"><Image size={20} /></button>
                <button type="button" className="footer-action-btn" title="Biểu tượng cảm xúc"><Smile size={20} /></button>
              </div>
              <form onSubmit={handleSend} className="chat-input-form">
                <textarea 
                  placeholder="Aa" 
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend(e as any);
                    }
                  }}
                  className="chat-input"
                  rows={1}
                />
                <button type="submit" className="chat-send-btn" disabled={!messageInput.trim()}>
                  <Send size={18} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
