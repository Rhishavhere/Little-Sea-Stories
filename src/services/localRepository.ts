import { clone, createIsland, parseIsland, STORAGE_KEY, uid, type Island, type Template } from '../game/island';
import { allocateNearby, FAR_SHORE, HOME, OCEAN_MAX_ZOOM, OCEAN_MIN_ZOOM, type OceanView } from '../game/ocean';

export interface IslandEntry {
  id: string;
  kind: 'local' | 'sample';
  name: string;
  author: string;
  publishedName: string | null;
  publishedAuthor: string | null;
  siteId: string | null;
  started: boolean;
  origin: { x: number; z: number };
  createdAt: string;
  updatedAt: string;
  placedAt: string | null;
}

interface StoredDocument { id: string; document: Island }
const DATABASE = 'little-sea-stories';
const RECOVERY_PREFIX = 'little-sea-stories.recovery:';
const STORES = ['entries', 'drafts', 'publications', 'settings'] as const;

function request<T>(value: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => { value.onsuccess = () => resolve(value.result); value.onerror = () => reject(value.error); });
}
function completed(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('The local save was interrupted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('The local save failed.'));
  });
}

function emptyIsland() {
  const doc = createIsland(); doc.name = 'An unwritten shore'; doc.heights.fill(-0.85); doc.grass.fill(0); doc.objects = []; doc.points = []; return doc;
}

export function makeEntry(id: string, document: Island, origin = HOME, kind: IslandEntry['kind'] = 'local'): IslandEntry {
  const now = new Date().toISOString();
  return { id, kind, name: document.name, author: document.author, publishedName: null, publishedAuthor: null, siteId: null, started: true, origin: { ...origin }, createdAt: now, updatedAt: now, placedAt: null };
}

export class LocalIslandRepository {
  private database: Promise<IDBDatabase> | null = null;
  private boot: Promise<void> | null = null;
  private open(): Promise<IDBDatabase> {
    if (!this.database) this.database = new Promise((resolve, reject) => {
      const opening = indexedDB.open(DATABASE, 1);
      opening.onupgradeneeded = () => {
        const db = opening.result;
        for (const name of STORES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: name === 'settings' ? 'key' : 'id' });
      };
      opening.onsuccess = () => { opening.result.onversionchange = () => { opening.result.close(); this.database = null; }; resolve(opening.result); };
      opening.onerror = () => { this.database = null; reject(opening.error ?? new Error('Local storage could not be opened.')); };
      opening.onblocked = () => reject(new Error('Please close other Little Sea Stories tabs and reload to update local storage.'));
    });
    return this.database;
  }

  initialize(): Promise<void> {
    if (!this.boot) this.boot = this.initializeOnce().then(()=>this.restoreRecovery()).catch(error => { this.boot = null; throw error; });
    return this.boot;
  }
  private async initializeOnce() {
    const db = await this.open();
    const tx = db.transaction([...STORES], 'readwrite'); const done = completed(tx);
    const marker = await request(tx.objectStore('settings').get('initialized'));
    if (marker) { await done; return; }
    const taken = new Set<string>();
    const seeds: { id: string; template: Template; name: string; author: string; note: string; origin: {x:number;z:number} }[] = [
      { id: 'sample-lantern', template: 'haven', name: 'The light we leave', author: 'The lighthouse keeper', note: 'The light stays on, even when nobody is expected.\n\nThere is a kind of hope in that.\n\nIf you found this shore today, consider this a small welcome.', origin: HOME },
      { id: 'sample-garden', template: 'crescent', name: 'A garden for no reason', author: 'A patient gardener', note: 'Nothing here needs to be useful.\n\nThe flowers can simply be flowers. The bench can simply wait.\n\nYou can simply be here.', origin: HOME },
      { id: 'sample-tide', template: 'wildflower', name: 'Letters to the tide', author: 'A traveler from the next shore', note: 'Somewhere beyond the familiar water, there is always another little story.\n\nI left this one here so the crossing would have somewhere to end.', origin: FAR_SHORE },
    ];
    for (const seed of seeds) {
      const doc = createIsland(seed.template, seed.name); doc.author = seed.author; doc.note = seed.note;
      if (seed.id === 'sample-garden') doc.objects = doc.objects.filter(o => o.kind !== 'lighthouse');
      if (seed.id === 'sample-tide') doc.objects = doc.objects.filter(o => o.kind !== 'cottage');
      doc.points = [{ id: uid(), x: -3, z: 1, title: 'A small thing to remember', text: 'You do not have to go very far to find something worth keeping.' }];
      const entry = makeEntry(seed.id, doc, seed.origin, 'sample');
      const site = allocateNearby(taken, seed.id, seed.origin); taken.add(site.id);
      Object.assign(entry, { siteId: site.id, publishedName: doc.name, publishedAuthor: doc.author, placedAt: entry.createdAt });
      tx.objectStore('entries').put(entry); tx.objectStore('publications').put({ id: entry.id, document: doc });
    }
    let legacy: Island | null = null;
    try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) legacy = parseIsland(raw); } catch { /* Preserve the original legacy data without overwriting it. */ }
    if (legacy) {
      const entry = makeEntry('legacy-prototype', legacy);
      const site = allocateNearby(taken, entry.id); entry.siteId = site.id; entry.publishedName = legacy.name; entry.publishedAuthor = legacy.author; entry.placedAt = entry.createdAt;
      tx.objectStore('entries').put(entry); tx.objectStore('drafts').put({ id: entry.id, document: legacy }); tx.objectStore('publications').put({ id: entry.id, document: clone(legacy) });
    }
    tx.objectStore('settings').put({ key: 'initialized', value: true });
    await done;
  }

  async list(): Promise<IslandEntry[]> {
    const db = await this.open(); const tx = db.transaction('entries', 'readonly');
    const entries = await request<IslandEntry[]>(tx.objectStore('entries').getAll());
    return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
  }
  async read(id: string, source: 'draft' | 'publication'): Promise<Island> {
    const db = await this.open(); const tx = db.transaction(source === 'draft' ? 'drafts' : 'publications', 'readonly');
    const stored = await request<StoredDocument | undefined>(tx.objectStore(source === 'draft' ? 'drafts' : 'publications').get(id));
    if (!stored) throw new Error(source === 'draft' ? 'This local draft could not be found.' : 'This island has not been placed in this local sea.');
    return parseIsland(JSON.stringify(stored.document));
  }
  async createDraft(origin = HOME): Promise<IslandEntry> {
    const db = await this.open(); const doc = emptyIsland(); const entry = makeEntry(uid(), doc, origin); entry.started = false;
    const tx = db.transaction(['entries', 'drafts'], 'readwrite'); const done = completed(tx);
    tx.objectStore('entries').add(entry); tx.objectStore('drafts').add({ id: entry.id, document: doc }); await done; return entry;
  }
  async saveDraft(id: string, document: Island): Promise<void> {
    const checked = parseIsland(JSON.stringify(document)); const db = await this.open();
    const tx = db.transaction(['entries', 'drafts'], 'readwrite'); const done = completed(tx);
    const entry = await request<IslandEntry | undefined>(tx.objectStore('entries').get(id));
    if (!entry || entry.kind !== 'local') { tx.abort(); await done; throw new Error('Only your local islands can be edited.'); }
    tx.objectStore('entries').put({ ...entry, name: checked.name, author: checked.author, started: true, updatedAt: new Date().toISOString() });
    tx.objectStore('drafts').put({ id, document: checked }); await done; this.clearMatchingRecovery(id,checked);
  }
  async placeInSea(id: string, document: Island): Promise<IslandEntry> {
    const checked = parseIsland(JSON.stringify(document)); const db = await this.open();
    const tx = db.transaction(['entries', 'drafts', 'publications'], 'readwrite'); const done = completed(tx);
    const entries = await request<IslandEntry[]>(tx.objectStore('entries').getAll());
    const entry = entries.find(e => e.id === id);
    if (!entry || entry.kind !== 'local') { tx.abort(); await done; throw new Error('This island is not an editable local creation.'); }
    const taken = new Set(entries.flatMap(e => e.siteId ? [e.siteId] : []));
    const siteId = entry.siteId ?? allocateNearby(taken, id, entry.origin).id;
    const now = new Date().toISOString();
    const next: IslandEntry = { ...entry, name: checked.name, author: checked.author, publishedName: checked.name, publishedAuthor: checked.author, siteId, started: true, updatedAt: now, placedAt: now };
    tx.objectStore('entries').put(next); tx.objectStore('drafts').put({ id, document: checked }); tx.objectStore('publications').put({ id, document: clone(checked) }); await done; this.clearMatchingRecovery(id,checked); return next;
  }
  /** Small synchronous recovery journal until the asynchronous IndexedDB save is acknowledged. */
  stageDraft(id: string, document: Island): void {
    localStorage.setItem(RECOVERY_PREFIX+id,JSON.stringify({version:1,id,document}));
  }
  private clearMatchingRecovery(id: string,document: Island) {
    try{const key=RECOVERY_PREFIX+id,raw=localStorage.getItem(key);if(raw&&JSON.stringify(JSON.parse(raw).document)===JSON.stringify(document))localStorage.removeItem(key);}catch{/* IndexedDB is authoritative once its save succeeds. */}
  }
  private async restoreRecovery() {
    const recovered: {id:string;document:Island}[]=[];
    try{
      for(let i=0;i<localStorage.length;i++){
        const key=localStorage.key(i);if(!key?.startsWith(RECOVERY_PREFIX))continue;
        try{const pending=JSON.parse(localStorage.getItem(key)!);if(pending.version===1&&typeof pending.id==='string'&&key===RECOVERY_PREFIX+pending.id)recovered.push({id:pending.id,document:parseIsland(JSON.stringify(pending.document))});}catch{/* Keep malformed recovery data untouched for manual recovery. */}
      }
    }catch{return;}
    const existing=await this.list();
    for(const pending of recovered)if(existing.some(entry=>entry.id===pending.id&&entry.kind==='local'))await this.saveDraft(pending.id,pending.document);
  }
  async readView(): Promise<OceanView | null> {
    const db = await this.open(); const tx = db.transaction('settings', 'readonly');
    const record = await request<{key:string;value:OceanView} | undefined>(tx.objectStore('settings').get('ocean-view'));
    const value = record?.value;
    return value && Number.isFinite(value.x) && Number.isFinite(value.z) && Number.isFinite(value.zoom) ? { x: Math.max(-50000, Math.min(50000, value.x)), z: Math.max(-50000, Math.min(50000, value.z)), zoom: Math.max(OCEAN_MIN_ZOOM, Math.min(OCEAN_MAX_ZOOM, value.zoom)) } : null;
  }
  async saveView(value: OceanView): Promise<void> {
    const db = await this.open(); const tx = db.transaction('settings', 'readwrite'); const done = completed(tx);
    tx.objectStore('settings').put({ key: 'ocean-view', value: { ...value } }); await done;
  }
}

export const localRepository = new LocalIslandRepository();
