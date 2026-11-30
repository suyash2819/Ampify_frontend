import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  Trash2,
  Music,
  Edit2,
  X,
  AlertCircle,
  CheckCircle,
  Info,
  Sparkles,
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Heart,
} from "lucide-react";
import {
  getUserPlaylists,
  createPlaylist,
  renamePlaylist,
  deletePlaylist,
  addSongToPlaylist,
  removeSongFromPlaylist,
  searchSongs,
  getSuggestedSongs,
  Playlist,
  Song,
} from "../services/api";
import { usePlayback } from "../context/PlaybackContext";
import { useLikedSongs } from "../context/LikedSongsContext";
import SongDetailsModal from "../components/SongDetailsModal";
import "./PlaylistsPage.css";

interface Toast {
  id: string;
  message: string;
  type: "success" | "error" | "warning" | "info";
}

const RECOMMENDED_PLAYLIST_ID = "__recommended_playlist__";
const RECOMMENDED_PLAYLIST_NAME = "Recommended Playlist";

const PlaylistsPage: React.FC = () => {
  // Playlist states
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(
    null,
  );
  const [playlistFilterQuery, setPlaylistFilterQuery] = useState("");

  // Music discovery states
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Song[]>([]);
  const [suggestions, setSuggestions] = useState<Song[]>([]);

  // Song details modal
  const [modalSong, setModalSong] = useState<Song | null>(null);

  // Modal toggle states
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Modal input fields state
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistDescription, setNewPlaylistDescription] = useState("");
  const [editPlaylistName, setEditPlaylistName] = useState("");
  const [editPlaylistDescription, setEditPlaylistDescription] = useState("");

  // Loading & Error states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initialLoadStarted = useRef(false);

  // Responsive mobile states
  const [isMobile, setIsMobile] = useState(window.innerWidth < 992);
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");

  // Toast notifications state
  const [toasts, setToasts] = useState<Toast[]>([]);

  // Liked songs context — the source of truth for the Liked Songs playlist's contents,
  // since liking/unliking a song anywhere in the app updates it immediately.
  const { isLiked, toggleLike, likedPlaylist } = useLikedSongs();

  // Helper to trigger toast notification
  const addToast = (message: string, type: Toast["type"]) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Global playback state (shared across the whole app so playback survives navigation)
  const { currentSong, queue, enqueue, playQueuedSong, removeAt, move } =
    usePlayback();
  const currentlyPlayingSongId = currentSong?.id ?? null;

  // Patch in the live Liked Songs contents from context so likes/unlikes made
  // anywhere (search modal, bottom bar, this page) show up here without a refetch.
  const displayPlaylists = playlists.map((p) =>
    p.is_liked_songs && likedPlaylist
      ? { ...p, songs: likedPlaylist.songs }
      : p,
  );

  const isRecommendedPlaylist = selectedPlaylistId === RECOMMENDED_PLAYLIST_ID;
  const selectedPlaylist =
    displayPlaylists.find((p) => p.id === selectedPlaylistId) ??
    (isRecommendedPlaylist
      ? {
          id: RECOMMENDED_PLAYLIST_ID,
          name: RECOMMENDED_PLAYLIST_NAME,
          description: "Picked for you based on your listening history.",
          songs: suggestions,
          image_url: suggestions[0]?.image_url,
        }
      : undefined);

  // Responsive listener
  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 992;
      setIsMobile(mobile);
      if (!mobile) {
        setMobileView("list"); // Reset mobile view state when switching to desktop
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Fetch initial data
  useEffect(() => {
    if (initialLoadStarted.current) return;
    initialLoadStarted.current = true;
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const fetchedPlaylists = await getUserPlaylists();
      setPlaylists(fetchedPlaylists);
      if (fetchedPlaylists.length > 0) {
        setSelectedPlaylistId(fetchedPlaylists[0].id);
      }

      const fetchedSuggestions = await getSuggestedSongs();
      setSuggestions(fetchedSuggestions);
      setLoading(false);
    } catch (err: unknown) {
      console.error("Error loading playlists page:", err);
      const message =
        err instanceof Error
          ? err.message
          : "Failed to load playlist data. Please try again.";
      setError(message || "Failed to load playlist data. Please try again.");
      setLoading(false);
    }
  };

  // Playlist CRUD: Create
  const handleCreatePlaylist = async () => {
    if (!newPlaylistName.trim()) {
      addToast("Playlist name cannot be empty", "warning");
      return;
    }
    try {
      const created = await createPlaylist(
        newPlaylistName.trim(),
        newPlaylistDescription.trim(),
      );
      setPlaylists((prev) => [created, ...prev]);
      setSelectedPlaylistId(created.id);
      setIsCreateModalOpen(false);
      setNewPlaylistName("");
      setNewPlaylistDescription("");
      addToast(`Playlist "${created.name}" created successfully!`, "success");
      if (isMobile) {
        setMobileView("detail");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to create playlist";
      addToast(message || "Failed to create playlist", "error");
    }
  };

  // Playlist CRUD: Rename / Edit details
  const handleRenamePlaylist = async () => {
    if (!selectedPlaylistId) return;
    if (!editPlaylistName.trim()) {
      addToast("Playlist name cannot be empty", "warning");
      return;
    }
    try {
      await renamePlaylist(
        selectedPlaylistId,
        editPlaylistName.trim(),
        editPlaylistDescription.trim(),
      );
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === selectedPlaylistId
            ? {
                ...p,
                name: editPlaylistName.trim(),
                description: editPlaylistDescription.trim(),
              }
            : p,
        ),
      );
      setIsRenameModalOpen(false);
      addToast("Playlist updated successfully!", "success");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update playlist";
      addToast(message || "Failed to update playlist", "error");
    }
  };

  // Playlist CRUD: Delete
  const handleDeletePlaylist = async () => {
    if (!selectedPlaylistId) return;
    const playlistName = selectedPlaylist?.name || "Playlist";
    try {
      await deletePlaylist(selectedPlaylistId);
      const updatedPlaylists = playlists.filter(
        (p) => p.id !== selectedPlaylistId,
      );
      setPlaylists(updatedPlaylists);
      setIsDeleteModalOpen(false);

      // Auto select another playlist if available
      if (updatedPlaylists.length > 0) {
        setSelectedPlaylistId(updatedPlaylists[0].id);
      } else {
        setSelectedPlaylistId(null);
      }

      addToast(`Playlist "${playlistName}" deleted.`, "info");
      if (isMobile) {
        setMobileView("list");
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to delete playlist";
      addToast(message || "Failed to delete playlist", "error");
    }
  };

  // Open Rename Modal with populated values
  const openRenameModal = () => {
    if (!selectedPlaylist) return;
    setEditPlaylistName(selectedPlaylist.name);
    setEditPlaylistDescription(selectedPlaylist.description || "");
    setIsRenameModalOpen(true);
  };

  // Song Search Event
  const handleSearch = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    if (query.trim()) {
      try {
        const results = await searchSongs(query);
        setSearchResults(results);
      } catch (err) {
        console.error("Error searching songs:", err);
      }
    } else {
      setSearchResults([]);
    }
  };

  // Create a playlist from the song details modal's "Add to playlist" menu
  const handleCreatePlaylistInline = async (
    name: string,
  ): Promise<Playlist> => {
    const created = await createPlaylist(name);
    setPlaylists((prev) => [created, ...prev]);
    addToast(`Playlist "${created.name}" created successfully!`, "success");
    return created;
  };

  // Add song to playlist (with duplicate check)
  const handleAddSong = async (song: Song, targetPlaylist?: Playlist) => {
    const target = targetPlaylist || selectedPlaylist;
    if (!target) {
      addToast("Please select or create a playlist first", "warning");
      return;
    }

    // Check if song already exists (duplicate prevention)
    const alreadyExists = target.songs.some((s) => s.id === song.id);
    if (alreadyExists) {
      addToast(`"${song.title}" is already in this playlist`, "warning");
      return;
    }

    try {
      await addSongToPlaylist(target.id, song);
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id === target.id) {
            return { ...p, songs: [...p.songs, song] };
          }
          return p;
        }),
      );
      addToast(`Added "${song.title}" to "${target.name}"`, "success");
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Failed to add song";
      addToast(message || "Failed to add song", "error");
    }
  };

  // Remove song from playlist
  const handleRemoveSong = async (songId: string, songTitle: string) => {
    if (!selectedPlaylistId) return;
    try {
      await removeSongFromPlaylist(selectedPlaylistId, songId);
      setPlaylists((prev) =>
        prev.map((p) => {
          if (p.id === selectedPlaylistId) {
            return { ...p, songs: p.songs.filter((s) => s.id !== songId) };
          }
          return p;
        }),
      );
      addToast(`Removed "${songTitle}" from playlist`, "info");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to remove song";
      addToast(message || "Failed to remove song", "error");
    }
  };

  // Handle like toggle with toast feedback
  const handleToggleLike = async (song: Song) => {
    const wasLiked = isLiked(song.id);
    await toggleLike(song);
    if (wasLiked) {
      addToast(`Removed "${song.title}" from Liked Songs`, "info");
    } else {
      addToast(`Added "${song.title}" to Liked Songs ❤️`, "success");
    }
  };

  // Filter playlists in sidebar (include all — liked songs shown first due to backend ordering)
  const filteredPlaylists = displayPlaylists.filter((p) =>
    p.name.toLowerCase().includes(playlistFilterQuery.toLowerCase()),
  );
  const showRecommendedPlaylist = RECOMMENDED_PLAYLIST_NAME.toLowerCase().includes(
    playlistFilterQuery.toLowerCase(),
  );

  // Render Loader
  if (loading) {
    return (
      <div className="playlists-page">
        <div className="container loading-wrapper">
          <div className="loading-spinner"></div>
          <p className="loading-text">Loading your music library...</p>
        </div>
      </div>
    );
  }

  // Render Error State
  if (error) {
    return (
      <div className="playlists-page">
        <div className="container">
          <div className="error-alert-card">
            <AlertCircle size={40} className="text-danger mb-3" />
            <h3 className="error-title">Oops! Something went wrong</h3>
            <p className="error-description">{error}</p>
            <button className="btn-premium" onClick={loadData}>
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="playlists-page">
      <div className="container-fluid px-md-5">
        <div className="playlists-container">
          {/* LEFT SIDEBAR: Playlists selector */}
          {(!isMobile || mobileView === "list") && (
            <div className="playlists-sidebar">
              <div className="sidebar-header">
                <span className="sidebar-title">Your Library</span>
                <button
                  className="btn-create-playlist"
                  onClick={() => setIsCreateModalOpen(true)}
                  title="Create playlist"
                  aria-label="Create playlist"
                >
                  <Plus size={18} />
                  <span>New</span>
                </button>
              </div>

              <div className="sidebar-search-box">
                <Search size={16} className="sidebar-search-icon" />
                <input
                  type="text"
                  placeholder="Filter playlists..."
                  className="sidebar-search-input"
                  value={playlistFilterQuery}
                  onChange={(e) => setPlaylistFilterQuery(e.target.value)}
                />
              </div>

              <div className="playlists-list-scroll">
                {showRecommendedPlaylist && (
                  <div
                    className={`playlist-list-item recommended-playlist-item ${isRecommendedPlaylist ? "active" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => {
                      setSelectedPlaylistId(RECOMMENDED_PLAYLIST_ID);
                      if (isMobile) setMobileView("detail");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setSelectedPlaylistId(RECOMMENDED_PLAYLIST_ID);
                        if (isMobile) setMobileView("detail");
                      }
                    }}
                  >
                    <div className="mini-art recommended-playlist-art">
                      <Sparkles size={22} />
                    </div>
                    <div className="item-details">
                      <h4 className="item-name">
                        {RECOMMENDED_PLAYLIST_NAME}
                      </h4>
                      <p className="item-count">
                        {suggestions.length}{" "}
                        {suggestions.length === 1 ? "song" : "songs"}
                      </p>
                    </div>
                  </div>
                )}
                {filteredPlaylists.length > 0 ? (
                  filteredPlaylists.map((playlist) => (
                    <div
                      key={playlist.id}
                      className={`playlist-list-item ${selectedPlaylistId === playlist.id ? "active" : ""} ${playlist.is_liked_songs ? "liked-songs-item" : ""}`}
                      onClick={() => {
                        setSelectedPlaylistId(playlist.id);
                        if (isMobile) {
                          setMobileView("detail");
                        }
                      }}
                    >
                      {playlist.is_liked_songs ? (
                        <div className="mini-art liked-songs-mini-art">
                          <Heart size={22} fill="currentColor" />
                        </div>
                      ) : (
                        <img
                          src={
                            playlist.image_url ||
                            "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=150&auto=format&fit=crop&q=60"
                          }
                          alt={playlist.name}
                          className="mini-art"
                        />
                      )}
                      <div className="item-details">
                        <h4 className="item-name">{playlist.name}</h4>
                        <p className="item-count">
                          {playlist.songs.length}{" "}
                          {playlist.songs.length === 1 ? "song" : "songs"}
                        </p>
                      </div>
                    </div>
                  ))
                ) : !showRecommendedPlaylist ? (
                  <div className="empty-state-box py-4">
                    <Music size={28} />
                    <p className="empty-state-title">No playlists found</p>
                    {playlists.length === 0 && (
                      <button
                        className="btn-premium btn-sm mt-3"
                        onClick={() => setIsCreateModalOpen(true)}
                      >
                        Create One
                      </button>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          )}

          {/* RIGHT SIDEBAR / CONTENT PANEL: Playlist details & edit */}
          {(!isMobile || mobileView === "detail") && (
            <div className="playlist-main-content">
              {isMobile && (
                <button
                  className="btn-premium-outline mb-4"
                  onClick={() => setMobileView("list")}
                >
                  <ArrowLeft size={16} className="me-2" />
                  Back to Library
                </button>
              )}

              {selectedPlaylist ? (
                <>
                  {/* Selected Playlist Hero Details */}
                  <div className="playlist-detail-card">
                    <div className="detail-hero-section">
                      <div className="large-art-container">
                        {selectedPlaylist.is_liked_songs ? (
                          <div className="liked-songs-art-large">
                            <Heart size={64} fill="currentColor" />
                          </div>
                        ) : (
                          <img
                            src={
                              selectedPlaylist.image_url ||
                              "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=300&auto=format&fit=crop&q=60"
                            }
                            alt={selectedPlaylist.name}
                          />
                        )}
                      </div>
                      <div className="detail-info">
                        <span className="badge-playlist">
                          {isRecommendedPlaylist
                            ? "✨ Recommended"
                            : selectedPlaylist.is_liked_songs
                              ? "❤️ Liked Songs"
                              : "Playlist"}
                        </span>
                        <h2 className="playlist-title-header">
                          {selectedPlaylist.name}
                        </h2>
                        {selectedPlaylist.description && (
                          <p className="playlist-description-text">
                            {selectedPlaylist.description}
                          </p>
                        )}
                        <div className="detail-stats">
                          <span>
                            {isRecommendedPlaylist
                              ? "Based on your listening history"
                              : "Created by you"}
                          </span>
                          <span className="bullet-separator">•</span>
                          <span>
                            {selectedPlaylist.songs.length}{" "}
                            {selectedPlaylist.songs.length === 1
                              ? "song"
                              : "songs"}
                          </span>
                        </div>
                        {/* Hide Edit/Delete for Liked Songs */}
                        {!selectedPlaylist.is_liked_songs &&
                          !isRecommendedPlaylist && (
                          <div className="action-buttons-group">
                            <button
                              className="btn-premium-outline"
                              onClick={openRenameModal}
                            >
                              <Edit2 size={16} />
                              Edit Details
                            </button>
                            <button
                              className="btn-premium-danger-outline"
                              onClick={() => setIsDeleteModalOpen(true)}
                            >
                              <Trash2 size={16} />
                              Delete Playlist
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Playlist Songs Table */}
                    <div className="songs-table-section mt-4">
                      <div className="song-table-header">
                        <div>#</div>
                        <div>Cover</div>
                        <div>Title</div>
                        <div>Artist</div>
                        <div className="text-center">Action</div>
                      </div>

                      <div className="song-list-scroll">
                        {selectedPlaylist.songs.length > 0 ? (
                          selectedPlaylist.songs.map((song, index) => (
                            <div
                              key={`${song.id}-${index}`}
                              className={`song-table-row ${currentlyPlayingSongId === song.id ? "playing" : ""}`}
                            >
                              <div className="row-index">{index + 1}</div>
                              <img
                                src={
                                  song.image_url ||
                                  "https://images.unsplash.com/photo-1614613535308-eb5fbd3d2c17?w=100&auto=format&fit=crop&q=60"
                                }
                                alt={song.title}
                                className="song-image clickable"
                                role="button"
                                tabIndex={0}
                                onClick={() => setModalSong(song)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") setModalSong(song);
                                }}
                                aria-label={`View details for ${song.title}`}
                              />
                              <div
                                className="song-title-col clickable-title"
                                role="button"
                                tabIndex={0}
                                onClick={() => setModalSong(song)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") setModalSong(song);
                                }}
                                aria-label={`View details for ${song.title}`}
                              >
                                {song.title}
                              </div>
                              <div className="song-artist-col">
                                {song.artist}
                              </div>
                              <div className="song-action-buttons">
                                {/* Like button */}
                                <button
                                  className={`btn-like-song${isLiked(song.id) ? " liked" : ""}`}
                                  onClick={() => handleToggleLike(song)}
                                  title={
                                    isLiked(song.id) ? "Unlike" : "Like song"
                                  }
                                  aria-label={
                                    isLiked(song.id)
                                      ? `Unlike ${song.title}`
                                      : `Like ${song.title}`
                                  }
                                  aria-pressed={isLiked(song.id)}
                                >
                                  <Heart
                                    size={15}
                                    fill={
                                      isLiked(song.id) ? "currentColor" : "none"
                                    }
                                  />
                                </button>

                                <button
                                  className="btn-add-queue"
                                  onClick={() => {
                                    enqueue(song);
                                    addToast(`Queued "${song.title}"`, "info");
                                  }}
                                  title="Add to queue"
                                  aria-label={`Add ${song.title} to queue`}
                                >
                                  Add to queue
                                </button>

                                {!selectedPlaylist.is_liked_songs &&
                                  !isRecommendedPlaylist && (
                                  <button
                                    className="btn-remove-song"
                                    onClick={() =>
                                      handleRemoveSong(song.id, song.title)
                                    }
                                    title="Remove song from playlist"
                                    aria-label={`Remove ${song.title} from playlist`}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                )}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="empty-state-box py-5">
                            <Music size={40} />
                            <p className="empty-state-title">
                              {isRecommendedPlaylist
                                ? "No recommendations yet"
                                : selectedPlaylist.is_liked_songs
                                  ? "No liked songs yet"
                                  : "This playlist is empty"}
                            </p>
                            <p className="empty-state-subtitle">
                              {isRecommendedPlaylist
                                ? "Recommendations based on your listening history will appear here."
                                : selectedPlaylist.is_liked_songs
                                  ? "Heart a song to save it here."
                                  : "Search for songs below to add them to your playlist."}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Playback Queue Panel */}
                  <div className="queue-panel mt-4">
                    <h4 className="fs-6 mb-2">Up Next</h4>
                    {queue.length === 0 ? (
                      <p className="text-white-50 fs-7">Queue is empty</p>
                    ) : (
                      <div className="queue-list">
                        {queue.map((qSong, qi) => (
                          <div
                            key={`${qSong.id}-${qi}`}
                            className="queue-item d-flex align-items-center justify-content-between"
                          >
                            <div
                              className="d-flex align-items-center gap-2 queue-play-target"
                              role="button"
                              tabIndex={0}
                              onClick={(e) => {
                                // avoid triggering when clicking control buttons
                                const target = e.target as HTMLElement;
                                if (target.closest(".queue-controls")) return;
                                playQueuedSong(qi);
                                addToast(`Now playing: ${qSong.title}`, "info");
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  playQueuedSong(qi);
                                  addToast(
                                    `Now playing: ${qSong.title}`,
                                    "info",
                                  );
                                }
                              }}
                            >
                              <img
                                src={qSong.image_url}
                                alt={qSong.title}
                                style={{
                                  width: 48,
                                  height: 48,
                                  objectFit: "cover",
                                }}
                              />
                              <div>
                                <div className="queue-title">{qSong.title}</div>
                                <div className="queue-artist text-white-50 fs-7">
                                  {qSong.artist}
                                </div>
                              </div>
                            </div>
                            <div className="queue-controls d-flex gap-2">
                              {qi > 0 && (
                                <button
                                  className="btn-queue-move"
                                  onClick={() => move(qi, qi - 1)}
                                  title="Move up"
                                  aria-label="Move up"
                                >
                                  <ArrowUp size={16} />
                                </button>
                              )}

                              {qi < queue.length - 1 && (
                                <button
                                  className="btn-queue-move"
                                  onClick={() => move(qi, qi + 1)}
                                  title="Move down"
                                  aria-label="Move down"
                                >
                                  <ArrowDown size={16} />
                                </button>
                              )}
                              <button
                                className="btn-remove-song"
                                onClick={() => removeAt(qi)}
                                title="Remove from queue"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Add Music Search and Suggestions — hide for Liked Songs */}
                  {!selectedPlaylist.is_liked_songs &&
                    !isRecommendedPlaylist && (
                    <div className="music-discovery-container">
                      <h3 className="discovery-section-title">
                        Add songs to this playlist
                      </h3>

                      <div className="row">
                        {/* Search for songs */}
                        <div className="col-12 mb-4">
                          <div className="pe-lg-4">
                            <h4 className="fs-6 fw-bold mb-3 text-white-50">
                              Search for tracks
                            </h4>
                            <div className="discovery-search-wrapper">
                              <Search
                                size={18}
                                className="discovery-search-icon"
                              />
                              <input
                                type="text"
                                className="discovery-search-input"
                                placeholder="Search by song name or artist..."
                                value={searchQuery}
                                onChange={handleSearch}
                              />
                            </div>

                            <div className="search-results-list">
                              {searchResults.length > 0 ? (
                                searchResults.map((song) => {
                                  const isAdded = selectedPlaylist.songs.some(
                                    (s) => s.id === song.id,
                                  );
                                  return (
                                    <div
                                      key={song.id}
                                      className="discovery-song-item"
                                    >
                                      <img
                                        src={song.image_url}
                                        alt={song.title}
                                        className="clickable"
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => setModalSong(song)}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter")
                                            setModalSong(song);
                                        }}
                                        aria-label={`View ${song.title} details`}
                                        style={{ cursor: "pointer" }}
                                      />
                                      <div className="discovery-song-details">
                                        <span
                                          className="discovery-song-title clickable-title"
                                          role="button"
                                          tabIndex={0}
                                          onClick={() => setModalSong(song)}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter")
                                              setModalSong(song);
                                          }}
                                        >
                                          {song.title}
                                        </span>
                                        <span className="discovery-song-artist">
                                          {song.artist}
                                        </span>
                                      </div>
                                      <div className="discovery-actions">
                                        <button
                                          className={`btn-like-song${isLiked(song.id) ? " liked" : ""}`}
                                          onClick={() => handleToggleLike(song)}
                                          title={
                                            isLiked(song.id) ? "Unlike" : "Like"
                                          }
                                          aria-label={
                                            isLiked(song.id)
                                              ? `Unlike ${song.title}`
                                              : `Like ${song.title}`
                                          }
                                        >
                                          <Heart
                                            size={15}
                                            fill={
                                              isLiked(song.id)
                                                ? "currentColor"
                                                : "none"
                                            }
                                          />
                                        </button>
                                        <button
                                          className="btn-add-song"
                                          onClick={() => handleAddSong(song)}
                                          disabled={isAdded}
                                        >
                                          {isAdded
                                            ? "Added"
                                            : "Add to Playlist"}
                                        </button>
                                        <button
                                          className="btn-add-queue ms-2"
                                          onClick={() => {
                                            enqueue(song);
                                            addToast(
                                              `Queued "${song.title}"`,
                                              "info",
                                            );
                                          }}
                                        >
                                          Add to queue
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              ) : searchQuery.trim() ? (
                                <p className="text-white-50 fs-7 italic py-2">
                                  No matches found for "{searchQuery}"
                                </p>
                              ) : (
                                <p className="text-white-50 fs-7 italic py-2">
                                  Type above to search Ampify's library
                                </p>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Suggested Songs (disabled; retained for future use)
                        <div className="col-lg-5">
                          <div>
                            <h4 className="fs-6 fw-bold mb-3 text-white-50 d-flex align-items-center gap-2">
                              <Sparkles size={16} className="text-info" />
                              Recommended for you
                            </h4>

                            <div className="suggestions-list">
                              {suggestions.length > 0 ? (
                                suggestions.map((song) => {
                                  const isAdded = selectedPlaylist.songs.some(
                                    (item) => item.id === song.id,
                                  );
                                  return (
                                    <div
                                      key={song.id}
                                      className="discovery-song-item"
                                    >
                                      <img
                                        src={song.image_url}
                                        alt={song.title}
                                        className="clickable"
                                        role="button"
                                        tabIndex={0}
                                        onClick={() => setModalSong(song)}
                                        onKeyDown={(event) => {
                                          if (event.key === "Enter") {
                                            setModalSong(song);
                                          }
                                        }}
                                        aria-label={`View ${song.title} details`}
                                        style={{ cursor: "pointer" }}
                                      />
                                      <div className="discovery-song-details">
                                        <span
                                          className="discovery-song-title clickable-title"
                                          role="button"
                                          tabIndex={0}
                                          onClick={() => setModalSong(song)}
                                          onKeyDown={(event) => {
                                            if (event.key === "Enter") {
                                              setModalSong(song);
                                            }
                                          }}
                                        >
                                          {song.title}
                                        </span>
                                        <span className="discovery-song-artist">
                                          {song.artist}
                                        </span>
                                      </div>
                                      <div className="discovery-actions">
                                        <button
                                          className={`btn-like-song${isLiked(song.id) ? " liked" : ""}`}
                                          onClick={() =>
                                            handleToggleLike(song)
                                          }
                                          title={
                                            isLiked(song.id)
                                              ? "Unlike"
                                              : "Like"
                                          }
                                          aria-label={
                                            isLiked(song.id)
                                              ? `Unlike ${song.title}`
                                              : `Like ${song.title}`
                                          }
                                        >
                                          <Heart
                                            size={15}
                                            fill={
                                              isLiked(song.id)
                                                ? "currentColor"
                                                : "none"
                                            }
                                          />
                                        </button>
                                        <button
                                          className="btn-add-song"
                                          onClick={() => handleAddSong(song)}
                                          disabled={isAdded}
                                        >
                                          {isAdded ? "Added" : "Add"}
                                        </button>
                                        <button
                                          className="btn-add-queue ms-2"
                                          onClick={() => {
                                            enqueue(song);
                                            addToast(
                                              `Queued "${song.title}"`,
                                              "info",
                                            );
                                          }}
                                        >
                                          Add to queue
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })
                              ) : (
                                <p className="text-white-50 fs-7 py-2">
                                  No recommendations available
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                        */}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="empty-state-box py-5">
                  <Music size={50} />
                  <p className="empty-state-title">No playlist selected</p>
                  <p className="empty-state-subtitle">
                    Select a playlist from the sidebar library or create a new
                    one to begin.
                  </p>
                  <button
                    className="btn-premium mt-4"
                    onClick={() => setIsCreateModalOpen(true)}
                  >
                    <Plus size={18} />
                    Create Playlist
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* CREATE MODAL */}
      {isCreateModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsCreateModalOpen(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3>Create Playlist</h3>
              <button
                className="btn-close-toast"
                onClick={() => setIsCreateModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <p>Design a new home for your favorite tracks.</p>

            <div className="modal-form-group">
              <label>Playlist Name</label>
              <input
                type="text"
                className="modal-input"
                placeholder="e.g. Late Night Vibe"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="modal-form-group">
              <label>Description (Optional)</label>
              <textarea
                className="modal-input"
                placeholder="Describe the mood of this playlist..."
                value={newPlaylistDescription}
                onChange={(e) => setNewPlaylistDescription(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button
                className="btn-premium-outline"
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </button>
              <button className="btn-premium" onClick={handleCreatePlaylist}>
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RENAME / EDIT DETAILS MODAL */}
      {isRenameModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsRenameModalOpen(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3>Edit Playlist Details</h3>
              <button
                className="btn-close-toast"
                onClick={() => setIsRenameModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <p>Update the name and description details of this playlist.</p>

            <div className="modal-form-group">
              <label>Playlist Name</label>
              <input
                type="text"
                className="modal-input"
                placeholder="Playlist Name"
                value={editPlaylistName}
                onChange={(e) => setEditPlaylistName(e.target.value)}
                autoFocus
              />
            </div>

            <div className="modal-form-group">
              <label>Description (Optional)</label>
              <textarea
                className="modal-input"
                placeholder="Description of the playlist..."
                value={editPlaylistDescription}
                onChange={(e) => setEditPlaylistDescription(e.target.value)}
              />
            </div>

            <div className="modal-actions">
              <button
                className="btn-premium-outline"
                onClick={() => setIsRenameModalOpen(false)}
              >
                Cancel
              </button>
              <button className="btn-premium" onClick={handleRenamePlaylist}>
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && (
        <div
          className="modal-overlay"
          onClick={() => setIsDeleteModalOpen(false)}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h3 className="text-danger">Delete Playlist</h3>
              <button
                className="btn-close-toast"
                onClick={() => setIsDeleteModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-4">
              Are you sure you want to delete{" "}
              <strong>"{selectedPlaylist?.name}"</strong>? This will permanently
              erase the playlist. Your songs will remain in the main library.
            </p>

            <div className="modal-actions">
              <button
                className="btn-premium-outline"
                onClick={() => setIsDeleteModalOpen(false)}
              >
                Cancel
              </button>
              <button
                className="btn-premium btn-premium-danger-outline border-0 py-2 px-4"
                onClick={handleDeletePlaylist}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST SYSTEM CONTAINER */}
      <div className="toast-container">
        {toasts.map((toast) => (
          <div key={toast.id} className={`custom-toast toast-${toast.type}`}>
            <div className="toast-icon">
              {toast.type === "success" && <CheckCircle size={18} />}
              {toast.type === "error" && <AlertCircle size={18} />}
              {toast.type === "warning" && <AlertTriangle size={18} />}
              {toast.type === "info" && <Info size={18} />}
            </div>
            <div className="toast-content">
              <p className="toast-message">{toast.message}</p>
            </div>
            <button
              className="btn-close-toast"
              onClick={() => removeToast(toast.id)}
            >
              <X size={14} />
            </button>
          </div>
        ))}
      </div>

      {/* SONG DETAILS MODAL */}
      <SongDetailsModal
        song={modalSong}
        onClose={() => setModalSong(null)}
        playlists={displayPlaylists}
        onAddToPlaylist={(song, playlist) => handleAddSong(song, playlist)}
        onCreatePlaylist={handleCreatePlaylistInline}
      />
    </div>
  );
};

export default PlaylistsPage;
