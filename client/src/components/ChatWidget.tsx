import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, X, Send, User as UserIcon, Search, ChevronLeft, MoreHorizontal, House } from 'lucide-react';
import { useChat } from '../store/ChatContext';
import { useAuth } from '../store/AuthContext';
import type { User } from '../types';
import { useRentalContacts } from '../hooks/useRentalContacts';
import { Link } from 'react-router-dom';
import './ChatWidget.css';

export const ChatWidget: React.FC = () => {
  const { user } = useAuth();
  return user ? <ChatPanel key={user.id} user={user} /> : null;
};

function ChatPanel({ user }: { user: User }) {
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

  const { names } = useRentalContacts(isChatOpen && user.role === 'LANDLORD');
  const displayName = (id: number, original: string) => user.role === 'LANDLORD' ? names.get(id) || original : original;
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const messageInput = activeConversation ? drafts[activeConversation.id] ?? '' : '';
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageInput.trim() || !activeConversation) return;

    sendMessage(activeConversation.partnerId, messageInput.trim(), activeConversation.roomId || undefined, 'TEXT', undefined, activeConversation.id);
    setDrafts(prev => ({ ...prev, [activeConversation.id]: '' }));
  };

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  };

  const query = searchTerm.trim().toLocaleLowerCase('vi');
  const filteredConversations = conversations.filter(c => !query ||
    [c.partnerName, names.get(c.partnerId), c.roomName, c.roomId?.toString()].some(value => value?.toLocaleLowerCase('vi').includes(query))
  );

  return (
    <div className="chat-widget-container">
      {/* Floating Button */}
      {!isChatOpen && (
        <button className="chat-float-btn" aria-label="Mở tin nhắn" onClick={() => openChat()}>
          <MessageSquare size={24} />
          {unreadTotal > 0 && <span className="chat-badge">{unreadTotal}</span>}
        </button>
      )}

      {/* Chat Window */}
      {isChatOpen && (
        <div className="chat-window" role="region" aria-label="Tin nhắn Trozi">
          {/* Header */}
          {activeConversation ? (
            <div className="chat-header">
              <div className="header-info">
                <button className="back-btn" aria-label="Quay lại danh sách tin nhắn" onClick={() => setActiveConversation(null)}>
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
                </div>
                <div className="partner-meta">
                  <span className="partner-name" title={activeConversation.partnerName}>{displayName(activeConversation.partnerId, activeConversation.partnerName)}</span>
                  {activeConversation.roomId && (
                    <Link className="chat-room" to={`/rooms/${activeConversation.roomId}`} onClick={closeChat}
                      title={activeConversation.roomName || undefined}>
                      <House size={13}/><span>{activeConversation.roomName || `Phòng #${activeConversation.roomId}`}</span>
                    </Link>
                  )}
                </div>
              </div>
              <div className="header-actions">
                <button className="close-btn" onClick={closeChat} aria-label="Đóng tin nhắn"><X size={18} /></button>
              </div>
            </div>
          ) : (
            <div className="chat-header-list">
              <div className="list-title-row">
                <h3 className="list-title"><MessageSquare size={19}/>Tin nhắn</h3>
                {unreadTotal > 0 && <span className="unread-badge-total">{unreadTotal}</span>}
              </div>
              <button className="close-btn" onClick={closeChat} aria-label="Đóng tin nhắn"><X size={20} /></button>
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
                    type="search"
                    aria-label="Tìm người hoặc phòng"
                    placeholder="Tìm người hoặc phòng"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="search-input"
                  />
                </div>
                <div className="conversation-list">
                  {filteredConversations.length === 0 ? (
                    <div className="chat-empty">
                      {query ? 'Không tìm thấy cuộc trò chuyện phù hợp.' : 'Bạn chưa có tin nhắn nào.'}
                    </div>
                  ) : (
                    filteredConversations.map(c => (
                      <div 
                        key={c.id} 
                        className={`conversation-item ${c.unreadCount > 0 ? 'unread' : ''}`}
                      >
                        <button className="chat-open-thread" onClick={() => {
                          setActiveConversation(c);
                          fetchMessages(c.id);
                        }}>
                        <span className="avatar-container">
                          {c.partnerAvatar ? (
                            <img src={c.partnerAvatar} alt="" className="avatar" />
                          ) : (
                            <span className="avatar-placeholder">
                              <UserIcon size={20} />
                            </span>
                          )}
                        </span>
                        <span className="info">
                          <span className="name-time">
                            <span className="name" title={c.partnerName}>{displayName(c.partnerId, c.partnerName)}</span>
                            <span className="time">{formatTime(c.updatedAt)}</span>
                          </span>
                          {c.roomId && <span className="chat-room" title={c.roomName || undefined}>
                            <House size={13}/><span>{c.roomName || `Phòng #${c.roomId}`}</span>
                          </span>}
                          <span className="last-message-row">
                            <span className="last-message">
                              {c.lastMessage || 'Bắt đầu trò chuyện'}
                            </span>
                            {c.unreadCount > 0 && <span className="unread-indicator-dot"></span>}
                          </span>
                        </span>
                        </button>
                        
                        {/* Three-dot dropdown menu */}
                        <div className="more-menu-container" onClick={(e) => e.stopPropagation()}>
                          <button 
                            className="more-btn"
                            onClick={() => setActiveDropdownId(activeDropdownId === c.id ? null : c.id)}
                            title="Tùy chọn cuộc trò chuyện"
                            aria-label={`Tùy chọn chat với ${c.partnerName}`}
                            aria-expanded={activeDropdownId === c.id}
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
              <div className="message-list" key={activeConversation.id}>
                {messages.filter(m => m.conversationId === activeConversation.id).map(m => {
                  const isMe = m.senderId === user.id;
                  return (
                    <div key={m.id} className={`message-wrapper ${isMe ? 'me' : 'them'}`}>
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
                              <strong>Hóa đơn</strong>
                              <p className="text-sm mt-1">{m.content}</p>
                              <Link to={user.role === 'TENANT' ? `/tenant/invoices?showDetail=${m.attachmentId}` : `/landlord/invoices?showDetail=${m.attachmentId}`} className="btn-view-invoice mt-2 inline-block">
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
              {messages.at(-1)?.contactFiltered && messages.at(-1)?.conversationId === activeConversation.id && (
                <div role="status" className="chat-protection">
                  Để được bảo vệ tiền cọc 50k và hợp đồng, vui lòng giữ liên lạc trên Trozi.
                </div>
              )}
              <form onSubmit={handleSend} className="chat-input-form">
                <textarea 
                  placeholder="Nhập tin nhắn…"
                  aria-label="Nội dung tin nhắn"
                  value={messageInput}
                  onChange={e => {
                    const text = e.target.value;
                    setDrafts(prev => ({ ...prev, [activeConversation.id]: text }));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                  className="chat-input"
                  rows={1}
                />
                <button type="submit" aria-label="Gửi tin nhắn" className="chat-send-btn" disabled={!messageInput.trim()}>
                  <Send size={18} />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
