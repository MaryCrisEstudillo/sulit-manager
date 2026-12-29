import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import Header from '../components/Header';
import { PhotoPicker, type PhotoItem } from '../components/Photos';
import { db, type Category, type Idea, type IdeaPhoto } from '../db';
import { ask, tell } from '../lib/dialog';
import { deleteIdea, saveIdea } from '../lib/records';
import type { Nav } from '../nav';

interface Loaded {
  idea?: Idea;
  photos: IdeaPhoto[];
  categories: Category[];
}

export default function IdeaFormPage({ id, nav }: { id?: number; nav: Nav }) {
  const data = useLiveQuery(async (): Promise<Loaded> => {
    const [idea, photos, categories] = await Promise.all([
      id ? db.ideas.get(id) : undefined,
      id ? db.ideaPhotos.where({ ideaId: id }).sortBy('createdAt') : [],
      db.categories.orderBy('name').toArray(),
    ]);
    return { idea, photos, categories };
  }, [id]);
  if (!data) return null;
  if (id && !data.idea) {
    return (
      <>
        <Header title="Edit idea" back="Back" onBack={nav.back} />
        <p className="empty">This idea was deleted or is now a product.</p>
      </>
    );
  }
  return <IdeaForm id={id} nav={nav} {...data} />;
}

function IdeaForm({ id, nav, idea, photos: savedPhotos, categories }: Loaded & { id?: number; nav: Nav }) {
  const [title, setTitle] = useState(idea?.title ?? '');
  const [notes, setNotes] = useState(idea?.notes ?? '');
  const [category, setCategory] = useState(String(idea?.categoryId ?? ''));
  const [photos, setPhotos] = useState<PhotoItem[]>(() => savedPhotos.map((p) => ({ key: `db-${p.id}`, blob: p.blob })));
  const [saving, setSaving] = useState(false);

  /** Save, then leave the form. */
  async function save(leave: () => void) {
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const keep = new Set(photos.map((p) => p.key));
      await saveIdea(
        id,
        { title: title.trim(), notes: notes.trim(), categoryId: Number(category) || null },
        {
          removeIds: savedPhotos.filter((p) => !keep.has(`db-${p.id}`)).map((p) => p.id!),
          add: photos.filter((p) => p.key.startsWith('new-')).map((p) => p.blob),
        },
      );
      leave();
    } catch (err) {
      void tell('Could not save: ' + (err as Error).message);
      setSaving(false);
    }
  }

  async function onDelete() {
    if (!(await ask(`Delete this idea (${idea!.title})? This can't be undone.`))) return;
    await deleteIdea(id!);
    nav.back();
  }

  return (
    <>
      <Header title={id ? 'Edit idea' : 'New idea'} back="Cancel" onBack={nav.back} />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void save(nav.back);
        }}
      >
        <label>
          Product idea *
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Engraved wallet" required />
        </label>
        <label>
          Notes
          <textarea
            rows={5}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Size, material, price, where to buy"
          />
        </label>
        <label>
          Category
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="">No category yet</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <div className="field">
          <span>
            Photos <small>(optional, up to 4)</small>
          </span>
          <PhotoPicker items={photos} onChange={setPhotos} />
        </div>

        <button className="primary block" type="submit" disabled={saving}>
          {saving ? 'Saving…' : id ? 'Save changes' : 'Save idea'}
        </button>
        {id && (
          <>
            <div className="field">
              <button
                type="button"
                className="soft block"
                disabled={saving || !title.trim()}
                onClick={() => void save(() => nav.replace({ name: 'productForm', ideaId: id }))}
              >
                Make it a product ›
              </button>
              <small>Opens the product form with this idea filled in.</small>
            </div>
            <button type="button" className="danger block" onClick={onDelete}>
              Delete idea
            </button>
          </>
        )}
      </form>
    </>
  );
}
