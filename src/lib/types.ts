// Shared by server and client. Keep free of server-only imports.
export type Role = "owner" | "editor" | "viewer";
export type ShareRole = Exclude<Role, "owner">;

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface DocumentSummary {
  id: string;
  title: string;
  updatedAt: string;
  role: Role;
  ownerName: string;
  shareCount: number;
}

export interface DocumentDetail {
  id: string;
  title: string;
  content: string;
  version: number;
  updatedAt: string;
  role: Role;
  owner: User;
}

export interface Share {
  user: User;
  role: ShareRole;
}
