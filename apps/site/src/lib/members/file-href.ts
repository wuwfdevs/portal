// Pure: where a members-only file is opened. Kept apart from `files.ts` (which signs storage addresses with the S3 client) so a
// component that only needs the address does not pull the storage client in.

/** The libraries whose members-only files a member may open, and where each keeps its files locally. */
export const MEMBER_FILE_COLLECTIONS = { audio: 'public/audio', 'archive-items': 'public/archive' } as const
export type MemberFileCollection = keyof typeof MEMBER_FILE_COLLECTIONS
export const isMemberFileCollection = (v: string): v is MemberFileCollection => Object.hasOwn(MEMBER_FILE_COLLECTIONS, v)

/** Where a member opens a members-only file: the route checks their membership on every request. */
export const memberFileHref = (collection: MemberFileCollection, id: string | number): string => `/account/files/${collection}/${id}`
