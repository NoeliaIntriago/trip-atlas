export type Stop = {
  id: string;
  trip_id: string;
  position: number;
  place_name: string;
  region: string | null;
  country: string | null;
  country_code: string | null;
  lat: number;
  lng: number;
  arrived_on: string | null;
  departed_on: string | null;
  notes: string | null;
  /** Set on the places of an excursion; null on bases and other stops. */
  excursion_id: string | null;
};

/** Out from a base stop and back to it, for a day or several. Its places are stops. */
export type Excursion = {
  id: string;
  trip_id: string;
  base_stop_id: string;
  left_on: string | null;
  back_on: string | null;
  name: string | null;
};

export type Trip = {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  is_public: boolean;
  /** The secret part of its "Compartir con enlace" link; null when not shared. */
  share_token: string | null;
  /** Starred: shown with "★ Favoritos" on the atlas. */
  is_favorite: boolean;
  /** Left from home and came back: the way there and back counts in the distance. */
  from_home: boolean;
  cover_photo_id: string | null;
  /** Point of the cover kept in view in the trip header, percent from left / top. */
  cover_x: number;
  cover_y: number;
  stops: Stop[];
  excursions: Excursion[];
};

/** A place returned by place search. */
export type Place = {
  name: string;
  region: string | null;
  country: string | null;
  country_code: string | null;
  lat: number;
  lng: number;
  label: string;
};

export const TRIP_SELECT =
  "id,user_id,title,slug,description,start_date,end_date,is_public,share_token,is_favorite,from_home,cover_photo_id,cover_x,cover_y," +
  "stops(id,trip_id,position,place_name,region,country,country_code,lat,lng,arrived_on,departed_on,notes,excursion_id)," +
  "excursions(id,trip_id,base_stop_id,left_on,back_on,name)";

/** A place on the "Por visitar" list. Only its owner can see it. */
export type Wish = {
  id: string;
  place_name: string;
  region: string | null;
  country: string | null;
  country_code: string | null;
  lat: number;
  lng: number;
  note: string | null;
  created_at: string;
};

export const WISH_SELECT = "id,place_name,region,country,country_code,lat,lng,note,created_at";

export type Units = "km" | "mi";

/** Where trips start and end. Only its owner can read it. */
export type Home = { name: string; lat: number; lng: number };

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  units: Units;
  onboarded_at: string | null;
};

export const PROFILE_SELECT = "id,username,display_name,avatar_url,units,onboarded_at";
