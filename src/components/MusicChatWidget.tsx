import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Headphones,
  MessageCircle,
  Play,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { usePlayback } from "../context/PlaybackContext";
import {
  sendChatMessage,
  type ChatRequestMessage,
  type ChatSong,
} from "../services/api";
import "./MusicChatWidget.css";

interface ChatMessage {
  id: number;
  role: "assistant" | "user";
  text: string;
  songs?: ChatSong[];
  isError?: boolean;
}

// The exact song type playSong expects, taken from the hook so no import is needed.
type PlaybackSong = Parameters<ReturnType<typeof usePlayback>["playSong"]>[0];

// ChatSong fields can be missing, but the player's Song type needs real strings.
const toPlaybackSong = (song: ChatSong): PlaybackSong => ({
  ...song,
  image_url: song.image_url ?? "",
  song_url: song.song_url ?? "",
});

const starterPrompts = [
  "Make me an upbeat workout playlist",
  "Something calm to focus",
  "Recommend something chill",
];

export default function MusicChatWidget() {
  const { isAuthenticated, isLoading } = useAuth();
  const { currentSong, playSong } = usePlayback();
  const [isOpen, setIsOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: "assistant",
      text: "Hey! I’m your music sidekick. What are you in the mood to listen to?",
    },
  ]);
  const nextId = useRef(1);
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const messageList = messageListRef.current;
    if (messageList) {
      messageList.scrollTop = messageList.scrollHeight;
    }
  }, [messages, isOpen, isSending]);

  if (isLoading || !isAuthenticated) return null;

  const sendMessage = async (text: string) => {
    const trimmedText = text.trim();
    if (!trimmedText || isSending) return;

    const userMessage: ChatMessage = {
      id: nextId.current++,
      role: "user",
      text: trimmedText,
    };
    const history = [...messages, userMessage];
    setMessages(history);
    setDraft("");
    setIsSending(true);

    try {
      // skip the greeting (index 0); the server keeps only the last few turns
      const payload: ChatRequestMessage[] = history
        .slice(1)
        .filter((message) => !message.isError)
        .slice(-30)
        .map((m) => ({
          role: m.role,
          content: m.text.slice(0, 2000),
        }));
      const reply = await sendChatMessage(payload);
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: "assistant",
          text: reply.answer,
          songs: reply.songs,
        },
      ]);
    } catch (error) {
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: "assistant",
          text:
            error instanceof Error
              ? `Sorry, I couldn't send that: ${error.message}`
              : "Sorry, something went wrong on my end. Please try again.",
          isError: true,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(draft);
  };

  return (
    <div className={`music-chat-widget${currentSong ? " has-player" : ""}`}>
      {isOpen && (
        <section
          className="music-chat-panel"
          aria-label="Ampify music assistant"
        >
          <header className="music-chat-header">
            <div className="music-chat-avatar" aria-hidden="true">
              <Headphones size={20} />
            </div>
            <div className="music-chat-heading">
              <h2>Ampify AI</h2>
              <span>
                <span className="music-chat-status-dot" />
                Your music sidekick{" "}
                <span className="music-chat-preview">Preview</span>
              </span>
            </div>
            <button
              type="button"
              className="music-chat-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close music assistant"
            >
              <X size={19} />
            </button>
          </header>

          <div
            className="music-chat-messages"
            ref={messageListRef}
            aria-live="polite"
            aria-label="Chat messages"
          >
            <div className="music-chat-intro">
              <span className="music-chat-sparkle">
                <Sparkles size={16} />
              </span>
              <p>Find your next favorite sound.</p>
            </div>
            {messages.map((message) => (
              <div
                key={message.id}
                className={`music-chat-message music-chat-message-${message.role}`}
              >
                {message.text}
                {message.songs && message.songs.length > 0 && (
                  <ul className="music-chat-songs">
                    {message.songs.map((song) => (
                      <li key={song.id} className="music-chat-song">
                        {song.image_url ? (
                          <img src={song.image_url} alt="" loading="lazy" />
                        ) : (
                          <span
                            className="music-chat-song-art"
                            aria-hidden="true"
                          />
                        )}
                        <span className="music-chat-song-info">
                          <strong>{song.title}</strong>
                          <small>
                            {song.artist}
                            {song.mood ? ` · ${song.mood}` : ""}
                          </small>
                        </span>
                        <button
                          type="button"
                          className="music-chat-song-play"
                          onClick={() => playSong(toPlaybackSong(song))}
                          disabled={!song.song_url}
                          aria-label={`Play ${song.title}`}
                        >
                          <Play size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
            {isSending && (
              <div
                className="music-chat-message music-chat-message-assistant music-chat-typing"
                aria-label="Ampify AI is thinking"
              >
                <span />
                <span />
                <span />
              </div>
            )}
            {messages.length === 1 && !isSending && (
              <div className="music-chat-prompts">
                {starterPrompts.map((prompt) => (
                  <button
                    type="button"
                    key={prompt}
                    onClick={() => void sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form className="music-chat-composer" onSubmit={handleSubmit}>
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask for a vibe, artist, or song..."
              aria-label="Message Ampify AI"
              maxLength={2000}
              disabled={isSending}
            />
            <button
              type="submit"
              disabled={!draft.trim() || isSending}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          </form>
          <p className="music-chat-disclaimer">
            AI can make mistakes · Songs come from the Ampify catalog
          </p>
        </section>
      )}

      <button
        type="button"
        className={`music-chat-launcher${isOpen ? " is-open" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close music assistant" : "Open music assistant"}
        aria-expanded={isOpen}
      >
        {isOpen ? <X size={23} /> : <MessageCircle size={23} />}
        {!isOpen && (
          <span className="music-chat-launcher-label">Ask Ampify</span>
        )}
      </button>
    </div>
  );
}
