/** Authenticated user shape passed from server pages into client chrome. */
export interface BoardUser {
  id: string;
  name: string;
  email?: string;
  color: string;
  image?: string | null;
}
