import {
  Bot,
  Check,
  Copy,
  Crown,
  Link2,
  LogOut,
  MessageCircle,
  Play,
  Send,
  Settings,
  UserPlus,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Avatar } from '../components/Avatar';
import { api, type FriendEntry } from '../lib/api';
import { getSocket } from '../lib/socket';
import { useAppStore } from '../store/useAppStore';

export function LobbyRoomPage() {
  const { user, currentLobby, setCurrentLobby, setPage, addToast } = useAppStore();
  const [chatText, setChatText] = useState('');
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [showInvite, setShowInvite] = useState(false);

  useEffect(() => {
    if (!currentLobby) {
      setPage('lobbies');
      return;
    }
    api
      .getFriends()
      .then((res) => setFriends(res.friends))
      .catch(() => {});
  }, [currentLobby?.code]);

  if (!currentLobby || !user) return null;

  const isHost = currentLobby.hostId === user.id;
  const mySeat = currentLobby.seats.find((s) => s.userId === user.id);
  const canStart = isHost && currentLobby.seats.length >= 2;
  const socket = getSocket();

  const inviteUrl = `${window.location.origin}/?join=${currentLobby.code}`;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(currentLobby.code).catch(() => {});
    addToast(`Room code ${currentLobby.code} copied!`, 'success');
  };

  const handleCopyInviteLink = () => {
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    addToast('Invite link copied! Paste it in WhatsApp or any chat.', 'success');
  };

  const handleShareWhatsApp = () => {
    const text = `Join my UNO Show 'em No Mercy table "${currentLobby.name}"!\nRoom Code: ${currentLobby.code}\nTap to join: ${inviteUrl}`;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  };

  const handleLeave = () => {
    socket?.emit('lobby:leave', { code: currentLobby.code });
    setCurrentLobby(null);
    setPage('lobbies');
  };

  const handleReadyToggle = () => {
    if (!mySeat || mySeat.isHost) return;
    socket?.emit('lobby:ready', { code: currentLobby.code, ready: !mySeat.ready });
  };

  const handleAddBot = () => {
    socket?.emit('lobby:addBot', { code: currentLobby.code }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) addToast(res?.error || 'Could not add bot', 'error');
    });
  };

  const handleRemoveBot = (botId: string) => {
    socket?.emit('lobby:removeBot', { code: currentLobby.code, botId });
  };

  const handleKick = (targetUserId: string) => {
    socket?.emit('lobby:kick', { code: currentLobby.code, targetUserId });
  };

  const handleSettingChange = (patch: Record<string, unknown>) => {
    socket?.emit('lobby:settings', { code: currentLobby.code, patch });
  };

  const handleStart = () => {
    socket?.emit('lobby:start', { code: currentLobby.code }, (res: { ok: boolean; error?: string }) => {
      if (!res?.ok) addToast(res?.error || 'Could not start game', 'error');
    });
  };

  const handleChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    socket?.emit('lobby:chat', { code: currentLobby.code, text: chatText });
    setChatText('');
  };

  const handleInviteFriend = (friendUserId: string, name: string) => {
    socket?.emit('lobby:invite', { code: currentLobby.code, friendUserId });
    addToast(`Invited ${name}!`, 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-panel flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              {currentLobby.name}
            </h1>
            <button
              onClick={handleCopyCode}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3 py-1 font-mono text-sm font-bold tracking-widest text-amber-300 hover:bg-amber-400/25"
            >
              {currentLobby.code}
              <Copy className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>
              {currentLobby.isPublic ? 'Public lobby' : 'Private lobby'} •{' '}
              {currentLobby.seats.length}/{currentLobby.maxPlayers} players seated
            </span>
            {currentLobby.settings.stacking &&
            currentLobby.settings.sevenZero &&
            currentLobby.settings.mercyThreshold === 25 ? (
              <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                Standard Ranked Rules
              </span>
            ) : (
              <span className="rounded-full border border-purple-400/30 bg-purple-500/15 px-2 py-0.5 text-[10px] font-bold text-purple-300">
                Custom Rules
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleCopyInviteLink}
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/15 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
          >
            <Link2 className="h-4 w-4" />
            Copy Link
          </button>
          <button
            onClick={handleShareWhatsApp}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow hover:bg-emerald-400"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </button>
          <button
            onClick={() => setShowInvite(!showInvite)}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20"
          >
            <UserPlus className="h-4 w-4 text-emerald-300" />
            Invite Friends
          </button>
          <button
            onClick={handleLeave}
            className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-300 hover:bg-red-500/20"
          >
            <LogOut className="h-4 w-4" />
            Leave
          </button>
        </div>
      </div>

      {/* Invite Friends Drawer */}
      {showInvite && (
        <div className="glass-panel rounded-2xl border border-emerald-400/30 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Invite Online Friends
            </span>
            <button onClick={() => setShowInvite(false)} className="text-slate-400 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          {friends.length === 0 ? (
            <div className="text-xs text-slate-400">
              No friends added yet. Add friends from the Friends tab!
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {friends.map((f) => (
                <button
                  key={f.friendshipId}
                  onClick={() => handleInviteFriend(f.user.id, f.user.displayName)}
                  className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white hover:border-amber-400/50 hover:bg-amber-400/15"
                >
                  <Avatar avatarId={f.user.avatarId} avatarColor={f.user.avatarColor} size="sm" />
                  <span>{f.user.displayName}</span>
                  <span className="text-amber-300">+ Invite</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Seats + Actions */}
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {Array.from({ length: currentLobby.maxPlayers }, (_, idx) => {
              const seat = currentLobby.seats[idx];
              if (!seat) {
                return (
                  <div
                    key={idx}
                    className="flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-black/20 p-4 text-center"
                  >
                    <span className="text-xs font-semibold text-slate-500">Empty Seat</span>
                    {isHost && (
                      <button
                        onClick={handleAddBot}
                        className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-bold text-slate-200 hover:bg-white/20"
                      >
                        <Bot className="h-3.5 w-3.5" /> Add Bot
                      </button>
                    )}
                  </div>
                );
              }
              return (
                <div
                  key={seat.userId}
                  className={`glass-panel relative flex h-36 flex-col items-center justify-center gap-2 rounded-2xl p-4 transition-all duration-200 ${
                    seat.ready || seat.isHost
                      ? 'ring-2 ring-emerald-400/45 shadow-[0_0_22px_rgba(16,185,129,0.16)]'
                      : ''
                  }`}
                >
                  {isHost && !seat.isHost && (
                    <button
                      onClick={() =>
                        seat.isBot ? handleRemoveBot(seat.userId) : handleKick(seat.userId)
                      }
                      title={seat.isBot ? 'Remove Bot' : 'Kick Player'}
                      className="absolute right-2 top-2 rounded-lg p-1 text-slate-400 hover:bg-red-500/20 hover:text-red-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}

                  <div className="relative">
                    <Avatar
                      avatarId={seat.avatarId}
                      avatarColor={seat.avatarColor}
                      size="lg"
                    />
                    {seat.isHost && (
                      <Crown className="absolute -right-2 -top-2 h-5 w-5 text-amber-400 drop-shadow" />
                    )}
                  </div>

                  <div className="text-center">
                    <div className="text-sm font-bold text-white">{seat.displayName}</div>
                    <div className="mt-0.5 flex items-center justify-center gap-1 text-[11px] font-semibold">
                      {seat.isBot ? (
                        <span className="text-cyan-300">AI Bot</span>
                      ) : seat.ready || seat.isHost ? (
                        <span className="inline-flex items-center gap-1 text-emerald-300">
                          <Check className="h-3 w-3" /> Ready
                        </span>
                      ) : (
                        <span className="text-slate-400">Waiting...</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary Start / Ready Button */}
          <div className="flex flex-wrap gap-3">
            {isHost ? (
              <>
                <button
                  onClick={handleStart}
                  disabled={!canStart}
                  className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 via-orange-500 to-amber-400 py-3.5 text-base font-bold text-slate-950 shadow-xl shadow-orange-500/25 transition hover:brightness-110 disabled:opacity-40"
                >
                  <Play className="h-5 w-5" />
                  Start Match ({currentLobby.seats.length} Players)
                </button>
                {currentLobby.seats.length < currentLobby.maxPlayers && (
                  <button
                    onClick={handleAddBot}
                    className="flex items-center gap-2 rounded-2xl border border-white/15 bg-white/10 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/20"
                  >
                    <Bot className="h-5 w-5 text-cyan-300" />
                    Add Bot
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={handleReadyToggle}
                className={`flex-1 rounded-2xl py-3.5 text-base font-bold transition ${
                  mySeat?.ready
                    ? 'border border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                }`}
              >
                {mySeat?.ready ? '✓ Ready! Waiting for Host' : 'Mark Ready'}
              </button>
            )}
          </div>
        </div>

        {/* Right Sidebar: Rules + Chat */}
        <div className="space-y-4">
          {/* Rules Panel */}
          <div className="glass-panel space-y-3 rounded-2xl p-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Settings className="h-4 w-4 text-amber-400" />
              House Rules {isHost ? '(Host)' : '(Read-only)'}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                disabled={!isHost}
                onClick={() => handleSettingChange({ stacking: !currentLobby.settings.stacking })}
                className={`rounded-xl border px-2.5 py-2 font-bold ${
                  currentLobby.settings.stacking
                    ? 'border-amber-400/40 bg-amber-400/15 text-amber-200'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                Stacking: {currentLobby.settings.stacking ? 'ON' : 'OFF'}
              </button>
              <button
                disabled={!isHost}
                onClick={() => handleSettingChange({ sevenZero: !currentLobby.settings.sevenZero })}
                className={`rounded-xl border px-2.5 py-2 font-bold ${
                  currentLobby.settings.sevenZero
                    ? 'border-cyan-400/40 bg-cyan-400/15 text-cyan-200'
                    : 'border-white/10 bg-white/5 text-slate-400'
                }`}
              >
                7–0 Rule: {currentLobby.settings.sevenZero ? 'ON' : 'OFF'}
              </button>
              <div className="rounded-xl border border-white/10 bg-black/30 px-2.5 py-2 text-center font-semibold text-slate-200">
                KO: {currentLobby.settings.mercyThreshold} cards
              </div>
              <div className="rounded-xl border border-white/10 bg-black/30 px-2.5 py-2 text-center font-semibold text-slate-200">
                Timer: {currentLobby.settings.turnTimerSeconds || 'Off'}s
              </div>
            </div>
          </div>

          {/* Lobby Chat */}
          <div className="glass-panel flex h-72 flex-col rounded-2xl p-4">
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              Table Chat
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto pr-1 text-xs">
              {currentLobby.messages.map((m) => (
                <div
                  key={m.id}
                  className={
                    m.isSystem
                      ? 'text-center italic text-slate-400'
                      : 'rounded-xl bg-white/5 px-3 py-1.5 text-slate-200'
                  }
                >
                  {!m.isSystem && (
                    <span className="mr-1.5 font-bold text-amber-300">{m.senderName}:</span>
                  )}
                  {m.text}
                </div>
              ))}
            </div>
            <form onSubmit={handleChat} className="mt-2 flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Say hi..."
                className="flex-1 rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-3 py-2 text-slate-950 hover:bg-amber-300"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
