import { useEffect, useRef, useState } from "react";
import { Hash, Heart, MessageCircle, Utensils, GraduationCap, Monitor, Building, Users, Globe } from "lucide-react";
import Message from "./Message";
import MessageInput from "./MessageInput";
import ReplyComposer from "./ReplyComposer";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useMobileViewport } from "@/hooks/use-mobile-viewport";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface ChatMessage {
  id: string;
  username: string;
  content: string;
  created_at: string;
  reported: boolean;
  replyToMessageId?: string;
  replyToContent?: string;
  replyToUsername?: string;
}

interface ChatAreaProps {
  channel: string;
  username: string;
  sessionId: string;
}

const channelIcons = {
  // Original channels
  general: <Globe className="w-5 h-5" />,
  confessions: <MessageCircle className="w-5 h-5" />,
  support: <Heart className="w-5 h-5" />,
  // Food outlets
  subspot: <Utensils className="w-5 h-5" />,
  fk: <Utensils className="w-5 h-5" />,
  ins: <Utensils className="w-5 h-5" />,
  gajalaxmi: <Utensils className="w-5 h-5" />,
  foodtruck: <Utensils className="w-5 h-5" />,
  // Lecture halls
  lt1: <GraduationCap className="w-5 h-5" />,
  lt2: <GraduationCap className="w-5 h-5" />,
  lt3: <GraduationCap className="w-5 h-5" />,
  lt4: <GraduationCap className="w-5 h-5" />,
  // Digital lecture halls
  dlt1: <Monitor className="w-5 h-5" />,
  dlt2: <Monitor className="w-5 h-5" />,
  dlt3: <Monitor className="w-5 h-5" />,
  dlt4: <Monitor className="w-5 h-5" />,
  dlt5: <Monitor className="w-5 h-5" />,
  dlt6: <Monitor className="w-5 h-5" />,
  dlt7: <Monitor className="w-5 h-5" />,
  dlt8: <Monitor className="w-5 h-5" />,
  // Campus facilities
  library: <Building className="w-5 h-5" />,
  auditorium: <Building className="w-5 h-5" />,
  sac: <Building className="w-5 h-5" />,
  gym: <Building className="w-5 h-5" />,
  // Mess
  amess: <Users className="w-5 h-5" />,
  cmess: <Users className="w-5 h-5" />,
  dmess: <Users className="w-5 h-5" />,
};

const channelDescriptions = {
  // Original channels
  general: "Campus-wide conversations",
  confessions: "Share your secrets anonymously",
  support: "A safe space for emotional support",
  // Food outlets
  subspot: "Subspot discussions",
  fk: "FK food court",
  ins: "INS canteen",
  gajalaxmi: "Gajalaxmi restaurant",
  foodtruck: "Food truck area",
  // Lecture halls
  lt1: "Lecture Theatre 1",
  lt2: "Lecture Theatre 2",
  lt3: "Lecture Theatre 3",
  lt4: "Lecture Theatre 4",
  // Digital lecture halls
  dlt1: "Digital Lecture Theatre 1",
  dlt2: "Digital Lecture Theatre 2",
  dlt3: "Digital Lecture Theatre 3",
  dlt4: "Digital Lecture Theatre 4",
  dlt5: "Digital Lecture Theatre 5",
  dlt6: "Digital Lecture Theatre 6",
  dlt7: "Digital Lecture Theatre 7",
  dlt8: "Digital Lecture Theatre 8",
  // Campus facilities
  library: "Library discussions",
  auditorium: "Auditorium events",
  sac: "Student Activity Center",
  gym: "Gymnasium discussions",
  // Mess
  amess: "A Mess discussions",
  cmess: "C Mess discussions",
  dmess: "D Mess discussions",
};

// Function to format channel names properly
const formatChannelName = (channelId: string): string => {
  // Handle special cases and acronyms
  const specialCases: { [key: string]: string } = {
    'general': 'General',
    'confessions': 'Confessions', 
    'support': 'Support',
    'subspot': 'Subspot',
    'fk': 'FK',
    'ins': 'INS',
    'gajalaxmi': 'Gajalaxmi',
    'foodtruck': 'Food Truck',
    'lt1': 'LT1',
    'lt2': 'LT2', 
    'lt3': 'LT3',
    'lt4': 'LT4',
    'dlt1': 'DLT1',
    'dlt2': 'DLT2',
    'dlt3': 'DLT3',
    'dlt4': 'DLT4',
    'dlt5': 'DLT5',
    'dlt6': 'DLT6',
    'dlt7': 'DLT7',
    'dlt8': 'DLT8',
    'library': 'Library',
    'auditorium': 'Auditorium',
    'sac': 'SAC',
    'gym': 'Gym',
    'amess': 'A Mess',
    'cmess': 'C Mess',
    'dmess': 'D Mess'
  };

  return specialCases[channelId] || channelId
    .split(/(?=[A-Z])/) // Split on capital letters
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};

export default function ChatArea({ channel, username, sessionId }: ChatAreaProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [replyToMessage, setReplyToMessage] = useState<{
    id: string;
    content: string;
    username: string;
  } | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(true); // For Load More
  const [oldestTimestamp, setOldestTimestamp] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messageRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const { toast } = useToast();
  const { isMobile, viewportHeight } = useMobileViewport();

  // Load More functionality
  const messageListRef = useRef<HTMLDivElement>(null);
  const [showLoadMore, setShowLoadMore] = useState(false);
  // Prevent auto-scroll when we're prepending older messages
  const skipAutoScrollRef = useRef<boolean>(false);
  // Track real-time subscription
  const realtimeChannelRef = useRef<RealtimeChannel | null>(null);
  const liveSinceRef = useRef<string | null>(null);

  // Scroll event: show Load More only when scrolled to top
  useEffect(() => {
    const ref = messageListRef.current;
    if (!ref) return;
    const handleScroll = () => {
      if (ref.scrollTop === 0 && hasMore && messages.length > 0) {
        setShowLoadMore(true);
      } else {
        setShowLoadMore(false);
      }
    };
    ref.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // Initial
    return () => ref.removeEventListener("scroll", handleScroll);
  }, [hasMore, messages]);

  // Handler for Load More button
  const handleLoadMore = async () => {
    if (!oldestTimestamp) {
      return;
    }
    setIsLoading(true);
    skipAutoScrollRef.current = true;
    
    try {
      const { data, error } = await supabase
        .from('messages')
        .select('*')
        .eq('channel', channel)
        .lt('created_at', oldestTimestamp)
        .order('created_at', { ascending: false })
        .limit(25);

      if (error) {
        throw error;
      }

      if (!data || data.length === 0) {
        setHasMore(false);
        setIsLoading(false);
        skipAutoScrollRef.current = false;
        return;
      }

      const items: ChatMessage[] = data.map((msg) => ({
        id: msg.id,
        username: msg.username,
        content: msg.content,
        created_at: msg.created_at,
        reported: Boolean(msg.reported),
        replyToMessageId: msg.reply_to_message_id || undefined,
        replyToContent: msg.reply_to_content || undefined,
        replyToUsername: msg.reply_to_username || undefined,
      }));

      // Reverse to prepend oldest messages first
      items.reverse();
      
      setMessages((prev) => {
        const existingIds = new Set(prev.map((msg) => msg.id));
        return [...items.filter((msg) => !existingIds.has(msg.id)), ...prev];
      });

      if (data.length > 0) {
        setOldestTimestamp(data[data.length - 1].created_at);
        setHasMore(data.length === 25);
      } else {
        setHasMore(false);
      }
    } catch (err: any) {
      console.error('Load More error:', err);
      toast({
        title: "Could not load more messages",
        description: err.message || "Please try again.",
        variant: "destructive",
      });
      setHasMore(false);
    }
    setIsLoading(false);
    skipAutoScrollRef.current = false;
  };
  const scrollToBottom = () => {
    if (messagesEndRef.current) {
      // Use requestAnimationFrame for smoother scrolling
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ 
          behavior: "smooth", 
          block: "end",
          inline: "nearest"
        });
      });
    }
  };

  const handleReply = (messageId: string, content: string, username: string) => {
    setReplyToMessage({ id: messageId, content, username });
  };

  const handleCancelReply = () => {
    setReplyToMessage(null);
  };

  const scrollToMessage = (messageId: string) => {
    const messageElement = messageRefs.current[messageId];
    if (messageElement) {
      // Use requestAnimationFrame for smoother scrolling
      requestAnimationFrame(() => {
        messageElement.scrollIntoView({ 
          behavior: "smooth", 
          block: "center",
          inline: "nearest"
        });
      });
      // Add subtle highlight effect
      messageElement.classList.add("animate-pulse");
      setTimeout(() => {
        messageElement.classList.remove("animate-pulse");
      }, 2000);
    } else {
      toast({
        title: "Original message not found",
        description: "The message you're replying to may have been removed.",
        variant: "destructive",
      });
    }
  };

  const subscribeToMessages = async () => {
    setIsLoading(true);
    
    // Unsubscribe from previous channel if exists
    if (realtimeChannelRef.current) {
      await supabase.removeChannel(realtimeChannelRef.current);
      realtimeChannelRef.current = null;
    }

    try {
      // 1) Load history once (newest 25)
      const { data: historyData, error: historyError } = await supabase
        .from('messages')
        .select('*')
        .eq('channel', channel)
        .order('created_at', { ascending: false })
        .limit(25);

      if (historyError) {
        throw historyError;
      }

      if (historyData && historyData.length > 0) {
        const historyItems: ChatMessage[] = historyData.map((msg) => ({
          id: msg.id,
          username: msg.username,
          content: msg.content,
          created_at: msg.created_at,
          reported: Boolean(msg.reported),
          replyToMessageId: msg.reply_to_message_id || undefined,
          replyToContent: msg.reply_to_content || undefined,
          replyToUsername: msg.reply_to_username || undefined,
        }));

        setMessages(historyItems.reverse());
        setOldestTimestamp(historyData[historyData.length - 1].created_at);
        setHasMore(historyData.length === 25);
        
        // Set liveSinceRef to the newest message timestamp
        liveSinceRef.current = historyData[0].created_at;
      } else {
        setMessages([]);
        setOldestTimestamp(null);
        setHasMore(false);
        liveSinceRef.current = new Date(Date.now() - 1000).toISOString();
      }

      setIsLoading(false);

      // 2) Set up real-time subscription for new messages
      // Note: This will fail gracefully if Realtime is not enabled
      try {
        const channelSubscription = supabase
        .channel(`messages:${channel}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `channel=eq.${channel}`,
          },
          (payload) => {
            const newMsg = payload.new as any;
            // Only add messages newer than what we loaded
            if (!liveSinceRef.current || newMsg.created_at > liveSinceRef.current) {
              const chatMsg: ChatMessage = {
                id: newMsg.id,
                username: newMsg.username,
                content: newMsg.content,
                created_at: newMsg.created_at,
                reported: Boolean(newMsg.reported),
                replyToMessageId: newMsg.reply_to_message_id || undefined,
                replyToContent: newMsg.reply_to_content || undefined,
                replyToUsername: newMsg.reply_to_username || undefined,
              };

              setMessages((prev) => {
                const prevIds = new Set(prev.map(m => m.id));
                if (!prevIds.has(chatMsg.id)) {
                  return [...prev, chatMsg];
                }
                return prev;
              });
            }
          }
        )
        .subscribe();

        realtimeChannelRef.current = channelSubscription;
      } catch (realtimeError) {
        // Realtime subscription failed - app will still work, just without real-time updates
        realtimeChannelRef.current = null;
      }
    } catch (error: any) {
      console.error('Error loading messages:', error);
      toast({
        title: "Failed to load messages",
        description: error.message || "Please refresh the page.",
        variant: "destructive",
      });
      setIsLoading(false);
    }
  };

  // Called on channel change
  useEffect(() => {
    setMessages([]);
    setOldestTimestamp(null);
    setHasMore(true);
    liveSinceRef.current = null;
    
    subscribeToMessages();
    
    return () => {
      // Cleanup real-time subscription
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current);
        realtimeChannelRef.current = null;
      }
    };
    // eslint-disable-next-line
  }, [channel]);

  useEffect(() => {
    if (messages.length > 0 && !skipAutoScrollRef.current) {
      scrollToBottom();
    }
    // eslint-disable-next-line
  }, [messages]);

  const sendMessage = async (content: string) => {
    setIsLoading(true);
    
    try {
      const messageData: any = {
        channel,
        username,
        content,
        reported: false,
        report_count: 0,
      };

      // Add reply data if replying to a message
      if (replyToMessage) {
        messageData.reply_to_message_id = replyToMessage.id;
        messageData.reply_to_content = replyToMessage.content;
        messageData.reply_to_username = replyToMessage.username;
      }

      const { error } = await supabase
        .from('messages')
        .insert([messageData]);
      
      if (error) {
        throw error;
      }
      
      // Clear reply state after sending
      setReplyToMessage(null);
      
      // Message sent successfully - real-time listener will pick it up
    } catch (error: any) {
      console.error('Error sending message:', error);
      
      let errorMessage = "Please try again.";
      if (error.code === 'PGRST116' || error.message?.includes('permission')) {
        errorMessage = "Permission denied. Check database policies.";
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast({
        title: "Failed to send message",
        description: errorMessage,
        variant: "destructive",
      });
    }
    
    setIsLoading(false);
  };

  const reportMessage = async (messageId: string) => {
    try {
      // First, increment the report count
      const { data: messageData, error: fetchError } = await supabase
        .from('messages')
        .select('report_count')
        .eq('id', messageId)
        .single();

      if (fetchError) {
        throw fetchError;
      }

      const newReportCount = (messageData?.report_count || 0) + 1;
      const shouldMarkReported = newReportCount >= 2;

      const { error: updateError } = await supabase
        .from('messages')
        .update({
          report_count: newReportCount,
          reported: shouldMarkReported,
        })
        .eq('id', messageId);

      if (updateError) {
        throw updateError;
      }

      toast({
        title: "Message reported",
        description: "Thank you for helping keep our community safe.",
      });
    } catch (error: any) {
      console.error('Error reporting message:', error);
      toast({
        title: "Failed to report message",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    }
  };


  return (
    <div className="flex-1 flex flex-col mobile-content lg:flex-col overflow-hidden" style={{ backgroundColor: '#1B1810' }}>
      {/* Slim channel header */}
      <div className="px-4 py-2 border-b border-border relative z-40 mobile-header mobile-safe-top lg:py-3" style={{ backgroundColor: '#2A2620' }}>
        <div className="flex items-baseline justify-between">
          <div className="flex items-center">
            <button 
              className="lg:hidden mr-3 text-white/60 hover:text-white/90"
              onClick={() => window.dispatchEvent(new CustomEvent('toggle-sidebar'))}
              aria-label="Toggle sidebar"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12"></line>
                <line x1="3" y1="6" x2="21" y2="6"></line>
                <line x1="3" y1="18" x2="21" y2="18"></line>
              </svg>
            </button>
            <div>
              <div className="text-[15px] font-semibold text-white flex items-center">
                {channelIcons[channel as keyof typeof channelIcons] || <Hash className="w-5 h-5" />}
                <span className="ml-2">{formatChannelName(channel)}</span>
              </div>
              <div className="text-[12px] text-white/50">
                {channelDescriptions[channel as keyof typeof channelDescriptions] || "Channel discussion"}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div ref={messageListRef} className="mobile-messages flex-1 overflow-y-auto overflow-x-hidden no-scrollbar px-4 py-3">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <p className="text-white/50 mb-2">No messages yet</p>
              <p className="text-sm text-white/50">Be the first to share something!</p>
            </div>
          </div>
        ) : (
          <>
            {showLoadMore && (
              <button
                className="w-full mb-2 py-2 bg-[#222] text-white/60 rounded hover:bg-[#333] transition disabled:opacity-60"
                onClick={handleLoadMore}
                disabled={isLoading}
              >
                {isLoading ? 'Loading...' : 'Load More'}
              </button>
            )}
            {messages.map((message, idx) => {
            const prev = messages[idx - 1];
            const isGrouped = prev && prev.username === message.username && (new Date(message.created_at).getTime() - new Date(prev.created_at).getTime()) < 3 * 60 * 1000;
            return (
              <div 
                key={message.id}
                ref={(el) => (messageRefs.current[message.id] = el)}
              >
                <Message
                  id={message.id}
                  username={message.username}
                  content={message.content}
                  createdAt={message.created_at}
                  reported={message.reported}
                  onReport={reportMessage}
                  onReply={handleReply}
                  onScrollToOriginal={scrollToMessage}
                  isGrouped={Boolean(isGrouped)}
                  replyToMessageId={message.replyToMessageId}
                  replyToContent={message.replyToContent}
                  replyToUsername={message.replyToUsername}
                  isOwnMessage={message.username === username}
                />
              </div>
            );
            })}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      <div className="mobile-input-area mobile-safe-bottom overflow-hidden">
        {replyToMessage && (
          <ReplyComposer
            replyToMessage={replyToMessage}
            onCancel={handleCancelReply}
            onScrollToOriginal={scrollToMessage}
          />
        )}
        <MessageInput onSendMessage={sendMessage} isLoading={isLoading} channel={channel} />
      </div>
    </div>
  );
}