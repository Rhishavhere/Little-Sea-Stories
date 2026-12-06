import { siteFromId, type OceanDestination } from '../game/ocean.ts';

export interface CloudReceipt {
  id: string;
  revision: number;
  siteId: string | null;
  publishedRevision: number | null;
  isPublic: boolean;
}
export interface CloudBinding { ownerId: string; localId: string; receipt: CloudReceipt }
export interface CloudLibraryItem { id:string;localId:string;name:string;author:string;revision:number;siteId:string|null;updatedAt:string;isPublic:boolean }
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseReceipt(value: unknown): CloudReceipt {
  const r = value as CloudReceipt | null;
  if (!r || typeof r.id !== 'string' || !uuidPattern.test(r.id) || !Number.isSafeInteger(r.revision) || r.revision < 1
    || typeof r.isPublic !== 'boolean' || (r.siteId !== null && (typeof r.siteId !== 'string' || !siteFromId(r.siteId)))
    || (r.publishedRevision !== null && (!Number.isSafeInteger(r.publishedRevision) || r.publishedRevision < 1 || r.publishedRevision > r.revision))) {
    throw new Error('The server returned an incomplete acknowledgement. Your local island is safe; retry publishing.');
  }
  return { id:r.id, revision:r.revision, siteId:r.siteId, publishedRevision:r.publishedRevision, isPublic:r.isPublic };
}

export function publishFailure(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as {message?:string})?.message ?? '');
  const messages: Record<string,string> = {
    BETA_INVITE_REQUIRED:'Your account is waiting for a beta invitation. Your island is still saved on this device.',
    SIGN_IN_REQUIRED:'Please sign in again to publish. Your local island is safe.',
    ISLAND_LIMIT_REACHED:'This beta account has reached its island allowance. You can keep building locally.',
    SAVE_TOO_FAST:'Give the sea a moment, then try publishing again.',
    REVISION_CONFLICT:'A newer cloud version exists. Nothing was overwritten. Keep this local copy and contact the beta host before trying to replace it.',
    NEARBY_SEA_FULL:'The beta neighborhood is full. Your local island is safe while we make more room.',
    ISLAND_UNDER_REVIEW:'This island is under review. Your local edits remain safe, but it cannot be republished yet.',
  };
  for (const [code,text] of Object.entries(messages)) if (message.includes(code)) return text;
  if (/INVALID_|UNKNOWN_DOCUMENT_FIELD/.test(message)) return 'Some island data could not be accepted. Export a backup and contact the beta host.';
  return 'Publishing did not finish. Check your connection and try again; your local draft has been kept.';
}

export function islandShareUrl(id: string, base: string): string {
  if (!uuidPattern.test(id)) throw new Error('Invalid online island ID.');
  const url = new URL(base); url.search = ''; url.hash = `/island/${id}`; return url.href;
}

export function parseSummary(value:unknown):OceanDestination {
  const row=value as Record<string,unknown>|null;
  const site=typeof row?.site_id==='string'?siteFromId(row.site_id):null;
  if(!row||typeof row.island_id!=='string'||!uuidPattern.test(row.island_id)||!site
    ||row.region_id!==site.regionId||typeof row.name!=='string'||typeof row.author!=='string'
    ||row.name.length>60||row.author.length>50||typeof row.is_sample!=='boolean')throw new Error('A shared island address could not be read.');
  return {id:row.island_id,siteId:site.id,name:row.name,author:row.author,kind:row.is_sample?'sample':'online'};
}
