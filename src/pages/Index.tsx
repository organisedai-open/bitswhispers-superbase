import { useState, useEffect } from "react";
import ChannelSidebar from "@/components/ChannelSidebar";
import ChatArea from "@/components/ChatArea";
import UsernamePrompt from "@/components/UsernamePrompt";
import { getSessionId } from "@/utils/session";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

const Index = () => {
  const [selectedChannel, setSelectedChannel] = useState("general");
  const [username, setUsername] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    // Check for existing username
    const storedUsername = sessionStorage.getItem("anonymous_username");
    if (storedUsername) {
      setUsername(storedUsername);
    }
    
    setSessionId(getSessionId());
    
    // Add event listener for sidebar toggle
    const handleToggleSidebar = () => setSidebarOpen(prev => !prev);
    window.addEventListener('toggle-sidebar', handleToggleSidebar);
    
    return () => {
      window.removeEventListener('toggle-sidebar', handleToggleSidebar);
    };
  }, []);

  const { toast } = useToast();

  const handleUsernameSet = async (newUsername: string) => {
    const normalized = newUsername.trim();
    if (!normalized) return;
    const key = normalized.toLowerCase();
    
    try {
      // Get or create a session ID for this user
      let userId = sessionStorage.getItem('supabase_user_id');
      if (!userId) {
        // Generate a simple session ID
        userId = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        sessionStorage.setItem('supabase_user_id', userId);
      }

      // Check if username is available using upsert with conflict handling
      const { data: existing, error: checkError } = await supabase
        .from('username_reservations')
        .select('*')
        .eq('username_key', key)
        .single();

      if (checkError && checkError.code !== 'PGRST116') {
        // PGRST116 is "not found" which is fine
        throw checkError;
      }

      // If username exists and is taken by a different user, reject
      if (existing && existing.user_id !== userId) {
        toast({
          title: "Username unavailable",
          description: "Please choose a different anonymous username.",
          variant: "destructive",
        });
        return;
      }

      // Upsert: insert or update if username_key matches or user_id matches
      const { error: upsertError } = await supabase
        .from('username_reservations')
        .upsert({
          username_key: key,
          username: normalized,
          user_id: userId,
          reserved_at: new Date().toISOString(),
        }, {
          onConflict: 'username_key',
        });

      if (upsertError) {
        throw upsertError;
      }

      sessionStorage.setItem("anonymous_username", normalized);
      setUsername(normalized);
    } catch (e: any) {
      console.error('Error setting username:', e);
      toast({
        title: "Could not set username",
        description: e.message || "Please try again.",
        variant: "destructive",
      });
    }
  };

  // Show username prompt if no username is set
  if (!username) {
    return <UsernamePrompt onUsernameSet={handleUsernameSet} />;
  }

  return (
    <div className="flex h-screen mobile-layout mobile-full-height lg:h-screen overflow-hidden" style={{ backgroundColor: '#1F1C09' }}>
      {/* Sidebar - Desktop */}
      <div className="hidden lg:block">
        <ChannelSidebar 
          selectedChannel={selectedChannel}
          onChannelSelect={setSelectedChannel}
        />
      </div>

      {/* Sidebar - Mobile */}
      {sidebarOpen && (
        <div className="lg:hidden mobile-sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}
      <div className={`
        lg:hidden mobile-sidebar
        ${sidebarOpen ? 'open' : ''}
      `}>
        <ChannelSidebar 
          selectedChannel={selectedChannel}
          onChannelSelect={(channel) => {
            setSelectedChannel(channel);
            setSidebarOpen(false);
          }}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      {/* Chat Area */}
      <ChatArea 
        channel={selectedChannel}
        username={username}
        sessionId={sessionId}
      />
    </div>
  );
};

export default Index;