'use client';

import { useState, useRef, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { useMessages } from '@/lib/hooks/use-messages';
import { PageWrapper } from '@/components/layout';

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

function formatMessageTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatConversationTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  } else if (diffDays === 1) {
    return 'Yesterday';
  } else if (diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'short' });
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
}

function truncate(str: string, length: number): string {
  if (str.length <= length) return str;
  return str.slice(0, length) + '...';
}

// =============================================================================
// SKELETON COMPONENTS
// =============================================================================

function ConversationListSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="p-4 flex items-start gap-3 border-b border-gray-100">
          <div className="w-10 h-10 rounded-full bg-gray-200 animate-pulse flex-shrink-0" />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-24 bg-gray-200 animate-pulse rounded" />
              <div className="h-3 w-12 bg-gray-200 animate-pulse rounded" />
            </div>
            <div className="h-3 w-full bg-gray-200 animate-pulse rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function MessageThreadSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
          <div className="space-y-1">
            <div
              className={`h-14 rounded-2xl bg-gray-200 animate-pulse ${
                i % 2 === 0 ? 'w-56' : 'w-44'
              }`}
            />
            <div className="h-3 w-12 bg-gray-200 animate-pulse rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

// =============================================================================
// CHANNEL BADGE COMPONENT
// =============================================================================

function ChannelBadge({ channel }: { channel: string }) {
  const config: Record<string, { variant: 'success' | 'info' | 'warning'; label: string }> = {
    sms: { variant: 'info', label: 'SMS' },
    whatsapp: { variant: 'success', label: 'WhatsApp' },
    email: { variant: 'warning', label: 'Email' },
  };

  const { variant, label } = config[channel] || { variant: 'info', label: channel };
  return (
    <Badge variant={variant} size="sm">
      {label}
    </Badge>
  );
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export default function MessagesPage() {
  const {
    conversations,
    sendMessage,
    filters,
    updateFilters,
    isLoading,
    isSending,
  } = useMessages();

  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [messageInput, setMessageInput] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Derive selectedConversation and messages from conversations + selectedConversationId
  const selectedConversation = selectedConversationId
    ? conversations.find((c) => c.id === selectedConversationId) ?? null
    : null;
  const messages = useMemo(() => selectedConversation?.messages ?? [], [selectedConversation]);

  const selectConversation = (id: string) => {
    setSelectedConversationId(id);
  };

  // Scroll to bottom when messages change
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  // Handle sending a message
  const handleSendMessage = async () => {
    if (!messageInput.trim() || !selectedConversation || isSending) return;

    const content = messageInput.trim();
    setMessageInput('');
    await sendMessage({
      conversationId: selectedConversation.id,
      content,
      channel: selectedConversation.channel,
    });
  };

  // Handle key press in message input
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Group messages by date for timestamp dividers
  const getDateLabel = (dateString: string): string => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  };

  const shouldShowDateDivider = (index: number): boolean => {
    if (index === 0) return true;
    const current = new Date(messages[index].createdAt).toDateString();
    const previous = new Date(messages[index - 1].createdAt).toDateString();
    return current !== previous;
  };

  return (
    <PageWrapper>
      <div className="h-[calc(100vh-8rem)] flex gap-0 border border-gray-200 rounded-lg overflow-hidden bg-white">
      {/* ================================================================= */}
      {/* LEFT PANEL - Conversation List */}
      {/* ================================================================= */}
      <div className="w-80 lg:w-96 flex-shrink-0 border-r border-gray-200 flex flex-col">
        {/* Channel Filter Tabs */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            {(['all', 'sms', 'whatsapp', 'email'] as const).map((ch) => (
              <button
                key={ch}
                onClick={() => updateFilters({ channel: ch === 'all' ? undefined : ch })}
                className={`flex-1 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  (filters.channel || 'all') === (ch === 'all' ? undefined : ch) ||
                  (!filters.channel && ch === 'all')
                    ? 'bg-white shadow-sm text-gray-900'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {ch === 'all' ? 'All' : ch === 'sms' ? 'SMS' : ch === 'whatsapp' ? 'WhatsApp' : 'Email'}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input */}
        <div className="p-4 border-b border-gray-200">
          <Input
            placeholder="Search conversations..."
            value={filters.search || ''}
            onChange={(e) => updateFilters({ search: e.target.value })}
          />
        </div>

        {/* Conversation List */}
        {isLoading ? (
          <ConversationListSkeleton />
        ) : conversations.length === 0 ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              icon={
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                </svg>
              }
              title="No messages yet"
              description="WhatsApp and SMS conversations will appear here."
              variant="compact"
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {conversations.map((conversation) => (
              <button
                key={conversation.id}
                onClick={() => selectConversation(conversation.id)}
                className={`w-full p-4 flex items-start gap-3 text-left border-b border-gray-100 hover:bg-gray-50 transition-colors ${
                  selectedConversation?.id === conversation.id ? 'bg-blue-50 hover:bg-blue-50' : ''
                }`}
              >
                {/* Avatar with initials */}
                <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                  <span className="text-sm font-medium text-gray-600">
                    {getInitials(conversation.customer.name)}
                  </span>
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm truncate ${
                        conversation.unreadCount > 0
                          ? 'font-semibold text-gray-900'
                          : 'font-medium text-gray-900'
                      }`}
                    >
                      {conversation.customer.name}
                    </span>
                    <span className="text-xs text-gray-500 flex-shrink-0">
                      {formatConversationTime(conversation.lastMessageAt)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-0.5">
                    <p
                      className={`text-sm truncate ${
                        conversation.unreadCount > 0 ? 'text-gray-900 font-medium' : 'text-gray-500'
                      }`}
                    >
                      {truncate(conversation.lastMessage, 35)}
                    </p>
                    {conversation.unreadCount > 0 && (
                      <span className="flex-shrink-0 w-5 h-5 flex items-center justify-center bg-blue-600 text-white text-xs font-medium rounded-full">
                        {conversation.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ================================================================= */}
      {/* RIGHT PANEL - Message Thread */}
      {/* ================================================================= */}
      <div className="flex-1 flex flex-col min-w-0">
        {selectedConversation ? (
          <>
            {/* Header: customer name, channel badge, phone number */}
            <div className="p-4 border-b border-gray-200 flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                <span className="text-sm font-medium text-gray-600">
                  {getInitials(selectedConversation.customer.name)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-semibold text-gray-900 truncate">
                    {selectedConversation.customer.name}
                  </h2>
                  <ChannelBadge channel={selectedConversation.channel} />
                </div>
                <p className="text-sm text-gray-500 truncate">
                  {selectedConversation.customer.phone}
                </p>
              </div>
            </div>

            {/* Message Thread */}
            {isLoading ? (
              <MessageThreadSkeleton />
            ) : (
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-gray-50">
                {messages.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <EmptyState
                      icon={
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-8 h-8">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z" />
                        </svg>
                      }
                      title="No messages yet"
                      description="Start a conversation to see messages here."
                      variant="compact"
                    />
                  </div>
                ) : (
                  <>
                    {messages.map((message, index) => (
                      <div key={message.id}>
                        {/* Date divider */}
                        {shouldShowDateDivider(index) && (
                          <div className="flex items-center justify-center my-4">
                            <span className="px-3 py-1 bg-gray-200 text-gray-600 text-xs rounded-full">
                              {getDateLabel(message.createdAt)}
                            </span>
                          </div>
                        )}

                        {/* Message bubble */}
                        <div
                          className={`flex ${
                            message.direction === 'outbound' ? 'justify-end' : 'justify-start'
                          }`}
                        >
                          <div
                            className={`max-w-[70%] rounded-2xl px-4 py-2.5 ${
                              message.direction === 'outbound'
                                ? 'bg-blue-600 text-white rounded-br-md'
                                : 'bg-white border border-gray-200 text-gray-900 rounded-bl-md'
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                            <div
                              className={`flex items-center gap-1 mt-1 text-xs ${
                                message.direction === 'outbound' ? 'text-blue-200 justify-end' : 'text-gray-400'
                              }`}
                            >
                              <span>{formatMessageTime(message.createdAt)}</span>
                              {message.direction === 'outbound' && message.status && (
                                <span className="capitalize">{message.status}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>
            )}

            {/* Message Input */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <textarea
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    onKeyDown={handleKeyPress}
                    placeholder="Type a message..."
                    rows={1}
                    disabled={isSending}
                    className="w-full resize-none border border-gray-200 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 max-h-32 disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ minHeight: '42px' }}
                  />
                </div>
                <Button
                  onClick={handleSendMessage}
                  disabled={!messageInput.trim() || isSending}
                >
                  {isSending ? (
                    <svg
                      className="animate-spin w-5 h-5"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                  ) : (
                    <>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                        strokeWidth={1.5}
                        stroke="currentColor"
                        className="w-5 h-5"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5"
                        />
                      </svg>
                      Send
                    </>
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          /* Empty state - no conversation selected */
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <div className="w-20 h-20 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                  stroke="currentColor"
                  className="w-10 h-10 text-gray-400"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8.625 12a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375M21 12c0 4.556-4.03 8.25-9 8.25a9.764 9.764 0 01-2.555-.337A5.972 5.972 0 015.41 20.97a5.969 5.969 0 01-.474-.065 4.48 4.48 0 00.978-2.025c.09-.457-.133-.901-.467-1.226C3.93 16.178 3 14.189 3 12c0-4.556 4.03-8.25 9-8.25s9 3.694 9 8.25z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                Select a conversation to start messaging
              </h3>
              <p className="text-sm max-w-sm">
                Choose a conversation from the list to view messages and reply to your customers.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
    </PageWrapper>
  );
}
