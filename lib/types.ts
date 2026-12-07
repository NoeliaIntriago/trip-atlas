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
  stops: Stop[];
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
  "id,user_id,title,slug,description,start_date,end_date,is_public," +
  "stops(id,trip_id,position,place_name,region,country,country_code,lat,lng,arrived_on,departed_on,notes)";

export type Units = "km" | "mi";

export type Profile = {
  id: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  units: Units;
  onboarded_at: string | null;
};

export const PROFILE_SELECT = "id,username,display_name,avatar_url,units,onboarded_at";
