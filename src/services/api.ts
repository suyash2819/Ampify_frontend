// API configuration
const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:3001/api";

interface SignupPayload {
  name: string;
  email: string;
  password: string;
}

interface SigninPayload {
  email: string;
  password: string;
}

interface SignupResponse {
  id: string;
  name: string;
  email: string;
  created_at: string;
  updated_at: string;
  access_token: string;
}

interface SigninResponse {
  access_token: string;
  token_type: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  created_at?: string;
  updated_at?: string;
}

interface Genre {
  id: string;
  name: string;
  created_at?: string;
  updated_at?: string;
}

interface Artist {
  id: string;
  name: string;
  genre_id: string;
  image_url?: string;
  created_at?: string;
  updated_at?: string;
}

interface PreferencePayload {
  user_id: string;
  genre_id?: string | null;
  artist_id?: string | null;
}

interface PreferenceResponse {
  id: string;
  user_id: string;
  genre_id?: string | null;
  artist_id?: string | null;
  created_at: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  album?: string;
  duration?: string;
  image_url: string;
  song_url: string;
}

export interface ChatRequestMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSong {
  id: string;
  title: string;
  artist: string;
  mood?: string | null;
  image_url?: string | null;
  song_url?: string | null;
  file_type?: string | null;
}

export interface ChatResult {
  answer: string;
  songs: ChatSong[];
}

export interface Playlist {
  id: string;
  name: string;
  description?: string;
  songs: Song[];
  image_url?: string;
  is_liked_songs?: boolean;
}

export interface PlaybackQueuePayload {
  version: number;
  songIds: string[];
  currentSongId: string | null;
  positionSeconds: number;
  updatedAt: string;
}

export interface PlaybackQueueResponse extends PlaybackQueuePayload {
  songs: Song[];
}

export type PlayEventEndReason = "finished" | "skipped" | "closed" | "error";

export interface PlayEvent {
  event_id: string;
  type: "play_ended";
  track_id: string;
  started_at: string;
  ms_played: number;
  track_duration_ms: number;
  end_reason: PlayEventEndReason;
  context?: { type: string; id: string };
  source?: "user" | "agent";
  session_id: string;
  device: string;
  queue_instance_id?: string;
  app_version?: string;
}

// ─── Auth ────────────────────────────────────────────────────────────────────

/**
 * Call the signup API endpoint
 */
export const signupUser = async (
  payload: SignupPayload,
): Promise<SignupResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/signup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.detail || "Signup failed");
    }

    if (data.access_token) {
      localStorage.setItem("authToken", data.access_token);
    }

    return data;
  } catch (error) {
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Call the signin API endpoint
 */
export const signinUser = async (
  payload: SigninPayload,
): Promise<SigninResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/user/signin`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.detail || "Signin failed");
    }

    // Store the token in localStorage
    if (data.access_token) {
      localStorage.setItem("authToken", data.access_token);
    }

    return data;
  } catch (error) {
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Fetch current user profile
 */
export const getCurrentUser = async (): Promise<UserProfile> => {
  try {
    const authToken = localStorage.getItem("authToken");

    if (!authToken) {
      throw new Error("No authentication token found");
    }

    const response = await fetch(`${API_BASE_URL}/user/profile`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || data.detail || "Failed to fetch user profile",
      );
    }

    return data;
  } catch (error) {
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

// ─── Discovery ───────────────────────────────────────────────────────────────

/**
 * Fetch all available genres
 */
export const getGenres = async (): Promise<Genre[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/genres/`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    console.log("Genres API Response:", data);

    if (!response.ok) {
      throw new Error(data.message || data.detail || "Failed to fetch genres");
    }

    const result = Array.isArray(data) ? data : data.genres || [];
    console.log("Genres parsed result:", result);
    return result;
  } catch (error) {
    console.error("Error fetching genres:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Fetch all available artists
 */
export const getArtists = async (): Promise<Artist[]> => {
  try {
    const response = await fetch(`${API_BASE_URL}/artists/`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();
    console.log("Artists API Response:", data);

    if (!response.ok) {
      throw new Error(data.message || data.detail || "Failed to fetch artists");
    }

    const result = Array.isArray(data) ? data : data.artists || [];
    console.log("Artists parsed result:", result);
    return result;
  } catch (error) {
    console.error("Error fetching artists:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Upload a new song with cover art using the fixed backend endpoint.
 */
export const uploadSong = async (formData: FormData): Promise<unknown> => {
  try {
    const authToken = localStorage.getItem("authToken");
    if (!authToken) {
      throw new Error("No authentication token found");
    }

    const response = await fetch(`${API_BASE_URL}/songs/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
      },
      body: formData,
    });

    const contentType = response.headers.get("content-type") || "";
    const parsed = contentType.includes("application/json")
      ? await response.json()
      : await response.text();

    if (!response.ok) {
      throw new Error(
        parsed?.message || parsed?.detail || "Song upload failed",
      );
    }

    return parsed;
  } catch (error) {
    console.error("Error uploading song:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Save user preferences (genres and/or artists)
 */
export const saveUserPreferences = async (
  preferences: PreferencePayload[],
): Promise<PreferenceResponse[]> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/preferences/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ preferences }),
    });

    const data = await response.json();
    console.log("Save Preferences API Response:", data);

    if (!response.ok) {
      throw new Error(
        data.message || data.detail || "Failed to save preferences",
      );
    }

    const result = data.preferences || [];
    console.log("Preferences saved:", result);
    return result;
  } catch (error) {
    console.error("Error saving preferences:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/** Save the current user's playback queue snapshot. */
export const savePlaybackQueue = async (
  payload: PlaybackQueuePayload,
): Promise<void> => {
  const authToken = localStorage.getItem("authToken");
  if (!authToken) throw new Error("No authentication token found");

  const response = await fetch(`${API_BASE_URL}/queue`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      data.message || data.detail || "Failed to save playback queue",
    );
  }
};

/** Load the current user's queue snapshot and hydrated song details. */
export const getPlaybackQueue =
  async (): Promise<PlaybackQueueResponse | null> => {
    const authToken = localStorage.getItem("authToken");
    if (!authToken) throw new Error("No authentication token found");

    const response = await fetch(`${API_BASE_URL}/queue`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(
        data.message || data.detail || "Failed to load playback queue",
      );
    }

    const data: unknown = await response.json();
    if (!data || Array.isArray(data)) return null;
    return data as PlaybackQueueResponse;
  };

// ─── Streaming ───────────────────────────────────────────────────────────────

/**
 * Stream a song and return a blob URL that can be used as an audio source
 */
export const streamSongToBlobUrl = async (
  songId: string,
): Promise<string | undefined> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/songs/${songId}/stream`, {
      method: "GET",
      headers: authToken
        ? {
            Authorization: `Bearer ${authToken}`,
          }
        : {},
    });

    if (!response.ok) {
      let errText = "Failed to stream song";
      try {
        const json = await response.json();
        errText = json.message || json.detail || errText;
      } catch (error) {
        // ignore
        console.error("Error streaming song:", error);
      }
      throw new Error(errText);
    }

    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    return url;
  } catch (error) {
    console.error("Error streaming song:", error);
  }
};

/**
 * Fetch a byte range for a song. Returns the ArrayBuffer and response headers.
 */
export const fetchSongRange = async (
  songId: string,
  start?: number,
  end?: number,
  signal?: AbortSignal,
): Promise<{
  data: ArrayBuffer;
  contentRange?: string | null;
  contentLength?: string | null;
  acceptRanges?: string | null;
}> => {
  try {
    const authToken = localStorage.getItem("authToken");

    const headers: Record<string, string> = {};
    if (authToken) headers.Authorization = `Bearer ${authToken}`;
    if (typeof start === "number") {
      const rangeHeader = `bytes=${start}-${typeof end === "number" ? end : ""}`;
      headers.Range = rangeHeader;
    }

    const response = await fetch(`${API_BASE_URL}/songs/${songId}/stream`, {
      method: "GET",
      headers,
      signal,
    });

    if (!response.ok && response.status !== 206 && response.status !== 200) {
      let errText = "Failed to fetch song range";
      try {
        const json = await response.json();
        errText = json.message || json.detail || errText;
      } catch (error) {
        console.error("Error streaming song:", error);
      }
      throw new Error(errText);
    }

    const data = await response.arrayBuffer();

    return {
      data,
      contentRange: response.headers.get("Content-Range"),
      contentLength: response.headers.get("Content-Length"),
      acceptRanges: response.headers.get("Accept-Ranges"),
    };
  } catch (error) {
    if ((error as any)?.name === "AbortError") {
      throw error;
    }
    console.error("Error fetching song range:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

// ─── Chat ─────────────────────────────────────────────────────────────────────

export const sendChatMessage = async (
  messages: ChatRequestMessage[],
): Promise<ChatResult> => {
  if (messages.length < 1 || messages.length > 30) {
    throw new Error("Chat messages must contain between 1 and 30 items.");
  }
  if (
    messages.some(
      (message) =>
        !message.content.trim() ||
        message.content.length > 2000 ||
        (message.role !== "user" && message.role !== "assistant"),
    )
  ) {
    throw new Error(
      "Chat messages must be 1–2000 characters with a valid role.",
    );
  }

  const authToken = localStorage.getItem("authToken");
  if (!authToken) throw new Error("No authentication token found");

  try {
    const response = await fetch(`${API_BASE_URL}/chat/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ messages }),
    });

    const data = await response.json();

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      const errorMessage =
        typeof data.message === "string"
          ? data.message
          : typeof data.detail === "string"
            ? data.detail
            : "Failed to send chat message";
      throw new Error(errorMessage);
    }

    if (typeof data.answer !== "string" || !Array.isArray(data.songs)) {
      throw new Error("Chat API returned an invalid response.");
    }

    return data as ChatResult;
  } catch (error) {
    console.error("Error sending chat message:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

// ─── Playlists ────────────────────────────────────────────────────────────────

/**
 * Fetch user playlists from the backend
 */
export const getUserPlaylists = async (): Promise<Playlist[]> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/playlists`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    });

    const data = await response.json();

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      throw new Error(
        data.message || data.detail || "Failed to fetch playlists",
      );
    }

    return Array.isArray(data) ? data : data.playlists || [];
  } catch (error) {
    console.error("Error fetching playlists:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Create a new playlist via backend
 */
export const createPlaylist = async (
  name: string,
  description?: string,
): Promise<Playlist> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/playlists`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ name, description }),
    });

    const data = await response.json();

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      throw new Error(
        data.message || data.detail || "Failed to create playlist",
      );
    }

    return data;
  } catch (error) {
    console.error("Error creating playlist:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Add a song to a specific playlist
 */
export const addSongToPlaylist = async (
  playlistId: string,
  song: Song,
): Promise<void> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(
      `${API_BASE_URL}/playlists/${playlistId}/songs/${song.id}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
      },
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.message || data.detail || "Failed to add song");
    }
  } catch (error) {
    console.error("Error adding song:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Remove a song from a specific playlist
 */
export const removeSongFromPlaylist = async (
  playlistId: string,
  songId: string,
): Promise<void> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(
      `${API_BASE_URL}/playlists/${playlistId}/songs/${songId}`,
      {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${authToken}`,
        },
      },
    );

    if (!response.ok) {
      const data = await response.json();
      throw new Error(data.message || data.detail || "Failed to remove song");
    }
  } catch (error) {
    console.error("Error removing song:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Rename/update a playlist via backend
 */
export const renamePlaylist = async (
  playlistId: string,
  name: string,
  description?: string,
): Promise<void> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/playlists/${playlistId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({ name, description }),
    });

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      const data = await response.json();
      throw new Error(
        data.message || data.detail || "Failed to update playlist",
      );
    }
  } catch (error) {
    console.error("Error updating playlist:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Delete a playlist via backend
 */
export const deletePlaylist = async (playlistId: string): Promise<void> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/playlists/${playlistId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    });

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      const data = await response.json();
      throw new Error(
        data.message || data.detail || "Failed to delete playlist",
      );
    }
  } catch (error) {
    console.error("Error deleting playlist:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

// ─── Liked Songs ─────────────────────────────────────────────────────────────

/**
 * Get or auto-create the current user's Liked Songs playlist.
 * Returns the playlist object (with id needed for subsequent like/unlike calls).
 */
export const getLikedSongsPlaylist = async (): Promise<Playlist> => {
  const authToken = localStorage.getItem("authToken");
  const response = await fetch(`${API_BASE_URL}/playlists/liked-songs`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      data.detail || data.message || "Failed to load Liked Songs playlist",
    );
  }
  return response.json();
};

/**
 * Return the list of song IDs the current user has liked.
 */
export const getLikedSongIds = async (): Promise<string[]> => {
  const authToken = localStorage.getItem("authToken");
  const response = await fetch(
    `${API_BASE_URL}/playlists/liked-songs/song-ids`,
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    },
  );
  if (!response.ok) return [];
  return response.json();
};

// ─── Songs search / suggestions ──────────────────────────────────────────────

/**
 * Search for songs/artists using backend
 */
export const searchSongs = async (query: string): Promise<Song[]> => {
  try {
    if (!query.trim()) return [];
    const response = await fetch(
      `${API_BASE_URL}/songs/search?query=${encodeURIComponent(query)}`,
      {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      },
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || data.detail || "Failed to search songs");
    }

    return Array.isArray(data) ? data : data.songs || [];
  } catch (error) {
    console.error("Error searching songs:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/**
 * Get suggested songs based on preferences from backend
 */
export const getSuggestedSongs = async (): Promise<Song[]> => {
  try {
    const authToken = localStorage.getItem("authToken");
    const response = await fetch(`${API_BASE_URL}/songs/suggestions`, {
      method: "GET",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authToken}`,
      },
    });

    const data = await response.json();

    if (response.status === 401) {
      localStorage.removeItem("authToken");
      localStorage.removeItem("user");
      window.location.href = "/signin";
      throw new Error("Session expired. Please sign in again.");
    }

    if (!response.ok) {
      throw new Error(
        data.message || data.detail || "Failed to fetch suggestions",
      );
    }

    return Array.isArray(data) ? data : data.suggestions || [];
  } catch (error) {
    console.error("Error fetching suggestions:", error);
    throw error instanceof Error ? error : new Error("An error occurred");
  }
};

/** Send a batch of playback events to the backend for recommendation history. */
export const sendPlayEvents = async (
  events: PlayEvent[],
  keepalive = false,
): Promise<void> => {
  if (events.length === 0) return;

  const authToken = localStorage.getItem("authToken");
  const response = await fetch(`${API_BASE_URL}/events`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify(events),
    keepalive,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(
      data.message || data.detail || "Failed to send playback events",
    );
  }
};
