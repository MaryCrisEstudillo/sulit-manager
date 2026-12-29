import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import CategoryOptions from '../components/CategoryOptions';
import { SaveButton } from '../components/Fields';
import Header from '../components/Header';
import Missing from '../components/Missing';
import { PhotosField } from '../components/Photos';
import { db, type Category, type Idea, type IdeaPhoto } from '../db';
import { loadCategories } from '../lib/categories';
import { askToDelete } from '../lib/dialog';
import { photoChanges, savedItems } from '../lib/photos';
import { deleteIdea, saveIdea } from '../lib/records';
import { useSaving } from '../lib/useSaving';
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
      loadCategories(),
    ]);
    return { idea, photos, categories };
  }, [id]);
  if (!data) return null;
  if (id && !data.idea) {
    return <Missing title="Edit idea" text="This idea was deleted or is now a product." onBack={nav.back} />;
  }
  return <IdeaForm id={id} nav={nav} {...data} />;
}

function IdeaForm({ id, nav, idea, photos: savedPhotos, categories }: Loaded & { id?: number; nav: Nav }) {
  const [title, setTitle] = useState(idea?.title ?? '');
  const [notes, setNotes] = useState(idea?.notes ?? '');
  const [category, setCategory] = useState(String(idea?.categoryId ?? ''));
  const [photos, setPhotos] = useState(() => savedItems(savedPhotos));
  const [saving, save] = useSaving();

  /** Save, then leave the form. */
  function saveThen(leave: () => void) {
    if (!title.trim()) return;
    void save(async () => {
      await saveIdea(
        id,
        { title: title.trim(), notes: notes.trim(), categoryId: Number(category) || null },
        photoChanges(savedPhotos, photos),
      );
      leave();
    });
  }

  const onDelete = () =>
    askToDelete(`Delete this idea (${idea!.title})? This can't be undone.`, () => deleteIdea(id!), nav.back);

  return (
    <>
      <Header title={id ? 'Edit idea' : 'New idea'} back="Cancel" onBack={nav.back} />
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          saveThen(nav.back);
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
            <CategoryOptions categories={categories} />
          </select>
        </label>
        <PhotosField items={photos} onChange={setPhotos} />

        <SaveButton saving={saving} editing={Boolean(id)} create="Save idea" />
        {id && (
          <>
            <div className="field">
              <button
                type="button"
                className="soft block"
                disabled={saving || !title.trim()}
                onClick={() => saveThen(() => nav.replace({ name: 'productForm', ideaId: id }))}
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
