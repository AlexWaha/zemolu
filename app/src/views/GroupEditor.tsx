import { useEffect, useRef, useState } from 'preact/hooks';
import { deleteGroup } from '../actions.ts';
import { type Group, uid } from '../format.ts';
import { board, update } from '../state.ts';
import { Button } from '../ui/Button.tsx';
import { EmojiPicker } from '../ui/EmojiPicker.tsx';
import { Field, TextInput } from '../ui/Field.tsx';
import { Actions, Modal, ModalHead } from '../ui/Modal.tsx';
import './GroupEditor.css';

/** Add or edit a group: name (up to 64 characters) and an optional emoji. */
export function GroupEditor({ group, onClose }: { group: Group | null; onClose: () => void }) {
  const [title, setTitle] = useState(group?.title || '');
  const [emoji, setEmoji] = useState(group?.emoji || '');
  const name = useRef<HTMLInputElement>(null);
  // after the dialog has opened and focused the field (Preact 11 passes `ref` through to the input)
  useEffect(() => name.current!.select(), []);

  const save = (e: Event) => {
    e.preventDefault();
    const name = title.trim();
    onClose();
    update((s) => {
      if (group) Object.assign(s.groups.find((g) => g.id === group.id)!, { title: name, emoji: emoji || undefined });
      else {
        const g = { id: uid(), title: name, emoji: emoji || undefined };
        s.groups.push(g);
        s.settings.lastGroup = g.id;
      }
    });
  };

  return (
    <Modal id="groupEditor" small onClose={onClose}>
      <form id="groupForm" method="dialog" onSubmit={save}>
        <ModalHead title={group ? 'Edit group' : 'Add group'} />
        <Field label="Name">
          <TextInput name="title" required maxLength={64} value={title} onValue={setTitle} autoFocus ref={name} />
        </Field>
        <div class="field">Icon
          <div class="group-icon-row">
            <span id="groupIconPreview" class="group-icon-preview">{emoji}</span>
            <span class="hint">Shown before the group name</span>
            <span class="spacer" />
            <Button id="groupIconClear" small disabled={!emoji} onClick={() => setEmoji('')}>No icon</Button>
          </div>
          <EmojiPicker id="groupEmojiPicker" value={emoji} onPick={setEmoji} />
        </div>
        <Actions start={group && board.value.groups.length > 1 && (
          <Button id="groupDelete" variant="danger" onClick={() => { onClose(); deleteGroup(group); }}>Delete</Button>
        )}>
          <Button data-close>Cancel</Button>
          <Button type="submit" variant="primary">Save</Button>
        </Actions>
      </form>
    </Modal>
  );
}
