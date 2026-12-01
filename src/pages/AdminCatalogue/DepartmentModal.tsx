import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Modal } from '../../components/Modal';
import { toApiError } from '../../api/client';
import { createDepartment, resolveApiUrl, updateDepartment } from '../../api/ismp';
import type { DepartmentDto, DepartmentPayload } from '../../api/types';
import { shrinkPhoto } from '../../utils/shrinkPhoto';
import { invalidateCatalogue } from './catalogueInvalidation';

const EMPTY: DepartmentPayload = {
  name: '',
  short_name: '',
  description: '',
  tagline: '',
  about: '',
};

/** The picture types the backend accepts, and its size limit. */
const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_PICTURE_BYTES = 5 * 1024 * 1024;

interface DepartmentModalProps {
  open: boolean;
  /** The department being edited; leave out to add a new one. */
  department?: DepartmentDto;
  onClose: () => void;
  /** Called with the saved department and a short message. */
  onSaved: (department: DepartmentDto, message: string) => void;
}

/**
 * Add a department, or change one: its details and the picture on its card.
 * A new department also gets an incident category and a service category of
 * its own, so its card works in both request flows straight away.
 */
export const DepartmentModal: React.FC<DepartmentModalProps> = ({
  open,
  department,
  onClose,
  onSaved,
}) => {
  const queryClient = useQueryClient();
  const editing = Boolean(department);
  const [draft, setDraft] = useState<DepartmentPayload>(EMPTY);
  // Where the department's card appears; both are on for a new department.
  const [offersIncidents, setOffersIncidents] = useState(true);
  const [offersServices, setOffersServices] = useState(true);
  const [picture, setPicture] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [removePicture, setRemovePicture] = useState(false);
  const [pictureError, setPictureError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // A fresh form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setDraft(
      department
        ? {
            name: department.name,
            short_name: department.short_name ?? '',
            description: department.description ?? '',
            tagline: department.tagline ?? '',
            about: department.about ?? '',
          }
        : EMPTY
    );
    setOffersIncidents(department ? department.offers_incidents !== false : true);
    setOffersServices(department ? department.offers_services !== false : true);
    setPicture(null);
    setRemovePicture(false);
    setPictureError('');
    setError('');
    setSaving(false);
  }, [open, department]);

  // Show the chosen file before it is sent.
  useEffect(() => {
    if (!picture) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(picture);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [picture]);

  const set = (key: keyof DepartmentPayload, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const choosePicture = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const chosen = event.currentTarget.files?.[0];
    setPictureError('');
    if (!chosen) {
      setPicture(null);
      return;
    }
    if (!PICTURE_TYPES.includes(chosen.type)) {
      setPicture(null);
      setPictureError('Choose a JPG, PNG, WebP or GIF picture.');
      return;
    }
    // A big phone photo is scaled down first; a card is only a few hundred
    // pixels wide.
    const ready = await shrinkPhoto(chosen);
    if (ready.size > MAX_PICTURE_BYTES) {
      setPicture(null);
      setPictureError('That picture is over 5 MB. Choose a smaller one.');
      return;
    }
    setPicture(ready);
    setRemovePicture(false);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload: DepartmentPayload = {
      name: draft.name.trim(),
      short_name: draft.short_name.trim(),
      description: draft.description.trim(),
      tagline: draft.tagline.trim(),
      about: draft.about.trim(),
      offers_incidents: offersIncidents,
      offers_services: offersServices,
    };
    if (!payload.name || !payload.short_name) {
      setError('Enter a department name and a short name.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const saved = department
        ? await updateDepartment(department.id, payload, {
            image: picture ?? undefined,
            removeImage: removePicture && !picture,
          })
        : await createDepartment(payload, picture ?? undefined);
      await invalidateCatalogue(queryClient);
      onSaved(
        saved,
        editing
          ? `${saved.name} updated.`
          : offersIncidents || offersServices
            ? `${saved.name} added. Add its subcategories next.`
            : `${saved.name} added for its FAQs only.`
      );
      onClose();
    } catch (cause) {
      setError(toApiError(cause).message || 'Could not save this department.');
    } finally {
      setSaving(false);
    }
  };

  const currentPicture = department?.image_url
    ? resolveApiUrl(department.image_url)
    : '';
  const shownPicture = previewUrl || (removePicture ? '' : currentPicture);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit department' : 'Add department'}
      panelClassName="catalogue-sheet catalogue-sheet--wide"
      footer={
        <div className="catalogue-sheet__actions">
          <button
            type="button"
            className="catalogue-sheet__btn"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="catalogue-department-form"
            className="catalogue-sheet__btn catalogue-sheet__btn--primary"
            disabled={saving}
          >
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add department'}
            {!saving && <Check size={16} aria-hidden="true" />}
          </button>
        </div>
      }
    >
      <form
        id="catalogue-department-form"
        className="catalogue-form catalogue-form--wide"
        onSubmit={save}
      >
        <p className="catalogue-form__parent">
          {editing
            ? "Change this department's details, its card picture and where it appears."
            : 'A new department gets its own card in the incident and service request flows. You add its subcategories, services and titles after saving.'}
        </p>

        {/* Two columns, so everything fits on screen without scrolling. */}
        <div className="catalogue-form__columns">
          <div className="catalogue-form__col">
            <label className="catalogue-form__field">
              <span>Department name</span>
              <input
                type="text"
                required
                value={draft.name}
                onChange={(event) => set('name', event.target.value)}
              />
            </label>
            <label className="catalogue-form__field">
              <span>Short name</span>
              <input
                type="text"
                required
                value={draft.short_name}
                onChange={(event) => set('short_name', event.target.value)}
              />
            </label>
            <label className="catalogue-form__field">
              <span>Home page tagline</span>
              <input
                type="text"
                value={draft.tagline}
                onChange={(event) => set('tagline', event.target.value)}
              />
            </label>
            <label className="catalogue-form__field">
              <span>Description</span>
              <textarea
                rows={4}
                value={draft.description}
                onChange={(event) => set('description', event.target.value)}
              />
            </label>
          </div>

          <div className="catalogue-form__col">
            <label className="catalogue-form__field">
              <span>About this department</span>
              <textarea
                rows={4}
                value={draft.about}
                onChange={(event) => set('about', event.target.value)}
              />
            </label>

            <div
              className="catalogue-form__field"
              role="group"
              aria-labelledby="catalogue-appears-label"
            >
              <span id="catalogue-appears-label">Appears in</span>
              <div className="catalogue-form__options">
                <label className="catalogue-form__checkbox">
                  <input
                    type="checkbox"
                    checked={offersIncidents}
                    onChange={(event) => setOffersIncidents(event.target.checked)}
                  />
                  <span>Incident reports</span>
                </label>
                <label className="catalogue-form__checkbox">
                  <input
                    type="checkbox"
                    checked={offersServices}
                    onChange={(event) => setOffersServices(event.target.checked)}
                  />
                  <span>Service requests</span>
                </label>
                <p className="catalogue-form__note">
                  Its FAQs always show. Leave both unticked for a department kept only for
                  its FAQs: it will not be offered when people report or request anything.
                </p>
              </div>
            </div>

            <div className="catalogue-form__picture">
              <label className="catalogue-form__field">
                <span>Card picture</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  aria-label="Card picture (optional)"
                  onChange={(event) => void choosePicture(event)}
                />
              </label>
              {pictureError && (
                <p className="catalogue-error" role="alert">
                  {pictureError}
                </p>
              )}
              {shownPicture && (
                <div className="catalogue-department-image-preview">
                  <img src={shownPicture} alt="Department card picture" />
                  <span>{picture ? picture.name : 'Current picture'}</span>
                </div>
              )}
              {editing && currentPicture && !picture && (
                <label className="catalogue-form__checkbox">
                  <input
                    type="checkbox"
                    checked={removePicture}
                    onChange={(event) => setRemovePicture(event.target.checked)}
                  />
                  <span>Remove this picture</span>
                </label>
              )}
            </div>
          </div>
        </div>

        {error && (
          <p className="catalogue-error" role="alert">
            {error}
          </p>
        )}
      </form>
    </Modal>
  );
};

export default DepartmentModal;
