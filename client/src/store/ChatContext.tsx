import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { useAuth } from './AuthContext';
import api, { API_URL } from '../apis/axiosClient';
import { queryClient } from '../apis/queryClient';

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  senderName: string;
  senderAvatar: string;
  content: string;
  contactFiltered?: boolean;
  type: 'TEXT' | 'INVOICE';
  attachmentId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface Conversation {
  id: number;
  partnerId: number;
  partnerName: string;
  partnerAvatar: string;
  partnerRole: string;
  roomId: number | null;
  roomName: string | null;
  lastMessage: string;
  updatedAt: string;
  unreadCount: number;
}

interface ChatContextType {
  conversations: Conversation[];
  activeConversation: Conversation | null;
  messages: ChatMessage[];
  stompClient: Client | null;
  isChatOpen: boolean;
  unreadTotal: number;
  openChat: (conversationId?: number) => void;
  closeChat: () => void;
  setActiveConversation: (c: Conversation | null) => void;
  sendMessage: (receiverId: number, content: string, roomId?: number, type?: 'TEXT'|'INVOICE', attachmentId?: number, conversationId?: number) => Promise<boolean>;
  fetchConversations: () => void;
  fetchMessages: (conversationId: number) => void;
  startConversationWith: (partnerId: number, roomId?: number) => Promise<Conversation | undefined>;
  deleteConversation: (conversationId: number) => Promise<void>;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, showToast, fetchNotifications } = useAuth();
  const [stompClient, setStompClient] = useState<Client | null>(null);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Keep a ref to activeConversation to avoid stale closures in WebSocket event listeners
  const activeConversationRef = React.useRef<Conversation | null>(null);
  useEffect(() => {
    activeConversationRef.current = activeConversation;
  }, [activeConversation]);

  const conversationRequest = React.useRef(0);
  const messageRequest = React.useRef(0);
  const invalidatePendingChatRequests = useCallback(() => {
    conversationRequest.current++;
    messageRequest.current++;
  }, []);

  const fetchConversations = useCallback(async () => {
    const request = ++conversationRequest.current;
    if (!user) return;
    try {
      const res = await api.get('/chat/conversations?t=' + new Date().getTime());
      if (request !== conversationRequest.current) return;
      setConversations(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
    }
  }, [user]);

  const fetchMessages = useCallback(async (conversationId: number) => {
    const request = ++messageRequest.current;
    try {
      const res = await api.get(`/chat/conversations/${conversationId}/messages?t=` + new Date().getTime());
      if (request !== messageRequest.current) return;
      setMessages(Array.isArray(res.data) ? res.data : []);
      // Mark as read
      await api.put(`/chat/conversations/${conversationId}/read`);
      if (request !== messageRequest.current) return;
      setConversations(prev => prev.map(c => c.id === conversationId ? { ...c, unreadCount: 0 } : c));
    } catch (err: any) {
      console.error(err);
      const errMsg = err.response?.data || err.message;
      if (showToast) {
        showToast('Không thể tải tin nhắn: ' + (typeof errMsg === 'object' ? JSON.stringify(errMsg) : errMsg), 'error');
      }
    }
  }, [showToast]);

  useEffect(() => {
    if (!user) {
      setStompClient(null);
      setConversations([]);
      setActiveConversation(null);
      setMessages([]);
      setIsChatOpen(false);
      return;
    }

    let connectedBefore = false;
    let disposed = false;
    const client = new Client({
      webSocketFactory: () => new SockJS(`${API_URL.replace('/api', '')}/ws`),
      beforeConnect: () => {
        const latestToken = localStorage.getItem('accessToken');
        client.connectHeaders = latestToken ? { Authorization: `Bearer ${latestToken}` } : {};
      },
      debug: () => {},
      reconnectDelay: 5000,
      onConnect: () => {
        if (disposed) return;
        client.subscribe('/user/queue/messages', (msg) => {
          if (disposed) return;
          const newMsg: ChatMessage = JSON.parse(msg.body);
          
          // Add to current messages if it belongs to active conversation
          setMessages(prev => {
            const activeConv = activeConversationRef.current;
            if (activeConv && Number(newMsg.conversationId) === Number(activeConv.id)) {
              // Avoid duplicate messages if optimistic update already got updated
              if (prev.some(m => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            }
            return prev;
          });

          // Update conversation list
          fetchConversations();
        });

        // Subscribe to real-time user notifications
        client.subscribe('/user/queue/notifications', (msg) => {
          if (disposed) return;
          try {
            const notif = JSON.parse(msg.body);
            if (notif.link === '/tenant/requests' || notif.link === '/landlord/requests') {
              void queryClient.invalidateQueries({ queryKey: ['portal', 'requests'] });
              void queryClient.invalidateQueries({ queryKey: ['rooms', 'detail'] });
            }
            window.dispatchEvent(new CustomEvent('roommatch:notification', { detail: notif }));
          } catch (e) {
            console.error('Failed to parse real-time notification', e);
          }
        });
        if (connectedBefore) {
          void fetchNotifications();
          void fetchConversations();
          const active = activeConversationRef.current;
          if (active) void fetchMessages(active.id);
        }
        connectedBefore = true;
      },
      onStompError: (frame) => {
        console.error('Broker reported error: ' + frame.headers['message']);
        console.error('Additional details: ' + frame.body);
      }
    });

    client.activate();
    setStompClient(client);

    fetchConversations();

    return () => {
      disposed = true;
      invalidatePendingChatRequests();
      void client.deactivate();
    };
  }, [user, fetchMessages, fetchConversations, fetchNotifications, invalidatePendingChatRequests]);

  const openChat = (conversationId?: number) => {
    setIsChatOpen(true);
    if (conversationId) {
      const conv = conversations.find(c => c.id === conversationId);
      if (conv) {
        setActiveConversation(conv);
        fetchMessages(conversationId);
      }
    }
  };

  const closeChat = () => {
    setIsChatOpen(false);
  };

  const sendMessage = async (receiverId: number, content: string, roomId?: number, type: 'TEXT'|'INVOICE' = 'TEXT', attachmentId?: number, conversationId?: number) => {
    const payload: any = {
      receiverId,
      roomId,
      content,
      type,
      attachmentId
    };
    if (conversationId) {
        payload.conversationId = conversationId;
    } else {
        console.error('sendMessage called without conversationId — aborting to prevent wrong-conversation bug.');
        if (showToast) {
            showToast('Lỗi: Không xác định được đoạn chat. Vui lòng thử lại.', 'error');
        }
        return false;
    }

    let optimisticId: number | null = null;

    // Optimistic Update: Add message instantly to UI
    if (type === 'TEXT' && activeConversation?.id === conversationId && user) {
      optimisticId = Date.now(); // temporary ID
      const optimisticMsg = {
        id: optimisticId,
        conversationId: activeConversation.id,
        senderId: user.id,
        senderName: user.fullName,
        senderAvatar: user.avatar,
        content,
        type,
        attachmentId,
        isRead: false,
        createdAt: new Date().toISOString()
      };
      setMessages(prev => [...prev, optimisticMsg as any]);
    }

    // Always use REST API for sending to guarantee authentication and reliability
    try {
      const res = await api.post('/chat/send-invoice', payload);
      const savedMsg = res.data;
      
      // Replace optimistic message with actual message from server
      if (type === 'INVOICE') {
        if (activeConversationRef.current?.id === conversationId) void fetchMessages(conversationId);
      } else {
        setMessages(prev => prev.some(m => m.id === savedMsg.id)
          ? prev.filter(m => m.id !== optimisticId)
          : prev.map(m => m.id === optimisticId ? savedMsg : m));
      }
    } catch (err: any) {
      console.error('REST send failed:', err);
      const errMsg = err.response?.data || err.message;
      if (showToast) {
        showToast(errMsg?.message || 'Gửi tin nhắn thất bại. Vui lòng thử lại.', 'error');
      }
      // Remove optimistic message if failed
      if (optimisticId) {
        setMessages(prev => prev.filter(m => m.id !== optimisticId));
      }
      return false;
    }

    // Refresh conversation list to show the new lastMessage
    fetchConversations();
    return true;
  };

  const startConversationWith = async (partnerId: number, roomId?: number) => {
    try {
      const res = await api.post('/chat/conversations/start', {
        receiverId: partnerId,
        roomId: roomId
      });
      const conv: Conversation = res.data;
      
      invalidatePendingChatRequests();
      // Fetch fresh conversations directly to avoid stale state
      const convRes = await api.get('/chat/conversations?t=' + new Date().getTime());
      const freshConversations = Array.isArray(convRes.data) ? convRes.data : [];
      setConversations(freshConversations);
      
      setIsChatOpen(true);
      setActiveConversation(conv);
      fetchMessages(conv.id);
      return conv;
    } catch (err) {
      console.error(err);
      return undefined;
    }
  };

  const deleteConversation = async (conversationId: number) => {
    try {
      await api.delete(`/chat/conversations/${conversationId}`);
      setConversations(prev => prev.filter(c => c.id !== conversationId));
      if (activeConversationRef.current && activeConversationRef.current.id === conversationId) {
        setActiveConversation(null);
      }
      if (showToast) {
        showToast('Đã xóa cuộc hội thoại', 'success');
      }
    } catch (err: any) {
      console.error(err);
      if (showToast) {
        showToast('Không thể xóa cuộc hội thoại: ' + (err.response?.data || err.message), 'error');
      }
    }
  };

  const unreadTotal = Array.isArray(conversations) 
    ? conversations.reduce((acc, curr) => acc + (curr.unreadCount || 0), 0)
    : 0;

  return (
    <ChatContext.Provider value={{
      conversations,
      activeConversation,
      messages,
      stompClient,
      isChatOpen,
      unreadTotal,
      openChat,
      closeChat,
      setActiveConversation,
      sendMessage,
      fetchConversations,
      fetchMessages,
      startConversationWith,
      deleteConversation
    }}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within a ChatProvider');
  }
  return context;
};
