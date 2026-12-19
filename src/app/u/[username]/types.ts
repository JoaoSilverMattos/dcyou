export type ProfileData = {
  id: string;
  username: string;
  display_name: string;
  bio: string;
  avatar_url: string | null;
  banner_url: string | null;
  created_at: string;
  likes_enabled: boolean;
  like_count: number;
  follower_count: number;
  following_count: number;
};

export type PostKind = "pensamento" | "foto" | "diario" | "musica" | "texto";

export type PostData = {
  id: string;
  kind: PostKind;
  body: string;
  media: { image?: string; spotify?: string; title?: string; artist?: string };
  like_count: number;
  comment_count: number;
  comments_enabled: boolean;
  created_at: string;
  pinned: boolean;
  liked: boolean;
};

/** Comentário como a API devolve: nunca há autor. */
export type CommentData = {
  id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
  is_mine: boolean;
  is_owner_reply: boolean;
};

export type GameStatus = "jogando" | "zerado" | "quero" | "abandonado" | "biblioteca";

export type GameData = {
  id: string;
  source: "steam" | "manual";
  external_id: string;
  title: string;
  cover: string | null;
  status: GameStatus;
  favorite: boolean;
  rating: number | null;
  note: string;
  playtime_min: number;
  last_played: string | null;
};

export type ConnectionData = { type: string; external_id: string; name: string };

export type BookStatus = "lido" | "lendo" | "quero" | "abandonado";

export type BookData = {
  id: string;
  source: "openlibrary" | "google" | "manual";
  external_id: string;
  title: string;
  author: string;
  cover: string | null;
  status: BookStatus;
  favorite: boolean;
  rating: number | null;
  note: string;
};

export type MovieStatus = "assistido" | "assistindo" | "quero" | "abandonado";

export type MovieData = {
  id: string;
  source: "letterboxd" | "itunes" | "manual";
  external_id: string;
  title: string;
  year: number | null;
  cover: string | null;
  status: MovieStatus;
  favorite: boolean;
  rating: number | null;
  note: string;
  watched_at: string | null;
};
